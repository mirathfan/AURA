// Repeatable shopping ownership regression. Local demo Firestore only; no providers.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const host = process.env.FIRESTORE_EMULATOR_HOST, project = process.env.GCLOUD_PROJECT;
assert.match(host || '', /^127\.0\.0\.1:\d+$/);
assert.match(project || '', /^demo-[a-z0-9-]+$/);
const req = createRequire(path.resolve(__dirname, '../functions/package.json'));
const { initializeApp, deleteApp } = req('firebase-admin/app');
const { getFirestore, Timestamp } = req('firebase-admin/firestore');
const { mediaProjection } = require('../functions/lib/shared/mediaSafety');
const { handleSaveAuraAgentOutfit, handleLogAuraAgentOutfitWear, handlePlanAuraAgentOutfit } = require('../functions/lib/functions/src/ai/wardrobeIntelligence/agentActionCallables');
const app = initializeApp({projectId:project}), db = getFirestore();
const owner = 'shopping-rules-' + randomUUID(), user = db.doc(`users/${owner}`);
const ref = user.collection('savedOutfits').doc('mixed'), checks = [];
function token(uid) { const enc = x => Buffer.from(JSON.stringify(x)).toString('base64url'), now = Math.floor(Date.now()/1000); return `${enc({alg:'none',typ:'JWT'})}.${enc({aud:project,iss:`https://securetoken.google.com/${project}`,sub:uid,user_id:uid,iat:now,exp:now+3600,firebase:{sign_in_provider:'password',identities:{}}})}.`; }
function encode(x) { if (x === null) return {nullValue:null}; if (Array.isArray(x)) return {arrayValue:{values:x.map(encode)}}; if (typeof x === 'object') return {mapValue:{fields:fields(x)}}; if (typeof x === 'boolean') return {booleanValue:x}; if (typeof x === 'number') return {doubleValue:x}; return {stringValue:x}; }
const fields = x => Object.fromEntries(Object.entries(x).map(([k,v]) => [k,encode(v)]));
async function read(uid) { return (await fetch(`http://${host}/v1/projects/${project}/databases/(default)/documents/${ref.path}`,{headers:uid?{authorization:`Bearer ${token(uid)}`}:{}})).status; }
async function patch(target, desired) {
 await target.collection('mediaPermits').doc('latest').set({target:`savedOutfits/${target.id}`,projection:mediaProjection(desired),until:Timestamp.fromMillis(Date.now()+60000)});
 return (await fetch(`http://${host}/v1/projects/${project}/databases/(default)/documents/${target.path}`,{method:'PATCH',headers:{'content-type':'application/json',authorization:`Bearer ${token(owner)}`},body:JSON.stringify({fields:fields(desired)})})).status;
}
async function check(name, fn, expected) { const actual=await fn();assert.equal(actual,expected,name);checks.push({name,actual,expected,pass:true}); }
async function errorCode(work) { try {await work();return 'unexpected_success';} catch(e){return e.code;} }
const productRef={provider:'channel3',productId:'fixture-shoe',merchant:'merchant.example',country:'US',currency:'USD',selectedOptions:[{name:'size',label:'l'}]};
const outfit={outfitId:'fixture-look',title:'Synthetic mixed idea',vibe:'casual',occasion:'everyday',formality:'casual',explanation:'Fixture',stylingTips:[],missingItems:[],items:[{itemId:'owned-top',role:'top',name:'Top',category:'top',colors:['black'],imageUrl:null},{itemId:'owned-bottom',role:'bottom',name:'Bottom',category:'bottom',colors:['black'],imageUrl:null},{itemId:'',role:'footwear',name:'External shoe',category:'footwear',colors:['brown'],imageUrl:null,sourceType:'shopping',productRef}]};
(async()=>{
 const original={active:true,purchaseState:'idea',items:outfit.items};await ref.set(original);
 await check('unauthenticated saved idea read',()=>read(),403);
 await check('owner reads saved idea',()=>read(owner),200);
 await check('other-user saved idea read',()=>read(owner+'-other'),403);
 await check('client cannot mark saved idea owned',()=>patch(ref,{...original,purchaseState:'owned'}),403);
 await check('client cannot replace mixed reference',()=>patch(ref,{...original,items:[]}),403);
 await check('client can archive mixed idea',()=>patch(ref,{...original,active:false}),200);
 const legacy=user.collection('savedOutfits').doc('legacy');await legacy.set({active:true,title:'Legacy'});
 await check('legacy saved outfit remains editable',()=>patch(legacy,{active:false,title:'Legacy'}),200);
 await check('unauthenticated action rejected',()=>errorCode(()=>handleSaveAuraAgentOutfit(undefined,{outfit})),'unauthenticated');
 await check('mixed idea wear rejected',()=>errorCode(()=>handleLogAuraAgentOutfitWear(owner,{outfit})),'failed-precondition');
 await check('mixed idea planning rejected',()=>errorCode(()=>handlePlanAuraAgentOutfit(owner,{outfit,dateKey:'2026-12-05'})),'failed-precondition');
 const forged={...outfit,items:outfit.items.map((i,n)=>({...i,itemId:'missing-'+n,sourceType:'owned',productRef:undefined}))};
 await check('forged owned garment rejected',()=>errorCode(()=>handleSaveAuraAgentOutfit(owner,{outfit:forged})),'failed-precondition');
 console.log(JSON.stringify({checks,liveProviderRequests:0,modelRequests:0},null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{await db.recursiveDelete(user);await deleteApp(app);});
