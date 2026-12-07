"""Phase 10B.6 only. Offline freeze and replay by default. Never retries a claimed body."""
import hashlib
import http.client
import json
import os
import secrets
import sqlite3
import subprocess
import sys
import time
from pathlib import Path
from contextlib import contextmanager

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
OLD=HERE.parent/'model-comparison-10b4'
PREV=HERE.parent/'application-intelligence-10b5'
sys.path.insert(0,str(OLD))
from guard import encode, digest, account, payload, RATES

TIP='b079b660e317083e3c6fca8b17a20049460d21e1'
BASE=Path.home()/'.codex/aura-evaluations/phase10b6-2026-12-07'
PLAN=ROOT/'docs/qa/application-intelligence-10b5-2026-12-07/evidence/future-plan.json'
PLAN_SHA='48b25cdfc666f8bb7bde02d1493f26d3eceb9f5fed559f1932c99ca3f571d1c0'
LIMIT=2_000_000_000
ARMS=[('gpt-5.4-mini-2026-03-17','none'),('gpt-6-luna','low'),('gpt-6-luna','medium'),('gpt-6.2-sol','medium')]
def read(p):return json.loads(p.read_bytes())
def save(p,o):
    with p.open('xb') as f:
        f.write(encode(o));f.flush();os.fsync(f.fileno())
def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT).decode().strip()
def plan():
    if digest(PLAN.read_bytes())!=PLAN_SHA:raise ValueError('manifest changed')
    return read(PLAN)
def replay(spec,history,raw=None):
    b=subprocess.check_output(['node',OLD/'bench.cjs'],input=encode(dict(spec=spec,history=history,raw=raw)),cwd=ROOT,timeout=45)
    return json.loads(b.split(b'RESULT ')[-1])
def request(row,a,body):
    m,eff=ARMS[a];cap=4096 if row['spec'].get('count')==3 else 3072
    payload(body,m,cap) # authenticated allowlist of text-only fields, no tools or auxiliary operations
    data=encode(dict(body,model=m,reasoning={'effort':eff},service_tier='default',store=False,max_output_tokens=cap))
    cost=(len(data)+4096)*RATES[m][2]+cap*RATES[m][3]
    if (digest(data)!=row['armBodyHashes'][a] or len(data)!=row['bytes'][a] or cost!=row['maxNano'][a] or len(data)+4096>40000):raise ValueError('unsigned body')
    return data
class Ledger:
    def __init__(self,path):self.path=path
    @contextmanager
    def tx(self):
        con=sqlite3.connect(self.path,timeout=30)
        try:
            con.execute('pragma synchronous=FULL');con.execute('begin immediate');yield con;con.commit()
        finally:con.close()
    def reserve_all(self,rows):
        with self.tx() as c:
            c.execute('create table if not exists attempts (g integer,a integer,h text unique,state text,reserved integer,held integer,primary key(g,a))')
            if len(rows)!=48 or set((g,a) for g,a,h,n in rows)!={(g,a)for g in range(2,14) for a in range(4)}:raise ValueError('incomplete')
            for g,a,h,n in rows:
                if type(n)!=int or n<=0:raise ValueError('bad reservation')
                c.execute("insert into attempts values(?,?,?,'reserved',?,?)",(g,a,h,n,n))
            if c.execute('select sum(held) from attempts').fetchone()[0]>LIMIT:raise OverflowError('budget')
    def claim(self,g,a,b):
        with self.tx() as c:
            if c.execute("update attempts set state='sent' where g=? and a=? and h=? and state='reserved'",(g,a,digest(b))).rowcount!=1:raise ValueError('already sent or invalid')
    def settle(self,g,a,b,o):
        u=account(b,o);m,eff=ARMS[a];dd=o['usage']['input_tokens_details'];wr=dd['cache_write_tokens'];ttl=dd['cache_write_tokens_details']
        if (o['reasoning']['effort']!=eff or ttl['ttl_12h_tokens']!=0 or ttl['ttl_30m_tokens']!=wr or not 0<=wr<=u['input']-u['cached']):raise ValueError('unconfirmed accounting')
        u['writes']=wr;u['estimatedNano']=u['ordinaryNano']+wr*(RATES[m][2]-RATES[m][0])
        with self.tx() as c:
            if c.execute("update attempts set state='settled',held=? where g=? and a=? and h=? and state='sent' and reserved>=?",(u['highNano'],g,a,digest(b),u['highNano'])).rowcount!=1:raise ValueError('settlement')
        return u
def bundle():
    cases={t['id']:t for t in read(OLD/'cases.json')}
    raw=read(PREV/'recorded.json');history=[dict(query=cases['T'+str(i)]['query'],out=raw['T'+str(i)]['gpt-6-luna']['result']['out'])for i in range(1,8)]
    return [(r,history[:r['historyTurns']]) for r in plan()['rows']]
