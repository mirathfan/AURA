'use strict';
// Run with the generated staging rules in the Firestore and Storage emulators.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {stageRules} = require('./prepare.cjs');
const project = 'demo-aura-staging-storage';
const original = fs.readFileSync(path.join(__dirname, '../../storage.rules'), 'utf8');
const production = process.argv.includes('--production-rules');
const text = production ? original : stageRules(original, true);
if (process.argv.includes('--print-rules')) {
  process.stdout.write(text);
  process.exit(0);
}
assert.equal(process.env.GCLOUD_PROJECT, project);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18513');
assert.equal(process.env.FIREBASE_STORAGE_EMULATOR_HOST, '127.0.0.1:19513');
const admin = require('node:module').createRequire(path.resolve(__dirname,'../../functions/package.json'));
admin('firebase-admin/app').initializeApp({projectId:project});
const db = admin('firebase-admin/firestore').getFirestore();
const {initializeApp} = require('firebase/app');
const {getStorage, connectStorageEmulator, ref, uploadBytes} = require('firebase/storage');
const client = initializeApp({projectId:project, storageBucket:project+'.appspot.com'});
const storage = getStorage(client);
connectStorageEmulator(storage, '127.0.0.1', 19513, {mockUserToken:{sub:'tester'}});
const upload = (file, type='image/png') => uploadBytes(ref(storage, 'users/'+file), new Uint8Array([1,2,3]), {contentType:type});
const denied = promise => assert.rejects(promise, {code:'storage/unauthorized'});
async function run() {
  const membership = db.doc('stagingMembers/tester');
  const file = 'tester/items/shirt/uploads/attempt/primary.jpg';
  // The emulator does not enforce the two-document limit. Confirm both
  // creates use the two single-lookup helpers and the wildcard exits early.
  if (!production) {
    const helpers = ['canUploadItem','itemActive'].map(name =>
      text.split('function '+name+'(')[1]?.split('}')[0] ?? '');
    for (const body of helpers) {
      assert.equal(body.match(/firestore[.](get|exists)\(/g)?.length, 1);
      assert.doesNotMatch(body, /isOwner\(|isSignedIn\(/);
    }
    assert.equal(text.split('canUploadItem(uid) && itemActive(uid,').length, 3);
    assert.ok(text.includes("folder != 'items' && isOwner(uid)"));
    await denied(upload(file));
    await membership.set({enabled:true, itemUploadsEnabled:true});
  }
  await upload(file, 'image/jpeg');
  await upload(file.replace('.jpg','.cleaned.png'));
  await upload('tester/items/flat.jpg');
  await denied(upload(file));
  await denied(upload('other/items/shirt/uploads/attempt/primary.jpg'));
  await denied(upload(file+'.txt','text/plain'));
  await db.doc('users/tester/itemDeletionJobs/shirt').create({state:'deleting'});
  await denied(upload(file+'.new.png'));
  await denied(upload('tester/items/shirt.jpg'));
  if (!production) {
    await membership.update({enabled:false});
    await denied(upload('tester/items/new.jpg'));
    await membership.update({enabled:true, itemUploadsEnabled:false});
    await denied(upload('tester/items/new.jpg'));
    await membership.set({enabled:true});
    await denied(upload('tester/items/new.jpg'));
  }
  await db.doc('accountDeletionJobs/tester').create({state:'deleting'});
  await denied(upload('tester/items/after-deletion.jpg'));
  await denied(upload('tester/auraAttachments/photo.jpg'));
  console.log('PASS owner photo uploads, immutable objects, MIME, membership and deletion checks');
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1);});
