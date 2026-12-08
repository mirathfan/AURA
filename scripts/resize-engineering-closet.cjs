#!/usr/bin/env node
// Resize only the disposable Phase 9 thousand-item account for native list tests.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
assert.equal(process.env.GCLOUD_PROJECT, 'demo-aura-local');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18899');
const count = Number(process.argv[2]);
assert([0, 10, 50, 100, 250, 500, 1000].includes(count));
const req = require('node:module').createRequire(path.resolve(__dirname, '../functions/package.json'));
const {initializeApp, deleteApp} = req('firebase-admin/app');
const {getFirestore, Timestamp} = req('firebase-admin/firestore');
const app = initializeApp({projectId: 'demo-aura-local'}), db = getFirestore();
const root = process.env.AURA_AUDIT_ROOT || '/tmp/aura-engineering-audit-2026-12-06';
const template = path.join(root, 'native-scale-template.local.json');
const items = db.collection('users/engineering-audit-n1000/items');
(async () => {
  const current = await items.get();
  if (!fs.existsSync(template)) {
    assert.equal(current.size, 1000, 'Initial template requires all 1000 synthetic garments');
    fs.writeFileSync(template, JSON.stringify(current.docs.map(d => ({id:d.id, data:d.data()}))), {mode:0o600});
  }
  const all = JSON.parse(fs.readFileSync(template, 'utf8'));
  const target = new Map(all.slice(0, count).map(x => [x.id, x.data]));
  const startedAt = Date.now();
  let batch = db.batch(), pending = 0;
  for (const doc of current.docs) if (!target.has(doc.id)) {
    batch.delete(doc.ref);
    if (++pending === 400) {await batch.commit(); batch=db.batch(); pending=0;}
  }
  const present = new Set(current.docs.map(d => d.id));
  for (const [id, data] of target) if (!present.has(id)) {
    for (const key of ['createdAt', 'updatedAt']) if (data[key]?._seconds != null) data[key]=new Timestamp(data[key]._seconds, data[key]._nanoseconds);
    batch.set(items.doc(id), data);
    if (++pending === 400) {await batch.commit(); batch=db.batch(); pending=0;}
  }
  if (pending) await batch.commit();
  assert.equal((await items.count().get()).data().count, count);
  const row={count, startedAt, committedAt:Date.now(), mode:'local synthetic resize; observe the actual native UI separately'};
  fs.writeFileSync(path.join(root, 'native-scale-current.json'), JSON.stringify(row));
  console.log(JSON.stringify(row));
})().catch(e=>{console.error(e.message); process.exitCode=1;}).finally(async()=>{await db.terminate(); await deleteApp(app);});
