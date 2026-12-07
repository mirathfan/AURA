"""Print anonymous garments or prose without showing the separately stored mapping."""
import json,sys
from pathlib import Path
from evaluate import BASE as r, ROOT as w
plan=json.loads(next(w.glob('docs/qa/application-intelligence-10b5-*/evidence/future-plan.json')).read_bytes())
key=json.loads((r/'mapping.json').read_bytes())
profiles={p['id']:p for p in json.loads(next(w.glob('docs/qa/live-intelligence-10b-*/evidence/frozen-plan.json')).read_bytes())['profiles']}
for g,row in enumerate(plan['rows']):
 if g<2 or (len(sys.argv)>2 and g not in map(int,sys.argv[2:])):continue
 spec=row['spec'];p=profiles[spec['profile']];items={i['id']:i for i in p['items']}
 if not all((r/f'{g}-{a}.post').exists() for a in range(4)):continue
 print('\n',g,spec['query'],'|',spec['target'],'|',spec['temp'],p['preferences'].get('preferredFit'),p['preferences'].get('styleAesthetics'))
 for alias,a in sorted((v,i)for i,v in enumerate(key[g-2])):
  z=json.loads((r/f'{g}-{a}.post').read_bytes())['result'];o=z.get('out') or {};gs=o.get('outfits')or[]
  if sys.argv[1]=='pieces':print(alias, ' / '.join(', '.join(items.get(i['itemId'],{}).get('name',i['itemId']) for i in v['items']) for v in gs)or 'MISSING')
  else:
   print(alias,o.get('visible') or 'MISSING')
   for v in gs:print(' ',v.get('title'),v.get('occasion'),v.get('explanation'),'; '.join(v.get('stylingTips',[])))
