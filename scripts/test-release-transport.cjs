#!/usr/bin/env node
// Loopback TCP interruption through real Firebase SDK and AURA client functions.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),Module=require('node:module');
const {performance}=require('node:perf_hooks');const repo=path.resolve(__dirname,'..'),root=process.env.AURA_AUDIT_ROOT;
assert(root?.startsWith('/tmp/aura-release-hardening-10a-'));assert.equal(process.env.GCLOUD_PROJECT,'demo-aura-local');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18899');assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19298');
const sdk=require('firebase/firestore'),fa=require('firebase/app'),as=require('firebase/auth'),fns=require('firebase/functions'),ss=require('firebase/storage');
const app=fa.initializeApp({projectId:'demo-aura-local',apiKey:'offline-fixture',storageBucket:'demo-aura-local.appspot.com'},'transport');
const auth=as.getAuth(app);as.connectAuthEmulator(auth,'http://127.0.0.1:19298',{disableWarnings:true});
const db=sdk.getFirestore(app);sdk.connectFirestoreEmulator(db,'127.0.0.1',18899);
fns.connectFunctionsEmulator(fns.getFunctions(app),'127.0.0.1',15812);
const storage=ss.getStorage(app);ss.connectStorageEmulator(storage,'127.0.0.1',19710);
const req=Module.createRequire(path.join(repo,'functions/package.json')),adminApp=req('firebase-admin/app').initializeApp({projectId:'demo-aura-local'},'transport');
const admin=req('firebase-admin/firestore').getFirestore(adminApp),account=JSON.parse(fs.readFileSync(path.join(root,'accounts.local.json'))).n50;
const modes={functions:'pass',storage:'pass'},requests=[],servers=[],heldSockets=[];
async function proxy(kind,port,target){const server=http.createServer((incoming,outgoing)=>{
 const row={kind,mode:modes[kind],method:incoming.method,at:Date.now(),forwarded:false};requests.push(row);
 if(row.mode==='hold'){heldSockets.push(incoming.socket);incoming.socket.once('close',()=>{row.socketClosedAt=Date.now();});return;}
 if(row.mode==='cut-before'){incoming.socket.destroy();return;}
 const upstream=http.request({hostname:'127.0.0.1',port:target,path:incoming.url,method:incoming.method,headers:{...incoming.headers,host:`127.0.0.1:${target}`}},response=>{
  row.status=response.statusCode;const chunks=[];response.on('data',chunk=>chunks.push(chunk));response.on('end',()=>{
   if(row.mode==='cut-after'){outgoing.destroy();row.responseLost=true;return;}
   outgoing.writeHead(response.statusCode,response.headers);outgoing.end(Buffer.concat(chunks));
  });
 });row.forwarded=true;upstream.on('error',()=>outgoing.destroy());incoming.pipe(upstream);
 });await new Promise(done=>server.listen(port,'127.0.0.1',done));servers.push(server);}
