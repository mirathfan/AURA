#!/usr/bin/env node
// Bounded authenticated emulator traffic only. Run with the external-denying provider fixture preload.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {createRequire}=require('node:module');
const root='/tmp/aura-engineering-audit-2026-12-06';
assert.equal(process.env.GCLOUD_PROJECT,'demo-aura-local');assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18899');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19298');
const req=createRequire(path.resolve(__dirname,'../functions/package.json'));
const {initializeApp,deleteApp}=req('firebase-admin/app'),{getFirestore}=req('firebase-admin/firestore');
const app=initializeApp({projectId:'demo-aura-local'}),db=getFirestore(),accounts=JSON.parse(fs.readFileSync(root+'/accounts.local.json'));
const events=()=>fs.existsSync(root+'/provider-events.jsonl') ? fs.readFileSync(root+'/provider-events.jsonl','utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
const counts=rows=>rows.reduce((a,e)=>{a[e.kind]=(a[e.kind]||0)+1;return a;},{});
const tokens={},rows=[];let calls=0;
async function token(key){if(tokens[key])return tokens[key];const a=accounts[key];const response=await fetch('http://127.0.0.1:19298/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local-fixture',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:a.email,password:a.password,returnSecureToken:true})});const value=await response.json();assert.equal(response.status,200);return tokens[key]=value.idToken;}
async function call(key,endpoint,data,auth=true){assert(++calls<=50,'Hard local request bound');const start=performance.now();const response=await fetch(`http://127.0.0.1:15811/demo-aura-local/us-central1/${endpoint}`,{method:'POST',headers:{'content-type':'application/json',...(auth?{authorization:`Bearer ${await token(key)}`}:{})},body:JSON.stringify({data}),signal:AbortSignal.timeout(180000)});const value=await response.json();return {status:response.status,ms:performance.now()-start,value};}
async function group(name,fn){const before=events().length,start=performance.now();const details=await fn();rows.push({name,elapsedMs:performance.now()-start,fixtureEvents:counts(events().slice(before)),...details});fs.writeFileSync(root+'/generation-load-progress.json',JSON.stringify(rows,null,2));}
(async()=>{
 await group('actual generation through four authenticated sessions',async()=>{
  const responses=await Promise.all(['n10','n50','n100','n250'].map(key=>call(key,'runAuraStylingAgent',{query:'Give me a casual outfit for today.',count:1,useStyleMemory:false,includeDiagnostics:true})));
  assert(responses.every(r=>r.status===200));
  return {responses:responses.map(r=>({status:r.status,ms:r.ms,error:r.value.error?.status,mode:r.value.result?.mode,outfits:r.value.result?.outfits?.length,diagnostics:r.value.result?.diagnostics}))};
 });
 const out={environment:'Authenticated local Firebase emulators and controlled provider fixtures; no cloud scalability or live model quality claim',calls,rows};
 fs.writeFileSync(path.resolve('docs/qa/engineering-audit-2026-12-06/evidence/generation-load.json'),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify({calls,groups:rows.map(r=>({name:r.name,elapsedMs:r.elapsedMs,fixtureEvents:r.fixtureEvents}))}));
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{await db.terminate();await deleteApp(app);});
