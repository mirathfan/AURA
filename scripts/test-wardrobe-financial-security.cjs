// Actual local Auth/callable/Firestore tests. Refuses production targets.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const host = process.env.FIRESTORE_EMULATOR_HOST, project = process.env.GCLOUD_PROJECT, functionsHost = process.env.FINANCIAL_FUNCTIONS_HOST;
assert.match(host || '', /^127\.0\.0\.1:\d+$/); assert.match(project || '', /^demo-[a-z0-9-]+$/); assert.match(functionsHost || '', /^127\.0\.0\.1:\d+$/);
const req = createRequire(path.resolve(__dirname, '../functions/package.json'));
const { initializeApp, deleteApp } = req('firebase-admin/app');
const { getFirestore } = req('firebase-admin/firestore');
const app = initializeApp({ projectId: project }), db = getFirestore();
const { mutateWardrobeFinancial, migrateFinancialPage } = require('../functions/lib/functions/src/wardrobeFinancial');
const { commitWardrobeWear, undoWardrobeWear } = require('../functions/lib/functions/src/shared/wardrobeWear');
const { deleteDocumentTree } = require('../functions/lib/functions/src/shared/deleteDocumentTree');
const run = 'financial-' + randomUUID(), owner = run + '-a', other = run + '-b', checks = [];
const now = Date.parse('2026-12-05T18:00:00Z');
const u = uid => db.doc('users/' + uid);
const record = async id => (await u(owner).collection('purchases').doc(id).get()).data();
const count = async id => (await u(owner).collection('wearSummaries').doc(id).get()).get('count') || 0;
const item = id => ({ id, userId: owner, name: 'Synthetic jacket', category: 'outerwear', isDraft: false, draftState: 'ready', status: 'AVAILABLE', wearCountSinceWash: 0, createdAt: now - 100 * 86400000 });
const paid = amountMinor => ({ currency: 'USD', amountMinor, confirmation: 'confirmed', acquisition: 'purchased', purchaseDate: '2026-10-01' });
function token(uid) { const enc = v => Buffer.from(JSON.stringify(v)).toString('base64url'), at = Math.floor(Date.now() / 1000); return `${enc({ alg: 'none', typ: 'JWT' })}.${enc({ aud: project, iss: `https://securetoken.google.com/${project}`, sub: uid, user_id: uid, iat: at, exp: at + 3600, auth_time: at, firebase: { sign_in_provider: 'password', identities: {} } })}.`; }
async function callable(uid, data) { return fetch(`http://${functionsHost}/${project}/us-central1/wardrobeFinancialAction`, { method: 'POST', headers: { 'content-type': 'application/json', ...(uid ? { authorization: 'Bearer ' + token(uid) } : {}) }, body: JSON.stringify({ data }) }); }
async function rest(method, target, uid, fields) { return fetch(`http://${host}/v1/projects/${project}/databases/(default)/documents/${target}`, { method, headers: { 'content-type': 'application/json', ...(uid ? { authorization: 'Bearer ' + token(uid) } : {}) }, ...(fields ? { body: JSON.stringify({ fields }) } : {}) }); }
async function check(name, fn) { await fn(); checks.push({ name, pass: true }); }
(async () => {
  await u(owner).set({}); await u(other).set({});
  for (const id of ['jacket', 'shirt', 'legacy', 'unknown', 'returned']) await u(owner).collection('items').doc(id).set(item(id));
  await u(other).collection('items').doc('foreign').set({ ...item('foreign'), userId: other });
  await check('unauthenticated purchase mutation rejected', async () => assert.equal((await callable(null, { op: 'purchase', itemId: 'jacket', purchase: paid(12000) })).status, 401));
  await check('purchase callable derives owner from authentication', async () => { const response = await callable(owner, { op: 'purchase', itemId: 'jacket', ownerId: other, purchase: paid(12000) }); assert.equal(response.status, 200); assert.equal((await record('jacket')).ownerId, owner); });
  await check('owner reads purchase record', async () => assert.equal((await rest('GET', `users/${owner}/purchases/jacket`, owner)).status, 200));
  await check('foreign account cannot read private purchase', async () => assert.equal((await rest('GET', `users/${owner}/purchases/jacket`, other)).status, 403));
  await check('anonymous purchase read rejected', async () => assert.equal((await rest('GET', `users/${owner}/purchases/jacket`)).status, 403));
  for (const collection of ['purchases', 'wearEvents', 'wearSummaries', 'financialState']) await check(`client cannot forge ${collection}`, async () => assert.equal((await rest('PATCH', `users/${owner}/${collection}/forged`, owner, { amountMinor: { integerValue: '1' }, count: { integerValue: '999' } })).status, 403));
  await check('purchase mutation cannot select foreign garment', async () => await assert.rejects(mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'foreign', purchase: paid(1) }, now), e => e.code === 'not-found'));
  await check('negative purchase input rejected', async () => await assert.rejects(mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: paid(-1) }, now)));
  await check('invalid currency rejected', async () => await assert.rejects(mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: { ...paid(1), currency: 'XYZ' } }, now)));
  await check('currency change cannot reinterpret missing amounts', async () => await assert.rejects(mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: { currency: 'INR' } }, now)));
  await check('duplicate confirmation has one canonical purchase', async () => { await Promise.all([mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: paid(12000) }, now), mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: paid(12000) }, now)]); assert.equal((await u(owner).collection('purchases').get()).size, 1); assert.equal((await record('jacket')).amountMinor, 12000); });
  await check('optimistic revision prevents overwriting a newer correction', async () => { const p = await record('jacket'); await mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', expectedRevision: p.revision, purchase: paid(10000) }, now); await assert.rejects(mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', expectedRevision: p.revision, purchase: paid(9000) }, now), e => e.code === 'aborted'); });
  await mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: paid(12000) }, now);
  const wearInput = { itemIds: ['jacket', 'shirt', 'jacket'], dateKey: '2026-12-04', timezone: 'America/Chicago', source: 'fixture' };
  let wear;
  await check('concurrent wear retries commit each owned garment once', async () => { const results = await Promise.all([commitWardrobeWear(owner, wearInput, now), commitWardrobeWear(owner, wearInput, now), commitWardrobeWear(owner, wearInput, now)]); assert.equal(results.filter(r => !r.alreadyLogged).length, 1); wear = results[0]; assert.equal(await count('jacket'), 1); assert.equal(await count('shirt'), 1); });
  await check('a different screen cannot count the same garment and day twice', async () => { const result = await commitWardrobeWear(owner, { ...wearInput, itemIds: ['jacket'], source: 'item_detail' }, now); assert.equal(result.alreadyLogged, true); assert.equal(await count('jacket'), 1); });
  await check('client cannot forge a last-worn fallback timestamp', async () => assert.equal((await rest('PATCH', `users/${owner}/items/jacket?updateMask.fieldPaths=lastWornAt`, owner, { lastWornAt: { integerValue: String(now) } })).status, 403));
  await check('retry after completion or relaunch has same event identity', async () => { const result = await commitWardrobeWear(owner, wearInput, now + 1000); assert.equal(result.id, wear.id); assert.equal(await count('jacket'), 1); });
  await check('legitimate additional wear is preserved', async () => { await commitWardrobeWear(owner, { ...wearInput, actionId: 'separate-occasion' }, now); assert.equal(await count('jacket'), 2); });
  await check('undo is idempotent under concurrent retries', async () => { const result = await Promise.all([undoWardrobeWear(owner, wear.id, now), undoWardrobeWear(owner, wear.id, now)]); assert.equal(result.filter(r => !r.alreadyUndone).length, 1); assert.equal(await count('jacket'), 1); assert.equal(await count('shirt'), 1); });
  await check('late retry cannot resurrect a reversed wear', async () => { assert.equal((await commitWardrobeWear(owner, wearInput, now)).active, false); assert.equal(await count('jacket'), 1); });
  await check('wear cannot include another user garment', async () => await assert.rejects(commitWardrobeWear(owner, { ...wearInput, itemIds: ['foreign'] }, now), e => e.code === 'failed-precondition'));
  await check('future plan cannot become recorded wear', async () => await assert.rejects(commitWardrobeWear(owner, { ...wearInput, dateKey: '2027-01-01' }, now)));
  await check('an action ID cannot be replayed with different garments', async () => await assert.rejects(commitWardrobeWear(owner, { ...wearInput, actionId: 'separate-occasion', itemIds: ['jacket'] }, now), e => e.code === 'already-exists'));
  await check('refund above actual amount rejected', async () => await assert.rejects(mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: { refundedMinor: 12001 } }, now)));
  await check('partial refund preserves 100 dollar net acquisition cost', async () => { await mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: { refundedMinor: 2000, refundDate: '2026-12-01' } }, now); const p = await record('jacket'); assert.equal(p.amountMinor - p.refundedMinor, 10000); });
  await check('full refund remains zero net, not unknown', async () => { await mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'jacket', purchase: { refundedMinor: 12000, returned: true } }, now); assert.equal((await record('jacket')).amountMinor - (await record('jacket')).refundedMinor, 0); });
  await check('returned garment cannot log a new wear', async () => await assert.rejects(commitWardrobeWear(owner, { ...wearInput, actionId: 'returned-garment-wear' }, now), e => e.code === 'failed-precondition'));
  await check('unknown purchase cost stays null', async () => { await mutateWardrobeFinancial(owner, { op: 'purchase', itemId: 'unknown', purchase: { currency: 'USD', amountMinor: null, confirmation: 'unknown' } }, now); assert.equal((await record('unknown')).amountMinor, null); });
  await check('legacy calendar and agent event merge without duplicate wear', async () => {
    await u(owner).collection('outfits').doc('2026-09-01').set({ dateKey: '2026-09-01', itemIds: ['legacy'], wornOutfit: { itemsByCategory: { top: 'legacy' }, wornAt: Date.parse('2026-09-01T12:00Z') } });
    await u(owner).collection('wearEvents').doc('old-agent-event').set({ itemIds: ['legacy'], dateKey: '2026-09-01', wornAt: Date.parse('2026-09-01T12:00Z') });
    for (let page = 0; page < 30; page++) { if ((await migrateFinancialPage(owner, now)).complete) break; }
    assert.equal(await count('legacy'), 1);
    assert.equal((await u(owner).collection('financialState').doc('migration').get()).get('complete'), true);
    await migrateFinancialPage(owner, now); assert.equal(await count('legacy'), 1);
  });
  await check('removed wardrobe item preserves purchase history', async () => { await u(owner).collection('items').doc('jacket').delete(); assert.equal((await record('jacket')).amountMinor, 12000); });
  await check('permanent purchase removal is repeatable and suppressed from migration', async () => { await mutateWardrobeFinancial(owner, { op: 'deletePurchase', itemId: 'jacket' }, now); await mutateWardrobeFinancial(owner, { op: 'deletePurchase', itemId: 'jacket' }, now); assert.equal(await record('jacket'), undefined); assert.equal((await u(owner).collection('purchaseDeletions').doc('jacket').get()).exists, true); });
  await check('money visibility preference is private', async () => { await mutateWardrobeFinancial(owner, { op: 'settings', hideMoney: true }, now); assert.equal((await rest('GET', `users/${owner}/financialState/settings`, other)).status, 403); });
  await check('foreign account cannot read wear events', async () => assert.equal((await rest('GET', `users/${owner}/wearEvents/${wear.id}`, other)).status, 403));
  await check('foreign account cannot undo wear event', async () => await assert.rejects(undoWardrobeWear(other, wear.id, now), e => e.code === 'not-found'));
  await check('account deletion fence blocks purchase and wear writes', async () => { await db.doc(`accountDeletionJobs/${owner}`).set({ state: 'deleting' }); await assert.rejects(mutateWardrobeFinancial(owner, { op: 'settings', hideMoney: false }, now), e => e.code === 'failed-precondition'); await assert.rejects(commitWardrobeWear(owner, { ...wearInput, itemIds: ['shirt'], actionId: 'account-deletion-race' }, now), e => e.code === 'failed-precondition'); });
  await check('recursive account deletion removes purchase and wear data', async () => { await deleteDocumentTree(u(owner)); assert.equal((await u(owner).collection('wearEvents').get()).size, 0); assert.equal((await u(owner).collection('wearSummaries').get()).size, 0); assert.equal((await u(owner).collection('purchases').get()).size, 0); });
  console.log(JSON.stringify({ passed: checks.length, checks, providerRequests: 0, modelRequests: 0 }, null, 2));
})().catch(error => { console.error(JSON.stringify({ failure: error.message, passed: checks.length })); process.exitCode = 1; }).finally(async () => {
  for (const uid of [owner, other]) { await deleteDocumentTree(u(uid)); await db.doc(`accountDeletionJobs/${uid}`).delete(); }
  await deleteApp(app);
});
