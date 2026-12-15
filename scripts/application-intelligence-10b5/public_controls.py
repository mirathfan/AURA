"""Exercise the public client request builder and callable without manual occasion injection."""
import argparse
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BENCH = HERE.parent / 'model-comparison-10b4'


def check(model, prompt, proposal, expected):
    # Track B calls handleRunAuraStylingAgent after the mobile request builder.
    spec = {'id':'public-occasion-control', 'profile':'C', 'track':'B', 'temp':52, 'query':prompt}
    body = json.dumps(dict(spec=spec,history=[],raw=json.dumps(proposal)))
    process = subprocess.run(['node',BENCH/'bench.cjs'],input=body,cwd=ROOT,text=True,capture_output=True,check=True)
    result = json.loads(process.stdout.split('RESULT ')[-1])
    cards = (result.get('out') or {}).get('outfits',[])
    row = dict(model=model,query=prompt,proposalOccasion=proposal['outfits'][0]['occasion'],
               formality=proposal['outfits'][0]['formality'],expectedDelivery=expected,cardCount=len(cards),
               schema=result.get('schemaOK'),firstAttempt=bool(result.get('body')),
               repairAttempt=bool(result.get('repairRequested')),failure=result.get('failure'))
    if bool(cards) != expected or row['schema'] is not True or not row['firstAttempt'] or row['repairAttempt'] == expected:
        raise ValueError(row)
    return row


def main():
    args=argparse.ArgumentParser()
    args.add_argument('output',type=Path)
    dest=args.parse_args().output
    raw=json.loads((HERE/'recorded.json').read_text())['D']
    template=next(t for t in json.loads((BENCH/'cases.json').read_text()) if t['id']=='D')
    rows=[]
    for model,z in raw.items():
        rows.append(check(model,template['query'],json.loads(z['text']),True))
    for prompt,occasion,formality in [
        ('Give me a weekday office outfit.', 'nightclub','smart_casual'),
        ('Give me a look for a job interview.', 'interview','casual'),
        (template['query'], 'office','smart_casual'),
        (template['query'], 'office to dinner to nightclub','smart_casual'),
    ]:
        value=json.loads(next(iter(raw.values()))['text'])
        value['outfits'][0].update(occasion=occasion,formality=formality)
        rows.append(check('mutated negative control',prompt,value,False))
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n')
    print('Verified four original proposals and four negative controls via the mobile request builder and callable.')


if __name__=='__main__':
    main()
