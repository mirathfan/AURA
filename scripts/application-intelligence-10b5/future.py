"""Offline only. Freeze text-only input hashes and quote matched groups; no HTTP client."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import hashlib
import subprocess
import sys

here=Path(__file__).resolve().parent
old=here.parent/'model-comparison-10b4'
root=here.parents[1]
def load(p):return json.loads(p.read_text())
def compact(v):return json.dumps(v,ensure_ascii=False,separators=(',',':')).encode()
def sha(b):return hashlib.sha256(b).hexdigest()
rates=[('gpt-5.4-mini-2026-03-17','none',750,4500),('gpt-6-luna','low',125,500),
       ('gpt-6-luna','medium',125,500),('gpt-6.2-sol','medium',2500,10000)]
cases={v['id']:v for v in load(old/'cases.json')}
raw=load(here/'recorded.json')
common=[dict(query=cases['T'+str(i)]['query'],out=raw['T'+str(i)]['gpt-6-luna']['result']['out']) for i in range(1,8)]
def entry(label,base,query=None,**change):
    spec=dict(cases[base],**change)
    if query:spec['query']=query
    history=common[:int(base[1:])-1] if base.startswith('T') else []
    obj=dict(spec=spec,history=history)
    data=subprocess.check_output(['node',old/'bench.cjs'],input=compact(obj),cwd=root)
    got=json.loads(data.split(b'RESULT ')[-1])
    row=dict(label=label,spec=spec,sourceHash=sha(compact(obj)),eligible=got['candidateIds'],
             historyTurns=len(history),heldOut=label.startswith('holdout'),inputHash=None,armBodyHashes=[],maxNano=[],bytes=[])
    if not got.get('body'):
        assert base in ('T8','I') and got.get('out')
        row['localReply']=got['out']['visible']
        return row
    assert base not in ('T8','I')
    row['inputHash']=sha(compact(got['body']))
    for m,effort,write,out in rates:
        cap=4096 if spec.get('count')==3 else 3072
        b=compact(dict(got['body'],model=m,reasoning={'effort':effort},service_tier='default',store=False,max_output_tokens=cap))
        assert len(b)+4096<=40000
        row['maxNano'].append((len(b)+4096)*write+cap*out);row['bytes'].append(len(b));row['armBodyHashes'].append(sha(b))
    return row

def main():
    tasks=[('refusal gate','T8',None,{}),('sparse closet gate','I',None,{}),
      ('dual occasion regression','D',None,{}),('style preference','A',None,{}),
      ('critique','G',None,{}),('cold edit','T7',None,{}),
      ('holdout · afternoon talk','H','I am presenting in a bookshop before drinks with friends. Choose one look with flat shoes.',{'target':'One flat-shoe look suitable for speaking and for drinks. Explain the transition without a change of footwear.','occasion':'presentation to drinks','avoid':['e-block-heels']}),
      ('holdout · desk to performance','D','I have a client meeting and then a jazz performance. Can I keep the same trousers for both?',{'target':'Use one pair of owned trousers for the client meeting and the performance. Explain how the styling serves both.','occasion':'office to concert'}),
      ('large inventory','J',None,{}),('held middle shoe edit','T4',None,{}),
      ('wet walking','R',None,{}),('holdout · minimal hosting','N','I am cooking for friends in a small warm kitchen. Keep sleeves manageable and the look simple.',{'target':'A simple warm-kitchen look, with manageable sleeves and a concrete cooking or hosting adjustment.','occasion':'casual dinner','required':[],'avoid':[]}),
      ('holdout · museum lights','H','I have a daytime exhibition and then a relaxed evening event. I want a skirt with an easy flat shoe.',{'target':'Pair an owned skirt and flat shoes for the exhibition and evening. Explain one coherent transition.','occasion':'daytime event to evening event','avoid':['e-block-heels']}),
      ('three directions','L',None,{})]
    with ThreadPoolExecutor(3)as ex:
        rows=list(ex.map(lambda v:entry(v[0],v[1],v[2],**v[3]),tasks))
    plans={}
    for dollars in [1,2,3]:
        held=0;selected=[]
        for row in rows:
            cost=sum(row['maxNano'])
            if held+cost>dollars*10**9:break
            selected.append(row['label']);held+=cost
        plans[dollars]=dict(coverage=selected,attempts=4*sum(bool(v['maxNano']) for v in rows[:len(selected)]),upperNano=held)
    manifest=dict(authorizedNano=0,dispatchEnabled=False,assumedShortWriteAndOutputNano=rates,
        inventoryHash=sha((root/'docs/qa/live-intelligence-10b-2026-12-07/evidence/frozen-plan.json').read_bytes()),
        rubricHash=sha((old/'rubric.json').read_bytes()),evaluatorHash=sha((old/'bench.cjs').read_bytes()),
        sourceTreeRefs={p:subprocess.check_output(['git','rev-parse','HEAD:'+p],cwd=root).decode().strip()for p in ['functions/src','src','app','shared']},
        review={'unit':'one matched prompt per arm; blind labels before grading','rubric':'unchanged historical fashion and language dimensions; apply each current spec.target separately','report':['instruction pass per target','exact eligible garment IDs and role locks','visible text versus cards','unnecessary attempted operations','repairs and failures','latency median and range','billed cost per delivered result'],'insufficientCoverage':'report observed rows only; no imputation'},rows=rows,plans=plans)
    Path(sys.argv[1]).write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
    print(plans)
if __name__=='__main__':main()
