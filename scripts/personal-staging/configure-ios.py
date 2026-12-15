"""Prepare an isolated iOS build checkout from a Firebase-issued staging plist."""
import json, os, pathlib, plistlib, sys
root=pathlib.Path(__file__).resolve().parents[2]
project='aura-rehearsal-20261011'
if os.environ.get('EXPO_PUBLIC_APP_ENV') != 'personal-staging': sys.exit('Not a personal-staging build')
src=pathlib.Path(os.environ['AURA_STAGING_GOOGLE_PLIST'])
data=plistlib.loads(src.read_bytes())
expected={'PROJECT_ID':project,'GCM_SENDER_ID':'1087494190017','BUNDLE_ID':'com.kasat.aura','GOOGLE_APP_ID':'1:1087494190017:ios:2e927966151cda400a7540','STORAGE_BUCKET':project+'.firebasestorage.app'}
if any(data.get(k)!=v for k,v in expected.items()):sys.exit('Staging Firebase input mismatch')
if any(os.environ.get(k) for k in ('EXPO_PUBLIC_AURA_USE_EMULATORS','EXPO_PUBLIC_SENTRY_DSN')):sys.exit('Staging environment includes an unverified service')
if not os.environ.get('AURA_ISOLATED_BUILD_CHECKOUT') and not os.environ.get('EAS_BUILD'):sys.exit('Use a dedicated build checkout')
for p in (root/'GoogleService-Info.plist',root/'ios/AURA/GoogleService-Info.plist'): p.write_bytes(plistlib.dumps(data))
def remove_old_schemes(rows):
 out=[]
 for row in rows:
  schemes=[x for x in row.get('CFBundleURLSchemes',[]) if not x.startswith('com.googleusercontent.apps.')]
  if schemes:out.append(dict(row,CFBundleURLSchemes=schemes))
 if data.get('REVERSED_CLIENT_ID'):out.append({'CFBundleURLSchemes':[data['REVERSED_CLIENT_ID']]})
 return out
p=root/'ios/AURA/Info.plist';info=plistlib.loads(p.read_bytes());info['CFBundleURLTypes']=remove_old_schemes(info.get('CFBundleURLTypes',[]));info['AURAEnvironment']='personal-staging';p.write_bytes(plistlib.dumps(info))
p=root/'app.json';q=json.loads(p.read_text());q['expo']['ios']['infoPlist']['CFBundleURLTypes']=remove_old_schemes(q['expo']['ios']['infoPlist'].get('CFBundleURLTypes',[]));q['expo']['android'].pop('googleServicesFile',None);p.write_text(json.dumps(q,indent=2)+'\n')
