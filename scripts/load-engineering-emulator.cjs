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
async function group(name,fn){const before=events().length,start=performance.now();const details=await fn();rows.push({name,elapsedMs:performance.now()-start,fixtureEvents:counts(events().slice(before)),...details});fs.writeFileSync(root+'/load-progress.json',JSON.stringify(rows,null,2));}
(async()=>{
 await group('concurrent outfits, four authenticated sessions',async()=>{
  const responses=await Promise.all(['n10','n50','n100','n250'].map(key=>call(key,'runAuraStylingAgent',{query:'Give me one everyday outfit from my closet without shopping.',count:1,useStyleMemory:false,includeDiagnostics:true})));
  return {responses:responses.map(r=>({status:r.status,ms:r.ms,error:r.value.error?.status,mode:r.value.result?.mode,outfits:r.value.result?.outfits?.length,diagnostics:r.value.result?.diagnostics}))};
 });
 await group('zero and one-thousand item styling limits',async()=>({responses:await Promise.all(['n0','n1000'].map(async key=>{const r=await call(key,'runAuraStylingAgent',{query:'Give me one everyday outfit without shopping.',count:1,useStyleMemory:false});return {profile:key,status:r.status,ms:r.ms,error:r.value.error?.status,message:r.value.error?.message,mode:r.value.result?.mode,outfits:r.value.result?.outfits?.length};}))}));
 const search={itemType:'brown utility jacket',category:'outerwear',maxResults:3,currency:'USD',country:'us',sourceScreen:'home'};
 await group('four concurrent same-query searches and subsequent cache reuse',async()=>{
  const responses=await Promise.all(['n10','n50','n100','n250'].map(key=>call(key,'searchLiveProducts',search)));
  const cached=await call('n10','searchLiveProducts',search);
  return {responses:[...responses,cached].map(r=>({status:r.status,ms:r.ms,cacheHit:r.value.result?.cacheHit,count:r.value.result?.products?.length,error:r.value.error?.status}))};
 });
 await group('eight duplicate wear commits',async()=>{
  const ref=db.doc('users/'+accounts.n10.uid+'/wearSummaries/garment-0000'),before=(await ref.get()).get('count')||0;
  const payload={op:'wear',itemIds:['garment-0000'],dateKey:'2026-12-06',timezone:'America/Chicago',actionId:'phase9-duplicate-wear',source:'manual'};
  const responses=await Promise.all(Array.from({length:8},()=>call('n10','wardrobeFinancialAction',payload)));
  const after=(await ref.get()).get('count')||0;assert.equal(after-before,1);assert(responses.every(r=>r.status===200));
  return {countBefore:before,countAfter:after,successful:responses.length,latenciesMs:responses.map(r=>r.ms),duplicateResults:responses.map(r=>r.value.result)};
 });
 await group('unauthenticated, malformed and concurrent rate-limit rejection',async()=>{
  const noAuth=await call('n500','runAuraStylingAgent',{query:'outfit'},false);
  const malformed=await call('n500','searchLiveProducts',{itemType:'jacket',maxPrice:-1});
  const rate=await Promise.all(Array.from({length:8},()=>call('n500','runAuraStylingAgent',{query:'How many shirts do I own?',useStyleMemory:false})));
  assert.equal(noAuth.status,401);assert.equal(malformed.status,400);assert(rate.some(r=>r.status===429));
  return {noAuth:noAuth.status,malformed:malformed.status,rateStatuses:rate.map(r=>r.status),latenciesMs:rate.map(r=>r.ms)};
 });
 const out={environment:'Authenticated local Firebase emulators and controlled provider fixtures; no cloud scalability or live model quality claim',calls,rows};
 fs.writeFileSync(path.resolve('docs/qa/engineering-audit-2026-12-06/evidence/load.json'),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify({calls,groups:rows.map(r=>({name:r.name,elapsedMs:r.elapsedMs,fixtureEvents:r.fixtureEvents}))}));
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{await db.terminate();await deleteApp(app);});