const TS=require('typescript'),realLoad=Module._load,realResolve=Module._resolveFilename;global.__DEV__=false;
Module._resolveFilename=function(id,parent,...rest){return realResolve.call(this,id.startsWith('@/')?path.join(repo,id.slice(2)):id,parent,...rest);};
Module._extensions['.ts']=(m,file)=>m._compile(TS.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:TS.ModuleKind.CommonJS,target:TS.ScriptTarget.ES2022}}).outputText,file);
Module._load=function(id,parent,...rest){
 let resolved;try{resolved=Module._resolveFilename(id,parent);}catch{}
 if(resolved===path.join(repo,'src/lib/firebase.ts'))return {db,auth,app,storage};
 if(resolved===path.join(repo,'src/lib/auraAgentWeather.ts'))return {getAuraAgentWeatherContext:async()=>undefined,localDateKey:()=> '2026-12-06'};
 return realLoad.call(this,id,parent,...rest);
};
const rows=[];async function scenario(name,fn){const start=performance.now(),offset=requests.length;const data=await fn();rows.push({name,ms:performance.now()-start,requests:requests.slice(offset),...data});fs.writeFileSync(path.join(root,'transport-progress.json'),JSON.stringify(rows,null,2));}
(async()=>{
 await proxy('functions',15812,15811);await proxy('storage',19710,19709);await as.signInWithEmailAndPassword(auth,account.email,account.password);
 const client=require('../src/lib/auraStylingAgent.ts');let outfit;
 await scenario('generation-socket-cut-before-delivery',async()=>{modes.functions='cut-before';let error;try{await client.runAuraStylingAgentClient({query:'Give me a casual outfit for today.',count:1,useStyleMemory:false},{timeoutMs:15000});}catch(e){error=e;}assert(error);return {errorCode:error.code,message:error.message,pass:true};});
 await scenario('generation-recovery',async()=>{modes.functions='pass';const response=await client.runAuraStylingAgentClient({query:'Give me a casual outfit for today.',count:1,useStyleMemory:false},{timeoutMs:15000});outfit=response.outfits?.[0];assert(outfit);return {outfitId:outfit.id,items:outfit.items?.length,pass:true};});
 const save={outfit,query:'Synthetic transport test',sourceMessageId:`transport-${Date.now()}`,agentRunId:'transport-local'};
 const saved=admin.collection(`users/${account.uid}/savedOutfits`);let afterLost;
 // Reset only records created by this repeatable synthetic transport harness.
 for(const doc of (await saved.where('sourceQuery','==','Synthetic transport test').get()).docs)await doc.ref.delete();
 await scenario('save-response-lost-after-server-commit',async()=>{const before=(await saved.count().get()).data().count;modes.functions='cut-after';let error;try{await client.saveAuraAgentOutfitClient(save,{timeoutMs:15000});}catch(e){error=e;}assert(error);afterLost=(await saved.count().get()).data().count;assert.equal(afterLost,before+1);return {clientError:error.code,serverWrites:1,pass:true};});
 await scenario('save-retry-is-idempotent',async()=>{modes.functions='pass';const result=await client.saveAuraAgentOutfitClient(save,{timeoutMs:15000});assert(result.alreadySaved);assert.equal((await saved.count().get()).data().count,afterLost);return {alreadySaved:result.alreadySaved,additionalSavedRecords:0,pass:true};});
 const defaults={uploadRetryMs:storage.maxUploadRetryTime,operationRetryMs:storage.maxOperationRetryTime};
 let configured=false,transfer;try{transfer=require('../src/lib/storageRetryBounds.ts');transfer.configureStorageRetryBounds(storage);configured=true;}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
 // Before the correction, record the real defaults and use a shortened test
 // deadline only to avoid waiting ten minutes. Afterward use shipping bounds.
 if(!configured)storage.maxUploadRetryTime=2000;
 const item=(await admin.collection(`users/${account.uid}/items`).limit(1).get()).docs[0];assert(item);
 const name=`users/${account.uid}/items/${item.id}/uploads/transport-${Date.now()}/primary.png`,image=fs.readFileSync(path.join(repo,'scripts/fixtures/engineering-audit/images/aura-fixture-basic.png'));
 if(!configured)await scenario('sdk-retry-deadline-does-not-abort-stalled-socket',async()=>{modes.storage='hold';let settled=false;const pending=ss.uploadBytes(ss.ref(storage,name),image,{contentType:'image/png'}).then(()=>{settled=true;},()=>{settled=true;});await new Promise(done=>setTimeout(done,2500));const stillPending=!settled;for(const socket of heldSockets.splice(0))socket.destroy();await pending;assert(stillPending);return {configuredRetryMs:2000,stillPendingAfterMs:2500,pass:true};});
 const upload=transfer?.uploadBytesBounded||ss.uploadBytes;
 await scenario('photo-upload-connection-loss',async()=>{modes.storage='cut-before';let error;try{await upload(ss.ref(storage,name),image,{contentType:'image/png'});}catch(e){error=e;}assert(error);return {errorCode:error.code,defaults,configured,configuredUploadRetryMs:storage.maxUploadRetryTime,pass:true};});
 if(configured)await scenario('photo-upload-stalled-socket-bounded',async()=>{modes.storage='hold';let error;try{await upload(ss.ref(storage,name),image,{contentType:'image/png'});}catch(e){error=e;}assert.equal(error?.code,'storage/retry-limit-exceeded');await new Promise(done=>setTimeout(done,50));const socketClosed=Boolean(requests.at(-1).socketClosedAt);for(const socket of heldSockets.splice(0))socket.destroy();return {errorCode:error.code,deadlineMs:transfer.STORAGE_UPLOAD_DEADLINE_MS,socketClosed,nativeAbortVerified:false,limitation:'The installed Firebase Node FetchConnection.abort is unsupported; native XHR cancellation requires independent native verification.',pass:true};});
 await scenario('photo-upload-recovery',async()=>{modes.storage='pass';await upload(ss.ref(storage,name),image,{contentType:'image/png'});const metadata=await ss.getMetadata(ss.ref(storage,name));assert.equal(metadata.size,image.length);return {storedBytes:metadata.size,pass:true};});
 if(configured)await scenario('metadata-stalled-socket-bounded',async()=>{modes.storage='hold';let error;try{await transfer.getDownloadURLBounded(ss.ref(storage,name));}catch(e){error=e;}assert.equal(error?.code,'storage/retry-limit-exceeded');for(const socket of heldSockets.splice(0))socket.destroy();return {errorCode:error.code,deadlineMs:transfer.STORAGE_READ_DEADLINE_MS,pass:true};});
 const out={environment:'Loopback socket destruction, real Firebase SDK and AURA generation/save clients. Weather lookup stubbed; provider responses remain fail-closed fixtures. Photo uses actual SDK, not native file picker.',rows,liveProviderRequests:0,pass:rows.every(r=>r.pass)};fs.writeFileSync(path.join(root,'transport.json'),JSON.stringify(out,null,2));console.log(JSON.stringify(out));
})().catch(e=>{console.error(e.stack);process.exitCode=1;}).finally(async()=>{for(const server of servers){server.closeAllConnections();await new Promise(done=>server.close(done));}await sdk.terminate(db);await fa.deleteApp(app);await admin.terminate();await req('firebase-admin/app').deleteApp(adminApp);});