def state():
    return {str(x.relative_to(ROOT)):digest(x.read_bytes()) for x in (HERE/'evaluate.py',PLAN,OLD/'bench.cjs',OLD/'rubric.json',OLD/'guard.py',OLD/'cases.json',PREV/'recorded.json',ROOT/'docs/qa/live-intelligence-10b-2026-12-07/evidence/frozen-plan.json')}
def source():
    return {p:git('rev-parse','HEAD:'+p)for p in ['functions/src','src','app','shared']}
def freeze():
    if git('rev-parse','HEAD')!=TIP or source()!=plan()['sourceTreeRefs']:raise ValueError('incorrect candidate')
    if (BASE/'frozen.json').exists() or (BASE/'spend.sqlite').exists():raise FileExistsError('phase reserved already')
    rows=[];keys=[];order=[];gates=[]
    for g,(row,hist) in enumerate(bundle()):
        spec=row['spec'];assert digest(encode(dict(spec=spec,history=hist)))==row['sourceHash']
        got=replay(spec,hist);assert got['candidateIds']==row['eligible']
        if g<2:
            assert not got.get('body') and got['out']['visible']==row['localReply']
            gates.append(dict(label=row['label'],out=got['out'],ms=got.get('prepareMs')));continue
        assert digest(encode(got['body']))==row['inputHash']
        for a in range(4):
            b=request(row,a,got['body']);rows.append((g,a,digest(b),row['maxNano'][a]))
        aliases=['Ash','Elm','Pine','Yew'];secrets.SystemRandom().shuffle(aliases);keys.append(aliases)
        order.append([(g-2+j)%4 for j in range(4)])
    save(BASE/'mapping.json',keys);save(BASE/'gates.json',gates)
    db=Ledger(BASE/'spend.sqlite');db.reserve_all(rows)
    save(BASE/'frozen.json',dict(candidate=TIP,inputs=state(),source=source(),order=order,arms=ARMS,limit=LIMIT,
        keyHash=digest(encode(keys)),attempts=len(rows),upper=sum(x[3] for x in rows),criteria=digest((HERE/'REVIEW.md').read_bytes())))
    print('Reserved',len(rows),sum(x[3]for x in rows))
def live(keyfile):
    frozen=read(BASE/'frozen.json')
    if (state()!=frozen['inputs'] or source()!=frozen['source'] or digest((HERE/'REVIEW.md').read_bytes())!=frozen['criteria'] or digest((BASE/'mapping.json').read_bytes())!=frozen['keyHash']
            or git('diff',TIP,'--','app','src','shared','functions/src') or not (BASE/'spend.sqlite').is_file()):raise ValueError('candidate drift')
    key=next(l.partition('=')[2].strip().strip("'\042") for l in keyfile.read_text().splitlines() if l.startswith('OPENAI_API_KEY='))
    db=Ledger(BASE/'spend.sqlite')
    for g,(row,hist) in enumerate(bundle()):
        if g<2:continue
        pre=replay(row['spec'],hist);body=pre['body']
        for a in frozen['order'][g-2]:
            dest=BASE/f'{g}-{a}.private';validated=BASE/f'{g}-{a}.post'
            b=request(row,a,body)
            if not dest.exists():
                db.claim(g,a,b)
                obj={};conn=http.client.HTTPSConnection('api.openai.com',timeout=125);start=time.monotonic()
                try:
                    conn.request('POST','/v1/responses',body=b,headers={'Content-Type':'application/json','Authorization':'Bearer '+key})
                    res=conn.getresponse();buf=res.read();obj.update(status=res.status,ms=(time.monotonic()-start)*1000,response=json.loads(buf))
                except Exception as er:obj.update(error=type(er).__name__,ms=(time.monotonic()-start)*1000)
                finally:conn.close()
                save(dest,obj)
                if obj.get('status')==200:
                    try:db.settle(g,a,b,obj['response'])
                    except (ValueError,KeyError,TypeError):pass # full hold remains
            else:obj=read(dest)
            if not validated.exists():
                raw=''.join(p['text']for v in obj.get('response',{}).get('output',[]) for p in v.get('content',[]) if p.get('type')=='output_text')
                post=replay(row['spec'],hist,raw) if raw else pre.copy()
                if post['body']!=body:raise ValueError('replay drift')
                post.pop('body');save(validated,dict(text=raw,result=post,prepareMs=pre['prepareMs']))
        print('Finished matched group',g-1,flush=True)
if __name__=='__main__':
    os.umask(0o077)
    if sys.argv[1:]==['freeze']:freeze()
    elif len(sys.argv)==3 and sys.argv[1]=='authorized-live-10b6':live(Path(sys.argv[2]))
    else:sys.exit('freeze or explicitly authorized phase only')
