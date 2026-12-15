// Local emulator-only contract checks for the existing chat-scoped state.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8089');
const requireFunctions = require('node:module').createRequire(path.resolve(__dirname, '../functions/package.json'));
const { initializeApp, deleteApp } = requireFunctions('firebase-admin/app');
const { getFirestore } = requireFunctions('firebase-admin/firestore');
const { prepareMediaWriteForUser } = require('../functions/lib/functions/src/prepareMediaWrite');
const project = 'demo-aura-beta';
const app = initializeApp({ projectId: project });
const db = getFirestore();
const owner = `session-${Date.now()}`;
const document = `users/${owner}/aiChats/dinner/sessionContext/current`;
const token = uid => {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({alg:'none',typ:'JWT'})}.${encode({aud:project,iss:`https://securetoken.google.com/${project}`,sub:uid,user_id:uid,iat:now,exp:now+3600,auth_time:now,firebase:{sign_in_provider:'password',identities:{}}})}.`;
};
const value = x => Array.isArray(x) ? {arrayValue:{values:x.map(value)}} : x && typeof x === 'object' ? {mapValue:{fields:Object.fromEntries(Object.entries(x).map(([k,v])=>[k,value(v)]))}} : typeof x === 'number' ? {doubleValue:x} : {stringValue:x};
async function rest(method, uid, data, target=document) {
  return fetch(`http://127.0.0.1:8089/v1/projects/${project}/databases/(default)/documents/${target}`, {
    method, headers:{Authorization:`Bearer ${token(uid)}`,'Content-Type':'application/json'},
    ...(data ? {body:JSON.stringify({fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,value(v)]))})} : {}),
  });
}
const rows=[];
async function check(name, run) {await run(); rows.push({name,pass:true}); console.log(`PASS ${name}`);}
(async()=>{
  const brief={updatedAt:Date.now(),currentOccasion:'dinner',weather:{tempF:36,condition:'snow'},selectedItems:['owned-shoes']};
  await check('owner can persist the bounded typed brief with a media permit',async()=>{
    await prepareMediaWriteForUser(owner,'aiChats/dinner/sessionContext/current',[{mode:'set',data:brief}]);
    assert.equal((await rest('PATCH',owner,brief)).status,200);
  });
  await check('owner can read their own chat state',async()=>assert.equal((await rest('GET',owner)).status,200));
  await check('another account cannot read the brief',async()=>assert.equal((await rest('GET',owner+'-other')).status,403));
  await check('another account cannot overwrite the brief',async()=>assert.equal((await rest('PATCH',owner+'-other',brief)).status,403));
  await check('another account cannot delete the brief',async()=>assert.equal((await rest('DELETE',owner+'-other')).status,403));
  for(const [name,patch] of [
    ['unknown private field',{privateToken:'never'}],
    ['invalid timestamp',{updatedAt:'yesterday'}],
    ['unknown weather field',{weather:{tempF:36,credential:'never'}}],
    ['too many historical versions',{outfitVersionKeys:Array.from({length:13},(_,i)=>String(i))}],
    ['too many recent items',{recentItemIds:Array.from({length:33},(_,i)=>String(i))}],
  ]) await check(`rejects ${name}`,async()=>{
    const data={...brief,...patch};
    await prepareMediaWriteForUser(owner,'aiChats/dinner/sessionContext/current',[{mode:'set',data}]);
    assert.equal((await rest('PATCH',owner,data)).status,403);
  });
  await check('new chat has no inherited document',async()=>assert.equal((await rest('GET',owner,undefined,`users/${owner}/aiChats/new/sessionContext/current`)).status,404));
  await check('owner can clear temporary context',async()=>{
    const cleared={updatedAt:Date.now()};
    await prepareMediaWriteForUser(owner,'aiChats/dinner/sessionContext/current',[{mode:'set',data:cleared}]);
    assert.equal((await rest('PATCH',owner,cleared)).status,200);
    assert.deepEqual((await db.doc(document).get()).data(),cleared);
  });
  if(process.env.AURA_SESSION_EVIDENCE)fs.writeFileSync(process.env.AURA_SESSION_EVIDENCE,JSON.stringify({localOnly:true,providerRequests:0,rows},null,2));
  console.log(`${rows.length} session security checks passed`);
  await deleteApp(app);
})().catch(async error=>{console.error(error.message);await deleteApp(app);process.exitCode=1;});
