#!/usr/bin/env node
// Isolated local profile-permit race. No provider requests or production paths.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {createRequire}=require('node:module');
assert.equal(process.env.GCLOUD_PROJECT,'demo-aura-local');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18899');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19298');
const req=createRequire(path.resolve(__dirname,'../functions/package.json'));
const {initializeApp,deleteApp}=req('firebase-admin/app'),{getFirestore}=req('firebase-admin/firestore');
const app=initializeApp({projectId:'demo-aura-local'}),db=getFirestore();
const a=JSON.parse(fs.readFileSync('/tmp/aura-engineering-audit-2026-12-06/accounts.local.json')).n0;
const ref=db.doc(`users/${a.uid}/profile/styleProfile`);
const encode=v=>v===null?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
(async()=>{
 const login=await fetch('http://127.0.0.1:19298/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local-fixture',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:a.email,password:a.password,returnSecureToken:true})});
 const session=await login.json();assert.equal(login.status,200);
 const headers={'content-type':'application/json',authorization:`Bearer ${session.idToken}`};
 const prepare=async data=>{
  const r=await fetch('http://127.0.0.1:15811/demo-aura-local/us-central1/prepareMediaWrite',{method:'POST',headers,body:JSON.stringify({data:{uid:a.uid,target:'profile/styleProfile',patches:[{mode:'merge',data}]}})});
  assert.equal(r.status,200);await r.arrayBuffer();
 };
 const commit=async data=>{
  const mask=Object.keys(data).map(k=>'updateMask.fieldPaths='+encodeURIComponent(k)).join('&');
  const r=await fetch(`http://127.0.0.1:18899/v1/projects/demo-aura-local/databases/(default)/documents/${ref.path}?${mask}`,{method:'PATCH',headers,body:JSON.stringify({fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,encode(v)]))})});
  await r.arrayBuffer();return r.status;
 };
 assert.equal((await ref.get()).exists,false,'Synthetic test profile must be unused');
 await ref.set({name:'before',profilePreferences:{firstName:'before'}});
 const account={name:'Synthetic Name'},preferences={profilePreferences:{firstName:'Synthetic Name'}};
 await prepare(account);await prepare(preferences);
 const collision=[await commit(account),await commit(preferences)];
 assert.deepEqual(collision,[403,200]);
 await prepare(account);const sequentialAccount=await commit(account);
 await prepare(preferences);const sequentialPreferences=await commit(preferences);
 assert.deepEqual([sequentialAccount,sequentialPreferences],[200,200]);
 const final=(await ref.get()).data();assert.equal(final.name,final.profilePreferences.firstName);
 const out={environment:'Authenticated demo emulators; actual prepareMediaWrite and Firestore rules',concurrentPermits:{statuses:collision,confirmedLostPermit:true},sequential:{statuses:[sequentialAccount,sequentialPreferences],bothFieldsPreserved:true},liveProviderRequests:0};
 fs.writeFileSync('docs/qa/engineering-audit-2026-12-06/evidence/profile-write-race.json',JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{await db.recursiveDelete(ref);await db.terminate();await deleteApp(app);});
