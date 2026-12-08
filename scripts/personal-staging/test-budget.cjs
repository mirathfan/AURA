'use strict';
// Exercise the production reservation and settlement functions against a private demo database.
// Replace only Cloud Run metadata identity, which an emulator cannot possess.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const project = 'demo-aura-package';
assert.equal(process.env.GCLOUD_PROJECT, project);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18077');
const req = createRequire(require('node:path').resolve('functions/package.json'));
const admin = req('firebase-admin/app');
const app = admin.initializeApp({projectId:project});
const db = req('firebase-admin/firestore').getFirestore(app);
const identity = req('./lib/functions/src/shared/personalStaging');
identity.verifyStagingPrincipal = async () => {};
const { reserveStagingRequest, CAP, QA_CAP } = req('./lib/functions/src/shared/stagingBudget');
const { AI_CONSENT_VERSION } = req('./lib/shared/aiConsent');
async function run() {
  const ledger = db.doc('releaseControl/openAi10c4'), control = db.doc('releaseControl/ai');
  const uid = 'transaction-qa', member = db.doc('stagingMembers/'+uid);
  await ledger.create({project:identity.STAGING_PROJECT,capMicros:CAP,committedMicros:0,qaCommittedMicros:0,requests:0,enabled:true});
  await Promise.all([control.set({enabled:true}), member.set({kind:'qa',enabled:true}), db.doc('users/'+uid+'/privacy/aiConsent').set({status:'accepted',policyVersion:AI_CONSENT_VERSION,updatedAt:new Date(),revision:1})]);
  const price={model:identity.LUNA,input:1,output:1,maxInput:120000,maxOutput:5000,amount:125000};
  const reserve=()=>reserveStagingRequest(uid,price,1);
  const result=await Promise.allSettled([reserve(),reserve(),reserve(),reserve()]);
  const success=result.filter(x=>x.status==='fulfilled');
  assert.equal(success.length,2); assert.equal(result.filter(x=>x.status==='rejected' && x.reason.code==='resource-exhausted').length,2);
  assert.equal((await ledger.get()).get('committedMicros'),QA_CAP);
  const settle=success[0].value, event={model:identity.LUNA,usage:{input_tokens:12,output_tokens:3}};
  await settle({model:'wrong',usage:event.usage}); assert.equal((await ledger.get()).get('committedMicros'),QA_CAP);
  await Promise.all([settle(event),settle(event)]);assert.equal((await ledger.get()).get('committedMicros'),125015);
  await member.update({kind:'personal'});await ledger.update({committedMicros:CAP-125000});
  await reserve();await assert.rejects(reserve,e=>e.code==='resource-exhausted');
  const calls=(await ledger.get()).get('requests');
  await control.update({enabled:false});await assert.rejects(reserve,e=>e.code==='resource-exhausted');
  await control.update({enabled:true});await member.update({enabled:false});await assert.rejects(reserve,e=>e.code==='permission-denied');
  await member.update({enabled:true});await assert.rejects(()=>reserveStagingRequest(uid,price,2),e=>e.code==='permission-denied');
  await db.doc('accountDeletionJobs/'+uid).set({state:'completed',stage:'auth',apple:'not_linked'});await assert.rejects(reserve,e=>e.code==='failed-precondition');
  assert.equal((await ledger.get()).get('requests'),calls);
  console.log('PASS concurrent QA cap, global cap, duplicate settlement, unknown usage, switch, allowlist, consent version and deletion fence.');
}
run().finally(()=>admin.deleteApp(app)).catch(e=>{console.error(e);process.exitCode=1;});
