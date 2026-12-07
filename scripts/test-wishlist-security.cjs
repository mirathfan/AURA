// Local demo emulators only. Exercises actual callable authentication and Firestore rules.
const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const {randomUUID} = require('node:crypto');
const path = require('node:path');
const host=process.env.FIRESTORE_EMULATOR_HOST, project=process.env.GCLOUD_PROJECT,functionsHost=process.env.WISHLIST_FUNCTIONS_HOST;
assert.match(host||'',/^127\.0\.0\.1:\d+$/);assert.match(project||'',/^demo-[a-z0-9-]+$/);assert.match(functionsHost||'',/^127\.0\.0\.1:\d+$/);
process.env.FUNCTIONS_EMULATOR='true';process.env.WISHLIST_FIXTURES='true';
const req=createRequire(path.resolve(__dirname,'../functions/package.json'));
const {initializeApp,deleteApp}=req('firebase-admin/app');const {getFirestore,Timestamp}=req('firebase-admin/firestore');
const app=initializeApp({projectId:project}),db=getFirestore();
const {mutateWishlist,recordWishlistObservation,wishlistHash}=require('../functions/lib/functions/src/products/wishlist');
const {runWishlistMonitorBatch,queueWishlistWebhook}=require('../functions/lib/functions/src/products/wishlistMonitoring');
const {deliverWishlistEventMock,cleanupWishlistSubscriptions}=require('../functions/lib/functions/src/products/wishlistNotifications');
const {DEFAULT_WISHLIST_MONITOR_POLICY}=require('../functions/lib/shared/wishlistMonitoring');
const {deleteDocumentTree}=require('../functions/lib/functions/src/shared/deleteDocumentTree');
const run=`wishlist-test-${randomUUID()}`,owner=`${run}-a`,other=`${run}-b`,checks=[];
const identity={provider:'channel3',productId:run,listingId:'offer-one',merchant:'fixture.example',country:'US',currency:'USD',selection:[{name:'Color',label:'Chocolate'},{name:'Size',label:'L'}]};
function token(uid){const enc=v=>Buffer.from(JSON.stringify(v)).toString('base64url'),now=Math.floor(Date.now()/1000);return `${enc({alg:'none',typ:'JWT'})}.${enc({aud:project,iss:`https://securetoken.google.com/${project}`,sub:uid,user_id:uid,iat:now,exp:now+3600,auth_time:now,firebase:{sign_in_provider:'password',identities:{}}})}.`;}
async function rest(method,target,uid,fields){return fetch(`http://${host}/v1/projects/${project}/databases/(default)/documents/${target}`,{method,headers:{'content-type':'application/json',...(uid?{authorization:`Bearer ${token(uid)}`}:{})},...(fields?{body:JSON.stringify({fields})}:{})});}
async function check(name,fn){await fn();checks.push({name,pass:true});}
const save=(uid,patch={})=>mutateWishlist(uid,{op:'save',identity:{...identity,...patch},surfaceProductId:`channel3-${run}`,metadata:{name:'Authorized test jacket',category:'outerwear',colors:['Chocolate'],imageUrl:'http://127.0.0.1:18088/aura-fixture-jacket.png'}}).then(r=>r.item);
let base,quotaBefore,monthBefore,dayRef,monthRef;
(async()=>{
 await db.doc(`users/${owner}`).set({profilePreferences:{notifications:{shoppingEnabled:true,shoppingPush:true}}});await db.doc(`users/${other}`).set({});
 await check('callable rejects unauthenticated mutation',async()=>{const r=await fetch(`http://${functionsHost}/${project}/us-central1/wishlistAction`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({data:{op:'save',identity}})});assert.equal(r.status,401);});
 await check('callable derives owner from authenticated session',async()=>{const r=await fetch(`http://${functionsHost}/${project}/us-central1/wishlistAction`,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${token(owner)}`},body:JSON.stringify({data:{op:'save',identity,ownerId:other,surfaceProductId:`channel3-${run}`}})});assert.equal(r.status,200);const b=await r.json();assert.equal(b.result.item.ownerId,owner);base=b.result.item;});
 await check('concurrent saves create one canonical item',async()=>{const items=await Promise.all([save(owner),save(owner),save(owner)]);assert(items.every(i=>i.id===base.id));assert.equal((await db.collection(`users/${owner}/wishlist`).get()).size,1);});
 await check('user metadata cannot authorize provider-image retention',async()=>{await mutateWishlist(owner,{op:'save',identity:{...identity,productId:run+'-unsafe'},metadata:{name:'test',imageUrl:'https://cdn.trychannel3.com/private.jpg',imageRetentionAllowed:true}});const rows=await db.collection(`users/${owner}/wishlist`).get();assert(rows.docs.every(d=>!d.get('metadata.imageRetentionAllowed')&&!String(d.get('metadata.imageUrl')||'').includes('trychannel3')));});
 await check('owner reads canonical wishlist',async()=>assert.equal((await rest('GET',`users/${owner}/wishlist/${base.id}`,owner)).status,200));
 await check('cross-user read rejected',async()=>assert.equal((await rest('GET',`users/${owner}/wishlist/${base.id}`,other)).status,403));
 await check('anonymous read rejected',async()=>assert.equal((await rest('GET',`users/${owner}/wishlist/${base.id}`)).status,403));
 for(const [label,target] of [['wishlist',`users/${owner}/wishlist/${base.id}`],['price event',`users/${owner}/wishlistEvents/fake`],['device token',`users/${owner}/wishlistDevices/fake`],['monitor',`wishlistMonitors/fake`]])await check(`client cannot forge ${label}`,async()=>assert.equal((await rest('PATCH',target,owner,{priceMinor:{integerValue:'1'}})).status,403));
 await check('cross-user mutation by ID cannot find private item',async()=>await assert.rejects(mutateWishlist(other,{op:'edit',id:base.id,notes:'foreign'}),e=>e.code==='not-found'));
 await check('different color size merchant region and currency remain separate',async()=>{for(const patch of [{selection:[{name:'color',label:'Black'},{name:'size',label:'L'}]},{selection:[{name:'color',label:'Chocolate'},{name:'size',label:'M'}]},{merchant:'other.example'},{country:'GB'},{currency:'EUR'}])assert.notEqual((await save(owner,patch)).id,base.id);});
 await check('target and percentage preferences validate on server',async()=>{await assert.rejects(mutateWishlist(owner,{op:'edit',id:base.id,targetMinor:-1}));await assert.rejects(mutateWishlist(owner,{op:'edit',id:base.id,alerts:{percent:101}}));});
 const read=async()=> (await db.doc(`users/${owner}/wishlist/${base.id}`).get()).data();let at=base.savedAt;
 const observe=(price,patch={})=>recordWishlistObservation(owner,base.id,{id:String(++at),identityKey:base.identityKey,at,priceMinor:price,currency:'USD',stock:'unknown',sizeStock:'unknown',selectedSize:'l',reliability:'verified',source:'fixture',...patch},at);
 await mutateWishlist(owner,{op:'edit',id:base.id,targetMinor:8000,alerts:{enabled:true,target:true,cooldownMs:0}});
 await check('119 to 79 creates exactly one target event',async()=>{for(const p of [11900,10900,9900,7900,7900])await observe(p);assert.equal((await db.collection(`users/${owner}/wishlistEvents`).get()).size,1);});
 await check('history has no duplicate unchanged value',async()=>assert.equal((await read()).history.length,4));
 await check('wrong variant currency stale and unreliable evidence cannot alert',async()=>{const before=(await db.collection(`users/${owner}/wishlistEvents`).get()).size;for(const patch of [{identityKey:'wrong'},{currency:'EUR'},{reliability:'listed'},{source:'provider'},{at:at-3600000},{priceMinor:-1}])await observe(100,patch);assert.equal((await db.collection(`users/${owner}/wishlistEvents`).get()).size,before);});
 await check('unknown to available is never size restock',async()=>{await mutateWishlist(owner,{op:'edit',id:base.id,alerts:{target:false,sizeRestock:true}});await observe(11900,{sizeStock:'unknown'});const events=await observe(11900,{stock:'available',sizeStock:'available'});assert.equal(events.length,0);});
 await check('exact selected size out-of-stock to available alerts once',async()=>{await observe(11900,{sizeStock:'out_of_stock'});const events=await observe(11900,{sizeStock:'available'});assert.deepEqual(events.map(e=>e.type),['size_restock']);assert.equal((await observe(11900,{sizeStock:'available'})).length,0);});
 await check('preference edits rearm only on later crossing',async()=>{await mutateWishlist(owner,{op:'edit',id:base.id,targetMinor:12000,alerts:{target:true,sizeRestock:false}});assert.equal((await observe(11900)).length,0);await observe(12900);assert.deepEqual((await observe(11900)).map(e=>e.type),['target']);});
 const deviceId=randomUUID(),deviceToken=`mock:${run}`;
 const deviceCall=async(uid,data)=>fetch(`http://${functionsHost}/${project}/us-central1/wishlistDevice`,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${token(uid)}`},body:JSON.stringify({data})});
 await check('device registration rejects unsupported operation',async()=>assert.equal((await deviceCall(owner,{op:'invalid',deviceId,token:deviceToken})).status,400));
 await check('token rotation isolates its current owner and logout revokes it',async()=>{
  assert.equal((await deviceCall(owner,{op:'register',deviceId,token:deviceToken})).status,200);
  assert.equal((await deviceCall(other,{op:'register',deviceId,token:deviceToken})).status,200);
  assert.equal((await db.doc(`users/${owner}/wishlistDevices/${deviceId}`).get()).exists,false);
  assert.equal((await db.doc(`users/${other}/wishlistDevices/${deviceId}`).get()).get('ownerId'),other);
  assert.equal((await deviceCall(other,{op:'revoke',deviceId})).status,200);
  assert.equal((await db.doc(`wishlistDeviceOwners/${wishlistHash(deviceToken)}`).get()).exists,false);
 });
 const eventDoc=(await db.collection(`users/${owner}/wishlistEvents`).orderBy('at','desc').limit(1).get()).docs[0];
 await db.doc(`users/${owner}/wishlistDevices/fixture-device`).set({ownerId:owner,active:true,expiresAt:at+60000,token:'mock:device'});
 await check('mock delivery is idempotent across concurrent retries',async()=>{const r=await Promise.all([deliverWishlistEventMock(owner,eventDoc.id,at),deliverWishlistEventMock(owner,eventDoc.id,at)]);assert.equal(r.reduce((n,r)=>n+r.delivered,0),1);assert.equal((await db.collection(`users/${owner}/wishlistMockDeliveries`).get()).size,1);});
 await check('read-state updates do not allow forged event fields',async()=>{await mutateWishlist(owner,{op:'readEvent',id:eventDoc.id,currentMinor:0});assert.equal((await eventDoc.ref.get()).get('currentMinor'),11900);assert.equal((await eventDoc.ref.get()).get('read'),true);});
 await check('legacy saves migrate once and retain stable reference',async()=>{await db.doc(`users/${other}/shoppingRecommendationFeedback/bad`).set({userId:other,productId:'invalid/product',action:'saved',createdAt:Timestamp.fromMillis(at)});await db.doc(`users/${other}/shoppingRecommendationFeedback/legacy`).set({userId:other,productId:'channel3-legacyfixture',action:'saved',createdAt:Timestamp.fromMillis(at)});await mutateWishlist(other,{op:'migrate'});await mutateWishlist(other,{op:'migrate'});assert.equal((await db.collection(`users/${other}/wishlist`).get()).size,1);});
 let shared=await save(other);await mutateWishlist(other,{op:'edit',id:shared.id,alerts:{enabled:true,target:true},targetMinor:8000});
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10);dayRef=db.doc(`providerUsage/channel3-${day}`);monthRef=db.doc(`providerUsage/channel3-month-${day.slice(0,7)}`);quotaBefore=(await dayRef.get()).data();monthBefore=(await monthRef.get()).data();
 let calls=0;const policy={...DEFAULT_WISHLIST_MONITOR_POLICY,enabled:true,retentionAllowed:true};const refresh=async identity=>{calls++;await new Promise(r=>setTimeout(r,25));return {id:'shared-'+now,identityKey:JSON.stringify(identity),at:now,priceMinor:7900,currency:'USD',stock:'unknown',sizeStock:'unknown',selectedSize:'l',reliability:'verified',source:'fixture'};};
 await check('concurrent monitoring workers share one provider request',async()=>{await Promise.all([runWishlistMonitorBatch({now,policy,refresh}),runWishlistMonitorBatch({now,policy,refresh})]);assert.equal(calls,1);});
 await check('cache and refresh cadence prevent another request',async()=>{await runWishlistMonitorBatch({now:now+100,policy,refresh});assert.equal(calls,1);});
 await check('large subscriber groups continue without a duplicate provider request',async()=>{
  const monitor=db.doc(`wishlistMonitors/${wishlistHash(base.identityKey)}`);
  const batch=db.batch();for(let n=0;n<201;n++)batch.set(monitor.collection('subscribers').doc(`a-${String(n).padStart(4,'0')}`),{ownerId:owner,itemId:'missing'});await batch.commit();
  await monitor.update({nextAt:now+1000});const before=calls;
  await runWishlistMonitorBatch({now:now+1000,policy,refresh});assert.equal(calls,before+1);assert((await monitor.get()).get('pendingFanout.cursor'));
  await runWishlistMonitorBatch({now:now+1001,policy,refresh});assert.equal(calls,before+1);assert.equal((await monitor.get()).get('pendingFanout'),null);
  assert.equal((await monitor.collection('subscribers').get()).size,2);
 });
 await check('quota exhaustion prevents provider transport',async()=>{await db.doc(`wishlistMonitors/${wishlistHash(base.identityKey)}`).update({nextAt:now});await runWishlistMonitorBatch({now,policy:{...policy,dailyRequests:0},refresh});assert.equal(calls,2);});
 await check('authenticated webhook uses stable body event ID independently of delivery ID',async()=>{
  const eventCount=(await db.collection(`users/${owner}/wishlistEvents`).get()).size;
  await db.doc(`wishlistProviderSubscriptions/${wishlistHash(run)}`).set({monitorKey:wishlistHash(base.identityKey)});
  const body={id:run,type:'offer.availability.changed',data:{subscription_id:run}};
  assert.equal(await queueWishlistWebhook(body,'msg-first',now),true);
  assert.equal(await queueWishlistWebhook(body,'msg-redelivery',now),false);
  assert.equal((await db.collection(`users/${owner}/wishlistEvents`).get()).size,eventCount);
 });
 await check('purchase never copies listed price into actual amount',async()=>{const p=await mutateWishlist(owner,{op:'purchase',id:base.id,purchase:{date:new Date(now).toISOString().slice(0,10),amountMinor:null,currency:'USD',retailer:'User confirmed',size:'L',variant:'Chocolate'}});assert.equal(p.item.purchase.amountMinor,null);assert.equal(p.item.status,'purchased');assert.equal(p.item.ownedItemId,null);});
 await check('duplicate confirmation is idempotent',async()=>{const before=(await read()).purchase;await mutateWishlist(owner,{op:'purchase',id:base.id,purchase:{amountMinor:1}});assert.deepEqual((await read()).purchase,before);});
 let importId;
 await check('failed or repeated closet handoff uses one unowned review draft',async()=>{const [a,b]=await Promise.all([mutateWishlist(owner,{op:'beginImport',id:base.id}),mutateWishlist(owner,{op:'beginImport',id:base.id})]);assert.equal(a.ownedItemId,b.ownedItemId);importId=a.ownedItemId;assert.equal((await db.collection(`users/${owner}/items`).get()).size,1);assert.equal((await db.doc(`users/${owner}/items/${importId}`).get()).get('isDraft'),true);await assert.rejects(mutateWishlist(owner,{op:'linkOwned',id:base.id,ownedItemId:importId}),e=>e.code==='failed-precondition');});
 await check('completed reviewed garment links without another closet record',async()=>{await db.doc(`users/${owner}/items/${importId}`).update({isDraft:false,draftState:'ready',name:'User reviewed fixture'});await mutateWishlist(owner,{op:'linkOwned',id:base.id,ownedItemId:importId});assert.equal((await read()).status,'imported');const r=await mutateWishlist(owner,{op:'beginImport',id:base.id});assert.equal(r.imported,true);assert.equal((await db.collection(`users/${owner}/items`).get()).size,1);});
 await check('remove stops subscriptions and preserves owned garment',async()=>{await mutateWishlist(owner,{op:'remove',id:base.id});assert.equal((await db.doc(`wishlistMonitors/${wishlistHash(base.identityKey)}/subscribers/${owner}-${base.id}`).get()).exists,false);assert.equal((await db.doc(`users/${owner}/items/${importId}`).get()).exists,true);assert.deepEqual(await observe(1),[]);});
 await check('removed owned product can be restored without forgetting its purchase',async()=>{await mutateWishlist(owner,{op:'remove',id:base.id});const restored=await save(owner);assert.equal(restored.status,'imported');assert.equal(restored.ownedItemId,importId);assert.equal(restored.latest,null);});
 await check('account deletion fence blocks wishlist resurrection',async()=>{await db.doc(`accountDeletionJobs/${other}`).set({state:'deleting'});await assert.rejects(save(other,{productId:'blocked'}),e=>e.code==='failed-precondition');});
 await check('account cleanup removes shared subscriptions and token ownership',async()=>{await db.doc(`wishlistDeviceOwners/${run}`).set({ownerId:other,deviceId:'fixture'});await cleanupWishlistSubscriptions(other);assert.equal((await db.collectionGroup('subscribers').where('ownerId','==',other).get()).size,0);assert.equal((await db.doc(`wishlistDeviceOwners/${run}`).get()).exists,false);});
 console.log(JSON.stringify({passed:checks.length,checks,liveProviderRequests:0,liveCredits:0,externalNotifications:0},null,2));
})().catch(e=>{console.error(JSON.stringify({failure:e.message,passed:checks.length}));process.exitCode=1;}).finally(async()=>{
 for(const uid of [owner,other]){await cleanupWishlistSubscriptions(uid);await deleteDocumentTree(db.doc(`users/${uid}`));await db.doc(`accountDeletionJobs/${uid}`).delete();}
 const monitors=await db.collection('wishlistMonitors').get();for(const m of monitors.docs)if(String(m.get('identity.productId')||'').startsWith(run))await deleteDocumentTree(m.ref);
 if(dayRef){if(quotaBefore)await dayRef.set(quotaBefore);else await dayRef.delete();}if(monthRef){if(monthBefore)await monthRef.set(monthBefore);else await monthRef.delete();}
 await db.doc(`wishlistProviderSubscriptions/${wishlistHash(run)}`).delete();await db.doc(`wishlistWebhookReceipts/${wishlistHash(run)}`).delete();
 await deleteApp(app);
});
