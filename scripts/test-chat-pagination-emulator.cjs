#!/usr/bin/env node
// Actual client pagination + authenticated Firestore emulator, no provider calls.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const {performance}=require('node:perf_hooks');
const repo=path.resolve(__dirname,'..'),root=process.env.AURA_AUDIT_ROOT;
assert(root && root.startsWith('/tmp/aura-release-hardening-10a-'));
assert.equal(process.env.GCLOUD_PROJECT,'demo-aura-local');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18899');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19298');
const sdk=require('firebase/firestore'),fa=require('firebase/app'),authSdk=require('firebase/auth');
const client=fa.initializeApp({projectId:'demo-aura-local',apiKey:'offline-fixture'},'chat-pagination');
const auth=authSdk.getAuth(client);authSdk.connectAuthEmulator(auth,'http://127.0.0.1:19298',{disableWarnings:true});
const db=sdk.initializeFirestore(client,{experimentalForceLongPolling:true});sdk.connectFirestoreEmulator(db,'127.0.0.1',18899);
const adminReq=Module.createRequire(path.join(repo,'functions/package.json'));
const adminApp=adminReq('firebase-admin/app').initializeApp({projectId:'demo-aura-local'},'chat-pagination-seed');
const admin=adminReq('firebase-admin/firestore').getFirestore(adminApp);
const TS=require('typescript'),realLoad=Module._load,realResolve=Module._resolveFilename;
const reads=[];global.__DEV__=false;
Module._resolveFilename=function(id,parent,...rest){return realResolve.call(this,id.startsWith('@/')?path.join(repo,id.slice(2)):id,parent,...rest);};
Module._extensions['.ts']=(m,file)=>m._compile(TS.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:TS.ModuleKind.CommonJS,target:TS.ScriptTarget.ES2022}}).outputText,file);
Module._load=function(id,parent,...rest){
 if(parent?.filename===path.join(repo,'src/lib/aiChats.ts')){
  if(id==='@/src/lib/firebase')return {db};
  if(id==='@/src/lib/localCache')return {setCachedChatList:async()=>{},setCachedRecentMessages:async()=>{}};
  if(id==='@/src/lib/mediaFirestore')return {...sdk,getDocs:async q=>{const t=performance.now(),s=await sdk.getDocs(q);reads.push({documents:s.size,ms:performance.now()-t});return s;}};
 }
 return realLoad.call(this,id,parent,...rest);
};
function loadVersion(file){const m=new Module(path.join(repo,'src/lib/aiChats.ts'),module);m.filename=path.join(repo,'src/lib/aiChats.ts');m.paths=Module._nodeModulePaths(repo);m._compile(TS.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:TS.ModuleKind.CommonJS,target:TS.ScriptTarget.ES2022}}).outputText,m.filename);return m.exports;}
const account=JSON.parse(fs.readFileSync(path.join(root,'accounts.local.json'))).n1000;
const rows=[];
async function seed(count,mixed){
 const chatId=`phase10-history-${mixed?'mixed-':''}${count}`,base=admin.doc(`users/${account.uid}/aiChats/${chatId}`),now=Date.now();
 await base.set({title:`QA history ${count}`,createdAt:now,updatedAt:now,messageCount:count});
 for(let offset=0;offset<count;offset+=400){const batch=admin.batch();for(let i=offset;i<Math.min(count,offset+400);i++){
  const millis=1700000000000+Math.floor(i/2)*1000;
  batch.set(base.collection('messages').doc(`turn-${String(i).padStart(4,'0')}`),{type:i%2?'assistant':'user',createdAt:mixed&&i%3===0?adminReq('firebase-admin/firestore').Timestamp.fromMillis(millis):millis,
   text:i===0?'Keep my black jacket; no shopping.':`Synthetic stored turn ${i}`,clientCreatedAt:millis,
   ...(i===1?{outfits:[{id:'historical-look',items:['garment-0000','garment-0001','garment-0002']}]}:{}),
   ...(i===2?{text:'Do not recommend this combination again.'}:{}),
  });}await batch.commit();}
 return chatId;
}
(async()=>{
 await authSdk.signInWithEmailAndPassword(auth,account.email,account.password);
 const current=loadVersion(path.join(repo,'src/lib/aiChats.ts'));
 const baseline=fs.existsSync(path.join(root,'baseline-aiChats.ts'))?loadVersion(path.join(root,'baseline-aiChats.ts')):null;
 for(const count of [10,50,100,250,500,1000]){
  const chatId=await seed(count,false);
  let before=null;if(baseline){reads.length=0;const t=performance.now();const old=await baseline.loadChatMessages(account.uid,chatId);before={ms:performance.now()-t,returned:old.length,reads:[...reads]};assert.equal(old.length,count);}
  reads.length=0;const t=performance.now();let page=await current.loadChatMessagePage(account.uid,chatId);const first={ms:performance.now()-t,returned:page.messages.length,bytes:Buffer.byteLength(JSON.stringify(page.messages)),reads:[...reads]};
  assert.equal(page.messages.length,Math.min(count,100));assert.equal(page.messages.at(-1).id,`turn-${String(count-1).padStart(4,'0')}`);
  const all=[...page.messages];while(page.nextCursor){page=await current.loadChatMessagePage(account.uid,chatId,page.nextCursor);all.push(...page.messages);}
  assert.equal(all.length,count);assert.equal(new Set(all.map(m=>m.id)).size,count);assert(all.some(m=>m.id==='turn-0000'&&m.text.includes('no shopping')));assert(all.some(m=>m.id==='turn-0001'&&m.outfits?.[0]?.id==='historical-look'));
  assert.equal((await admin.collection(`users/${account.uid}/aiChats/${chatId}/messages`).count().get()).data().count,count);
  rows.push({count,before,first,totalPageReads:[...reads],allIdsRetained:true,pass:true});
 }
 const mixedChat=await seed(250,true);reads.length=0;let p=await current.loadChatMessagePage(account.uid,mixedChat);const initial=[...p.messages];const all=[...initial];while(p.nextCursor){p=await current.loadChatMessagePage(account.uid,mixedChat,p.nextCursor);all.push(...p.messages);}
 const mixed={count:250,firstIds:initial.map(m=>m.id),allUnique:new Set(all.map(m=>m.id)).size,total:all.length,pass:initial[0].id==='turn-0150'&&initial.at(-1).id==='turn-0249'&&all.length===250&&new Set(all.map(m=>m.id)).size===250};
 const result={environment:'Authenticated local Firestore; real client module. Cache writes stubbed. Not native UI latency.',rows,mixed,pass:rows.every(r=>r.pass)&&mixed.pass};
 fs.writeFileSync(path.join(root,'conversation-emulator.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({rows:rows.map(r=>({count:r.count,before:r.before?.ms,after:r.first.ms,reads:r.first.reads.map(x=>x.documents)})),mixed,pass:result.pass}));assert(result.pass);
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{await sdk.terminate(db);await fa.deleteApp(client);await admin.terminate();await adminReq('firebase-admin/app').deleteApp(adminApp);});
