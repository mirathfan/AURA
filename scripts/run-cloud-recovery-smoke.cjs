// Explicitly opt-in, synthetic-only recovery check. Does not deploy services.
// Requires an existing Firebase CLI session; never accepts production targets.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const project = 'aura-rehearsal-20261011';
assert.equal(process.argv[2], project, 'Explicit isolated project required');
assert.equal(process.argv[3], '--run-synthetic', 'Explicit execution flag required');
for (const key of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST', 'GOOGLE_APPLICATION_CREDENTIALS']) {
  assert.ok(!process.env[key], `Unexpected credential/emulator override: ${key}`);
}
const cli = process.env.AURA_FIREBASE_CLI_LIB;
assert.ok(cli && path.isAbsolute(cli), 'Provide installed Firebase CLI lib directory');
const account = require(path.join(cli, 'auth')).getProjectDefaultAccount(path.resolve(__dirname, '..'));
assert.ok(account?.tokens?.refresh_token, 'Existing authorized Firebase session required');
const api = require(path.join(cli, 'api'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-recovery-'));
fs.chmodSync(dir, 0o700);
const credentials = path.join(dir, 'adc.json');
fs.writeFileSync(credentials, JSON.stringify({ type: 'authorized_user', client_id: api.clientId(), client_secret: api.clientSecret(), refresh_token: account.tokens.refresh_token }), { mode: 0o600 });
process.env.GOOGLE_APPLICATION_CREDENTIALS = credentials;
process.env.GOOGLE_CLOUD_PROJECT = project;
const req = require('node:module').createRequire(path.resolve(__dirname, '../functions/package.json'));
const { initializeApp, applicationDefault, deleteApp } = req('firebase-admin/app');
const { getFirestore, Timestamp } = req('firebase-admin/firestore');
const { getAuth } = req('firebase-admin/auth');
const { getStorage } = req('firebase-admin/storage');
const app = initializeApp({ projectId: project, storageBucket: `${project}.firebasestorage.app`, credential: applicationDefault() });
const db = getFirestore();
const bucket = getStorage().bucket();
const code = '../functions/lib/functions/src/';
const { beginAccountDeletion, processAccountDeletion, cleanupOperations } = require(code + 'shared/accountDeletionJob');
const { deletionRef, setUserDocument } = require(code + 'shared/accountLifecycle');
const { deleteDocumentTree } = require(code + 'shared/deleteDocumentTree');
const owner = `aura-recovery-${randomUUID()}`;
const other = `aura-recovery-${randomUUID()}`;
const users = [];
let passed = 0;
async function check(name, action) { await action(); passed++; console.log(`PASS ${name}`); }
async function due() { await deletionRef(owner).update({ dueAt: Timestamp.fromMillis(0) }); }
async function run() {
  for (const uid of [owner, other]) { await getAuth().createUser({ uid }); users.push(uid); }
  for (const uid of users) {
    await db.doc(`users/${uid}/items/test`).set({ name: 'Synthetic shirt' });
    await bucket.file(`users/${uid}/test.jpg`).save(Buffer.from('synthetic'), { contentType: 'image/jpeg' });
  }
  await db.doc(`users/${owner}/missing/parent/children/orphan`).set({ synthetic: true });
  await check('concurrent deletion acceptance creates one durable fence', async () => {
    const states = await Promise.all([beginAccountDeletion(owner, false), beginAccountDeletion(owner, false)]);
    assert.deepEqual(states[0], states[1]);
    assert.equal(states[0].apple, 'not_linked');
    assert.equal((await deletionRef(owner).get()).get('attempts'), 0);
  });
  await check('late privileged writes respect the fence', async () => {
    await assert.rejects(setUserDocument(db.doc(`users/${owner}/items/late`), { synthetic: true }), e => e.details?.code === 'ACCOUNT_DELETING');
  });
  await check('partial storage failure persists a retry and retains Auth', async () => {
    await processAccountDeletion(owner, { ...cleanupOperations, storage: async () => { throw Error('synthetic interruption'); } });
    const job = (await deletionRef(owner).get()).data();
    assert.equal(job.state, 'retry'); assert.equal(job.stage, 'storage');
    assert.equal((await getAuth().getUser(owner)).uid, owner);
    assert.equal((await db.doc(`users/${owner}/missing/parent/children/orphan`).get()).exists, false);
  });
  await check('live lease prevents duplicate cleanup', async () => {
    await deletionRef(owner).update({ state: 'deleting', lease: 'synthetic-crash', dueAt: Timestamp.fromMillis(Date.now() + 600000) });
    let called = false;
    await processAccountDeletion(owner, { ...cleanupOperations, storage: async () => { called = true; } });
    assert.equal(called, false);
  });
  await check('expired lease recovers with concurrent workers and preserves settle window', async () => {
    await due(); await Promise.all([processAccountDeletion(owner), processAccountDeletion(owner)]);
    assert.equal((await deletionRef(owner).get()).get('stage'), 'settle');
    assert.equal((await getAuth().getUser(owner)).uid, owner);
    assert.equal((await bucket.getFiles({ prefix: `users/${owner}/` }))[0].length, 0);
  });
  await check('final sweep removes late objects before deleting Auth', async () => {
    await bucket.file(`users/${owner}/late.jpg`).save(Buffer.from('synthetic late upload'));
    // Advance only this synthetic job instead of waiting ten minutes.
    await deletionRef(owner).update({ dueAt: Timestamp.fromMillis(0), createdAt: Timestamp.fromMillis(0) });
    await processAccountDeletion(owner);
    assert.equal((await deletionRef(owner).get()).get('state'), 'completed');
    assert.equal((await bucket.getFiles({ prefix: `users/${owner}/` }))[0].length, 0);
    await assert.rejects(getAuth().getUser(owner), e => e.code === 'auth/user-not-found');
  });
  await check('completed cleanup is idempotent and keeps a minimal tombstone', async () => {
    await processAccountDeletion(owner);
    assert.deepEqual(Object.keys((await deletionRef(owner).get()).data()).sort(), ['apple', 'completedAt', 'stage', 'state']);
  });
  await check('other account data, objects and Auth are preserved', async () => {
    assert.equal((await db.doc(`users/${other}/items/test`).get()).exists, true);
    assert.equal((await bucket.file(`users/${other}/test.jpg`).exists())[0], true);
    assert.equal((await getAuth().getUser(other)).uid, other);
  });
}
run().catch(error => { console.error(`FAIL recovery check (${error.code || error.name}); no credential or payload details logged`); process.exitCode = 1; }).finally(async () => {
  try {
    for (const uid of users) {
      assert.ok(uid.startsWith('aura-recovery-'));
      await deleteDocumentTree(db.doc(`users/${uid}`));
      await bucket.deleteFiles({ prefix: `users/${uid}/`, force: true });
      await getAuth().deleteUser(uid).catch(e => { if (e.code !== 'auth/user-not-found') throw e; });
      await deletionRef(uid).delete();
    }
    console.log(`${passed}/8 checks passed; synthetic cleanup completed. Worker logic only; no deployed event/scheduler evidence.`);
  } catch { console.error('Synthetic cleanup incomplete; inspect the isolated project before reuse.'); process.exitCode = 1; }
  finally {
    try { await db.terminate(); await deleteApp(app); }
    finally { fs.rmSync(dir, { recursive: true }); delete process.env.GOOGLE_APPLICATION_CREDENTIALS; }
  }
});
