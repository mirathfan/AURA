// Only synthetic data in explicitly configured local demo Firestore emulators.
// Build Functions first. FIRESTORE_EMULATOR_HOST=127.0.0.1:8089
// GCLOUD_PROJECT=demo-aura-beta node scripts/test-wardrobe-save-security.cjs
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
assert.match(host || '', /^127\.0\.0\.1:\d+$/, 'A local Firestore emulator is required');
assert.match(projectId || '', /^demo-[a-z0-9-]+$/, 'A demo project is required');
const functionsRequire = createRequire(path.resolve(__dirname, '../functions/package.json'));
const { initializeApp, deleteApp } = functionsRequire('firebase-admin/app');
const { getFirestore, Timestamp } = functionsRequire('firebase-admin/firestore');
const { mediaProjection } = require('../functions/lib/shared/mediaSafety');
const app = initializeApp({ projectId });
const db = getFirestore(app);
const owner = `wardrobe-rules-${Date.now()}`;
const user = db.doc(`users/${owner}`);
const ref = user.collection('items').doc('authorized-fixture');
const now = Date.now();
const image = `gs://${projectId}.appspot.com/users/${owner}/items/authorized-fixture/photo.png`;
const staged = {
  photoUrl: image, photoUri: null, originalImageUrl: image, cleanedImageUrl: image,
  refinedImageUrl: null, imageQuality: null, productPolish: null,
  photoPipelineTraceId: 'synthetic-trace', images: [image],
  createdAt: now, updatedAt: now, status: 'AVAILABLE', category: 'top',
  wearCountSinceWash: 0, lastWornDate: null, lastWashedDate: null, lastWashedAt: null,
  isDraft: true, draftState: 'draft', itemLifecycleStatus: 'draft', ingestionStatus: 'done',
  name: null, brand: null, subCategory: 'tee', colors: [], primaryColor: null,
  colorLabel: null, aiColors: [], pattern: null, material: null, fit: null,
  occasionTags: [], seasonTags: [],
  photos: { originalUrl: image, primaryUrl: image, cleanedUrl: image, cleanedSource: 'vision', urls: [image], images: [image] },
  ingestion: { status: 'done' }, ingestionSource: { type: 'photo' },
};
const final = {
  ...staged, name: 'Authorized fixture loafers', category: 'footwear', subCategory: 'formal_shoe',
  brand: 'Unbranded', isUnbranded: true, brandSource: 'user', brandUpdatedAt: now,
  colors: ['brown'], primaryColor: 'brown', displayColor: 'Brown', displayColors: ['Brown'],
  material: 'leather', pattern: 'solid', size: null, notes: null,
  priceAmount: null, priceCurrency: 'USD', sourceUrl: null, purchaseDate: null,
  wearSlot: 'feet', isDraft: false, draftState: 'ready', itemLifecycleStatus: 'ready',
  userEditedKeys: ['name', 'brand', 'category', 'colors'],
  photos: { ...staged.photos, refinedUrl: null, imageQuality: null, productPolish: null,
    imageSource: 'user', cutoutSourceKind: 'native', traceId: 'synthetic-trace' },
};
function token(uid) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const seconds = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ aud: projectId,
    iss: `https://securetoken.google.com/${projectId}`, sub: uid, user_id: uid,
    iat: seconds, exp: seconds + 3600, auth_time: seconds,
    firebase: { sign_in_provider: 'password', identities: {} } })}.`;
}
function encode(value) {
  if (value === null) return { nullValue: null };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === 'object') return { mapValue: { fields: fields(value) } };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  return { doubleValue: value };
}
function fields(value) { return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, encode(v)])); }
const checks = [];
async function profileChecks() {
  const foreign = db.doc(`users/${owner}-other`);
  const base = `http://${host}/v1/projects/${projectId}/databases/(default)/documents`;
  const initial = { profilePreferences: { wardrobeInsightDismissals: [], shoppingMaxPrice: 100 } };
  const entry = { id: 'gap-footwear-functional', evidenceKey: 'abc123', kind: 'dismissed', at: now };
  const result = (name, actual, expected) => {
    checks.push({ name, actual, expected, pass: actual === expected });
    assert.equal(actual, expected, name);
  };
  const read = async (target, authenticated = true) => (await fetch(`${base}/${target.path}`, {
    headers: authenticated ? { Authorization: `Bearer ${token(owner)}` } : {},
  })).status;
  const patch = async (target, prefs) => {
    await target.collection('mediaPermits').doc('latest').set({ target: '',
      projection: { profilePreferences: prefs }, until: Timestamp.fromMillis(Date.now() + 60000) });
    return (await fetch(`${base}/${target.path}?updateMask.fieldPaths=profilePreferences`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(owner)}` },
      body: JSON.stringify({ fields: fields({ profilePreferences: prefs }) }),
    })).status;
  };
  await user.set(initial); await foreign.set(initial);
  try {
    result('unauthenticated profile read', await read(user, false), 403);
    result('owner profile read', await read(user), 200);
    result('cross-user profile read', await read(foreign), 403);
    result('owner persists bounded dismissal', await patch(user, { wardrobeInsightDismissals: [entry], shoppingMaxPrice: 0 }), 200);
    result('cross-user dismissal rejected', await patch(foreign, { wardrobeInsightDismissals: [entry] }), 403);
    result('non-list dismissal rejected', await patch(user, { wardrobeInsightDismissals: 'forged' }), 403);
    result('more than 50 dismissals rejected', await patch(user, { wardrobeInsightDismissals: Array(51).fill(entry) }), 403);
    result('negative shopping budget rejected', await patch(user, { shoppingMaxPrice: -1 }), 403);
    result('profile privilege escalation rejected', await patch(user, { admin: true }), 403);
    result('zero shopping budget retained', (await user.get()).get('profilePreferences.shoppingMaxPrice'), 0);
    const { normalizeWardrobeDismissals } = require('../functions/lib/shared/wardrobeEvidence');
    result('malformed list entries ignored by domain parser', normalizeWardrobeDismissals([{ ...entry, evidenceKey: '../../bad' }, null, 'invalid']).length, 0);
    await db.recursiveDelete(user);
    result('account tree cleanup removes dismissal', (await user.get()).exists, false);
  } finally { await db.recursiveDelete(foreign); }
}
async function check(name, initial, desired, expected, options = {}) {
  await ref.set(initial);
  const permit = ref.collection('mediaPermits').doc('latest');
  if (options.noPermit) await permit.delete();
  else await permit.set({ target: `items/${ref.id}`, projection: mediaProjection(desired), until: Timestamp.fromMillis(Date.now() + (options.expired ? -1000 : 60000)) });
  const response = await fetch(`http://${host}/v1/projects/${projectId}/databases/(default)/documents/${ref.path}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(options.foreign ? 'another-owner' : owner)}` },
    body: JSON.stringify({ fields: fields(desired) }),
  });
  checks.push({ name, expected, actual: response.status, pass: response.status === expected });
  assert.equal(response.status, expected, `${name} (response body deliberately omitted)`);
}
(async () => {
  const empty = { category: 'top', status: 'AVAILABLE', wearCountSinceWash: 0 };
  await check('36-field staged photo commit', empty, staged, 200);
  await check('valid staged upload repeat', empty, staged, 200);
  for (const [name, patch] of [
    ['invalid staged category', { category: 'illegal' }], ['invalid staged colors', { colors: 'brown' }],
    ['invalid staged photo map', { photos: { primaryUrl: 123 } }], ['invalid staged brand', { brand: 123 }],
    ['negative staged wear count', { wearCountSinceWash: -1 }], ['foreign staged uid', { uid: 'another-owner' }],
  ]) await check(name, empty, { ...staged, ...patch }, 403);
  await check('staged image without permit', empty, staged, 403, { noPermit: true });
  await check('large final ownership and metadata save', staged, final, 200);
  for (const [name, patch] of [
    ['invalid category', { category: 'illegal' }], ['invalid color list', { colors: 'brown' }],
    ['invalid photo map', { photos: { primaryUrl: 123 } }], ['invalid brand', { brand: 123 }],
    ['negative wear count', { wearCountSinceWash: -1 }], ['invalid status', { status: 'illegal' }],
    ['invalid wear date', { lastWornDate: 'not-a-date' }], ['foreign uid field', { uid: 'another-owner' }],
    ['invalid product identity', { productIdentity: { provider: 'channel3', providerProductId: 123 } }],
  ]) await check(name, staged, { ...final, ...patch }, 403);
  await check('missing media permit', staged, final, 403, { noPermit: true });
  await check('expired media permit', staged, final, 403, { expired: true });
  await check('cross-user final save', staged, final, 403, { foreign: true });
  await profileChecks();
  console.log(JSON.stringify({ stagedFields: Object.keys(staged).length, finalFields: Object.keys(final).length, checks }, null, 2));
})().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(async () => {
  await db.recursiveDelete(user);
  await db.terminate();
  await deleteApp(app);
});
