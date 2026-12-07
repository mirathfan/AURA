#!/usr/bin/env node
// Bounded authenticated emulator traffic only. Run with the external-denying provider fixture preload.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {createRequire}=require('node:module');
const root=process.env.AURA_AUDIT_ROOT||'/tmp/aura-engineering-audit-2026-12-06';
assert.match(root,/^\/tmp\/aura-(?:engineering-audit|release-hardening-10a)-\d{4}-\d{2}-\d{2}$/);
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
const faultFile=root+'/fail-model';
const summaries=[];
async function scenario(name,mode,key,extra){
 const prior=events().length;fs.writeFileSync(faultFile,JSON.stringify(mode));
 const start=performance.now();
 let response;
 try {response=await call(key,'runAuraStylingAgent',{query:'Give me a casual outfit for today.',count:1,useStyleMemory:false});}
 catch(error){response={status:'transport-error',ms:performance.now()-start,value:{error:{status:error.name}}};}
 const result={name,status:response.status,latencyMs:response.ms,error:response.value.error?.status,outfits:response.value.result?.outfits?.length??0,fixtureEvents:counts(events().slice(prior))};
 result.pass=result.outfits===0 && response.status!==200 && (result.fixtureEvents.model_failure_fixture||0)>0;
 summaries.push(result);fs.writeFileSync(root+'/failures-progress.json',JSON.stringify(summaries,null,2));return result;
}
(async()=>{
 for(const [status,key] of [[429,'n50'],[500,'n100'],[503,'n250']])await scenario('provider-'+status,{status},key);
 await scenario('invalid-model-json',{mode:'invalid'},'n50');
 // Real consent watcher aborts a pending fixture fetch; restore this synthetic record afterward.
 const consentRef=db.doc('users/engineering-audit-n100/privacy/aiConsent'),saved=(await consentRef.get()).data();
 try {
  const before=events().length;fs.writeFileSync(faultFile,JSON.stringify({delayMs:3000}));
  const pending=call('n100','runAuraStylingAgent',{query:'Give me a casual outfit for today.',count:1,useStyleMemory:false});
  const deadline=Date.now()+20000;while(!events().slice(before).some(e=>e.kind==='model_failure_fixture')&&Date.now()<deadline)await new Promise(r=>setTimeout(r,50));
  await consentRef.set({...saved,status:'revoked',revision:saved.revision+1});const response=await pending;
  summaries.push({name:'revoked-consent-in-flight',status:response.status,error:response.value.error?.status,outfits:response.value.result?.outfits?.length??0,latencyMs:response.ms,fixtureEvents:counts(events().slice(before)),pass:response.status!==200&&!response.value.result?.outfits?.length});
 } finally {await consentRef.set(saved);}
 await scenario('provider-deadline',{delayMs:65000},'n250');
 fs.rmSync(faultFile,{force:true});
 // Expiry uses a genuine emulator session with only its expiry changed; never log the token.
 const signed=await token('n10'),parts=signed.split('.'),claims=JSON.parse(Buffer.from(parts[1],'base64url'));claims.exp=1;parts[1]=Buffer.from(JSON.stringify(claims)).toString('base64url');
 assert(++calls<=50,'Hard local request bound');
 const response=await fetch('http://127.0.0.1:15811/demo-aura-local/us-central1/runAuraStylingAgent',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+parts.join('.')},body:JSON.stringify({data:{query:'Give me a casual outfit.'}})});
 summaries.push({name:'expired-auth',status:response.status,pass:response.status===401});
 const restored=await call('n10','runAuraStylingAgent',{query:'How many items do I own?',useStyleMemory:false});
 summaries.push({name:'authenticated-recovery-after-expired-token',status:restored.status,pass:restored.status===200});
 const out={environment:'Local authenticated emulators and controlled fixtures; zero live providers',calls,rows:summaries,pass:summaries.every(r=>r.pass)};
 fs.writeFileSync(path.resolve(process.argv[2]||'docs/qa/engineering-audit-2026-12-06/evidence/failures.json'),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));if(!out.pass)process.exitCode=1;
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{fs.rmSync(faultFile,{force:true});await db.terminate();await deleteApp(app);});
