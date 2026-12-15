"""Offline. Verify a sealed review and derive sanitized evidence from the dedicated ledger."""
from pathlib import Path
from statistics import mean,median
import json,hashlib,sys,sqlite3,re,itertools
from evaluate import BASE, ROOT
r=BASE;w=ROOT;d=w/'docs/qa/final-model-selection-10b6-2026-12-07';e=d/'evidence';
sys.path.insert(0,str(w/'scripts/final-model-selection-10b6'));from evaluate import *
def wr(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def report(k,s):(d/(k+'.md')).write_text(s.strip()+'\n')
def table(h,rows):return '\n'.join('| '+' | '.join(str(x).replace('|','/').replace('\n',' ')for x in l)+' |'for l in [h,['---']*len(h),*rows])
names=['Mini none','Luna low','Luna medium','Sol medium'];aliases=sorted(['Ash','Elm','Pine','Yew'])
def score(s):
 if s=='-':return []
 return [[int(c)for c in t]for t in s.split('/')]
def parse(k):
 lines=(r/(k+'.txt')).read_text().strip().splitlines()
 vals={int(l.split()[0]):l.split()[1:] for l in lines}
 assert len(vals)==len(lines)==12 and all(len(row)==4 for row in vals.values());return vals
def brief(c):return dict(title=c.get('title'),occasion=c.get('occasion'),ids=[i['itemId'] for i in c['items']],explanation=c.get('explanation'),tips=c.get('stylingTips',[]))
def ids(cards):return set(i for g in cards for i in g['ids'])
def aggregate():
 e.mkdir(exist_ok=True,parents=True)
 gs=parse('garments');ls=parse('language');blind={}
 for g in gs:
  blind[g]={}
  for i,l in enumerate(aliases):
   t,checks=ls[g][i].split(':');b=score(gs[g][i]);q=score(t)
   assert all(len(s)==15 and min(s)>=1 and max(s)<=5 for s in b)
   assert all(len(s)==12 for s in q) and len(checks)==3
   blind[g][l]=dict(looks=b,language=q[0] if q else [],instruction=int(checks[0]),weather=None if checks[1]=='-'else int(checks[1]),occasion=None if checks[2]=='-'else int(checks[2]))
 key=read(r/'mapping.json');freeze=read(r/'frozen.json');assert digest(encode(key))==freeze['keyHash']
 commitment=read(r/'score-commitment.json');assert all(digest((r/(k+'.txt')).read_bytes())==v for k,v in commitment.items())
 wr(e/'blind-scores.json',blind);wr(e/'score-commitment.json',commitment);wr(e/'freeze.json',freeze);wr(e/'local-gates.json',read(r/'gates.json'))
 db=sqlite3.connect('file:'+str(r/'spend.sqlite')+'?mode=ro',uri=True);assert db.execute('pragma integrity_check').fetchone()[0]=='ok'
 rows=[];turns=[];frozen=plan()['rows'];running=0;exp=freeze['upper']
 for g,(row,hist) in enumerate(bundle()):
  if g<2:continue
  pre=replay(row['spec'],hist);offered={i['itemId']for a in json.loads(pre['body']['input'][1]['content'][0]['text'])['candidatesByRole'].values()for i in a};elig=set(pre['candidateIds'])
  for a in freeze['order'][g-2]:
   p=read(r/f'{g}-{a}.private');z=read(r/f'{g}-{a}.post');post=z['result'];m,eff=ARMS[a];l=key[g-2][a]
   b=request(row,a,pre['body']);o=p['response'];u=account(b,o);writes=o['usage']['input_tokens_details']['cache_write_tokens'];n=u['ordinaryNano']+writes*(RATES[m][2]-RATES[m][0]);reserve=row['maxNano'][a]
   assert db.execute('select h,state,reserved,held from attempts where g=? and a=?',(g,a)).fetchall()==[(digest(b),'settled',reserve,u['highNano'])]
   assert n<=u['highNano']<=reserve and o['reasoning']['effort']==eff
   running+=n;exp+=u['highNano']-reserve;raw=json.loads(z['text']);out=post.get('out')or{};cards=list(map(brief,out.get('outfits',[])));rawCards=list(map(brief,raw.get('outfits',[])))
   review=blind[g][l];looks=review['looks'];q=review['language'];assert len(looks)==len(cards);assert bool(q)==bool(looks)
   def metric(indices):return mean(mean(k[i]for i in indices)for k in looks) if looks else None
   turns.append(dict(group=g,arm=names[a],alias=l,query=row['spec']['query'],raw=raw.get('stylistMessage'),rawCards=rawCards,visible=out.get('visible'),cards=cards,failure=post.get('failure'),history=[dict(user=t['query'],assistant=t['out']['visible'],cards=[brief(c) for c in t['out'].get('outfits',[])]) for t in hist]))
   rows.append(dict(group=g,scenario=row['label'],arm=names[a],actual=o['model'],effort=eff,alias=l,status=p['status'],sha256=digest(b),inputHash=row['inputHash'],input=u['input'],output=u['output'],reasoning=u['reasoning'],cached=u['cached'],writes=writes,estimatedNano=n,upperNano=u['highNano'],reservedNano=reserve,cumulativeEstimatedNano=running,totalExposureNano=exp,generationMs=round(p['ms'],2),firstTokenMs=None,prepareMs=round(z['prepareMs'],3),validationMs=round(post.get('validationMs',0),3),finalAvailableMs=round(p['ms']+post.get('validationMs',0)+z['prepareMs'],2),schema=post.get('schemaOK'),repair=bool(post.get('repairRequested')),cards=len(cards),rawNotOffered=sorted(ids(rawCards)-offered),rawIneligible=sorted(ids(rawCards)-elig),finalIneligible=sorted(ids(cards)-elig),compositionChanged=sorted(sorted(c['ids'])for c in cards)!=sorted(sorted(c['ids'])for c in rawCards),replyChanged=out.get('visible')!=raw.get('stylistMessage'),fashion=metric(range(15)),compatibility=metric([1,2,3,4,5,6,7,14]),personalization=metric([11]),creativity=metric([12]),language=mean(q) if q else None,**{k:review[k]for k in ['instruction','weather','occasion']}))
 assert exp==db.execute('select sum(held) from attempts').fetchone()[0];assert len(rows)==48
 summary=[]
 for name in names:
  rr=[t for t in rows if t['arm']==name]
  def v(k):return [t[k] for t in rr if t[k]!=None]
  def fraction(k):return [sum(v(k)),len(v(k))]
  summary.append(dict(name=name,attempts=len(rr),success=sum(x['status']==200 for x in rr),delivered=sum(x['cards']>0 for x in rr),outfits=sum(v('cards')),repair=sum(v('repair')),**{k:mean(v(k))for k in ['fashion','compatibility','personalization','language','creativity']},**{k:fraction(k)for k in ['instruction','weather','occasion']},trajectory=[sum(t['instruction']for t in rr if t['group'] in [5,9]),2],diversity=next(t['instruction'] for t in rr if t['group']==13),median=median(v('generationMs'))/1000,maximum=max(v('generationMs'))/1000,validation=median(v('validationMs')),available=median(v('finalAvailableMs'))/1000,tokens=(sum(v('input'))+sum(v('output')))/len(rr),input=mean(v('input')),output=mean(v('output')),reasoning=mean(v('reasoning')),spend=sum(v('estimatedNano'))/1e9,upper=sum(v('upperNano'))/1e9))
 wr(e/'requests.json',rows);wr(e/'conversations.json',turns);wr(e/'summary.json',summary)
 return rows,turns,summary
if __name__=='__main__':aggregate()
