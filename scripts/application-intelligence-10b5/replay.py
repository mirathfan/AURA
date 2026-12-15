"""Replay historical responses without a provider. Accept only the synthetic 10B.4 archive."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import json
import os
import subprocess

root = Path(__file__).resolve().parents[2]
bench = root / 'scripts/model-comparison-10b4'
cases = json.loads((bench / 'cases.json').read_text())
key = json.loads((root / 'docs/qa/model-comparison-10b4-2026-12-07/evidence/key.json').read_text())

def compact(out):
    return dict(reply=out.get('visible'), cards=[dict(title=g['title'], occasion=g['occasion'],
                items=[i['itemId'] for i in g['items']], explanation=g['explanation'],
                tips=g.get('stylingTips', [])) for g in out.get('outfits', [])])

def run(args):
    t, model, old, histories = args
    z = old[t['id']][model]
    hist = histories[model][t['id']]
    body = dict(spec=t, history=hist, raw=z.get('text'))
    logfile = subprocess.check_output(['node', bench/'bench.cjs'], input=json.dumps(body).encode(),cwd=root)
    a = json.loads(logfile.split(b'RESULT ')[-1]);o = a.get('out') or {}
    return dict(model=model, case=t['id'], calls=int(bool(a.get('body')))+int(bool(a.get('repairRequested'))),
                repair=bool(a.get('repairRequested')), schema=a.get('schemaOK'), failure=a.get('failure'),
                before=compact(z['result'].get('out')or {}), after=compact(o))

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument('output',type=Path)
    args=cli.parse_args()
    old=json.loads((Path(__file__).parent/'recorded.json').read_text())
    histories={}
    for m in key['A']:
        h=[]; histories[m]={}
        for t in cases:
            k=t['id'];histories[m][k]=h[:] if t['track']=='B'else []
            if t['track']=='B':
                h.append(dict(query=t['query'],out=old[k][m]['result'].get('out')))
    with ThreadPoolExecutor(5) as ex:
        rows=list(ex.map(run,[(t,m,old,histories)for t in cases for m in key['A']]))
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n')
    print('rows',len(rows),'recorded responses',sum(v['schema'] is not None for v in rows),
          'D cards',sum(bool(v['after']['cards'])for v in rows if v['case']=='D'),
          'T8 attempted',sum(v['calls']for v in rows if v['case']=='T8'))
if __name__=='__main__':main()
