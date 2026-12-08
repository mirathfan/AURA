// Run only under fresh, unimported demo emulators. No application changes or live credentials.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { once } = require('node:events');
const project = 'demo-aura-beta';
const dir = process.argv[2];
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
assert.ok(dir && path.isAbsolute(dir), 'Supply the absolute path to a built rehearsal package');
assert.equal(process.env.GCLOUD_PROJECT, project);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8089');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9098');
assert.ok(!process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.OPENAI_API_KEY);
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'rehearsal-manifest.json')));
assert.equal(manifest.status, 'PREPARED_NOT_AUTHORIZED');
assert.equal(manifest.providerCallsAuthorized, false);
assert.equal(manifest.proposedProject, 'aura-rehearsal-10c2');
for (const [file, digest] of Object.entries(manifest.files)) {
  assert.equal(sha(fs.readFileSync(path.join(dir, file))), digest, file);
  assert.equal(sha(fs.readFileSync(path.resolve(__dirname, '../..', file))), digest, file);
}
const built = path.join(dir, 'functions/lib');
const local = path.resolve(__dirname, '../../functions/lib');
const scripts = (folder) =>
  fs
    .readdirSync(folder, { recursive: true })
    .filter((x) => x.endsWith('.js'))
    .sort();
const compiled = scripts(built);
assert.ok(compiled.length);
assert.deepEqual(compiled, scripts(local), 'rebuild both packages from this checkout');
for (const file of compiled) {
  assert.equal(
    sha(fs.readFileSync(path.join(built, file))),
    sha(fs.readFileSync(path.join(local, file))),
    file,
  );
}
Object.assign(process.env, {
  FUNCTIONS_EMULATOR: 'true',
  AURA_INTERNAL_STYLIST: 'luna-low',
  OPENAI_API_KEY: 'offline-placeholder',
  FIREBASE_CONFIG: JSON.stringify({ projectId: project, storageBucket: project + '.appspot.com' }),
});
const req = createRequire(path.join(dir, 'functions/package.json'));
const plan = require('../../docs/qa/application-intelligence-10b5-2026-12-07/evidence/future-plan.json');
const profiles = require('../../docs/qa/live-intelligence-10b-2026-12-07/evidence/frozen-plan.json').profiles;
const recordings = require('../internal-10c1/proposals.json');
const users = new Map();
let attempts = 0;
const network = global.fetch;
global.fetch = (url, options) => {
  const target = new URL(url.url ?? url);
  assert.equal(target.origin, 'http://127.0.0.1:' + target.port, 'loopback HTTP only');
  return network(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(30000) });
};
const consent = req('./lib/functions/src/shared/aiConsent');
const { AI_CONSENT_VERSION } = req('./lib/shared/aiConsent');
const { redactUid, RATE_LIMITS } = req('./lib/functions/src/shared/rateLimit');
// Only substitute the SDK constructor in this process. The deployed code and the
// package stay byte-identical. There is no fallback to the SDK or a remote host.
req('./lib/functions/src/shared/consentedOpenAI').default = class RecordedClient {
  responses = {
    create: async (body) => {
      attempts++;
      const user = users.get(consent.currentAiConsentUid());
      assert.ok(user && user.expected, 'unplanned generation');
      user.expected = false;
      assert.equal(body.model, 'gpt-6-luna');
      assert.deepEqual(body.reasoning, { effort: 'low' });
      assert.equal(body.store, false);
      assert.equal(body.service_tier, 'default');
      assert.equal(body.max_output_tokens, 3072);
      assert.equal(body.text.format.name, 'aura_outfit_recommendations');
      const brief = JSON.parse(body.input[1].content[0].text);
      const ids = Object.values(brief.candidatesByRole)
        .flat()
        .map((i) => i.itemId);
      assert.ok(
        ids.length && ids.every((id) => user.available.has(id)),
        'non-owner or unavailable candidate',
      );
      assert.ok(
        user.ids.every((id) => ids.includes(id)),
        'recording no longer matches candidate set',
      );
      return { output_text: user.sample.text };
    },
  };
};
const api = req('./lib/index.js');
const db = req('firebase-admin/firestore').getFirestore();
const auth = req('firebase-admin/auth').getAuth();
const express = req('express');
const app = express();
app.use(express.json());
app.post('/runAuraStylingAgent', api.runAuraStylingAgent);
const server = app.listen(0, '127.0.0.1');
const control = db.doc('releaseControl/ai');
async function seed(id) {
  const sample = recordings.find((f) => f.id === id);
  assert.equal(sha(sample.text), sample.sha256);
  const spec = plan.rows[sample.group].spec;
  const profile = profiles.find((p) => p.id === spec.profile);
  assert.equal(profile.synthetic, true);
  const signup = await fetch(
    'http://127.0.0.1:9098/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true }),
    },
  );
  assert.equal(signup.status, 200);
  const { localId: uid, idToken } = await signup.json();
  assert.ok(uid && idToken);
  const ref = db.doc('users/' + uid);
  const user = {
    uid,
    ref,
    idToken,
    sample,
    spec,
    available: new Set(),
    ids: JSON.parse(sample.text).outfits[0].items.map((i) => i.itemId),
  };
  users.set(uid, user);
  const batch = db.batch();
  batch.set(ref, { profilePreferences: profile.preferences });
  for (const item of profile.items) {
    if (item.status === 'AVAILABLE' && item.laundryState !== 'in_laundry') user.available.add(item.id);
    batch.set(ref.collection('items').doc(item.id), {
      ...item,
      userId: uid,
      ownerId: uid,
      category: item.role,
      subCategory: item.subcategory,
      isDraft: false,
      itemLifecycleStatus: 'ready',
      draftState: 'ready',
      ingestionStatus: 'done',
    });
  }
  await batch.commit();
  user.initial = await inventory(user);
  return user;
}
async function inventory(user) {
  const snapshot = await user.ref.collection('items').get();
  return snapshot.docs.map((d) => [d.id, d.data()]);
}
async function denyClientWrite(user, ref, fields) {
  const endpoint = 'http://127.0.0.1:8089/v1/projects/' + project + '/databases/(default)/documents/';
  const response = await fetch(endpoint + ref.path, {
    method: 'PATCH',
    headers: { authorization: 'Bearer ' + user.idToken, 'content-type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  assert.equal(response.status, 403);
}
async function call(user, authenticated = true, mode = 'generate_outfit') {
  const { spec } = user;
  const res = await fetch('http://127.0.0.1:' + server.address().port + '/runAuraStylingAgent', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(authenticated ? { authorization: 'Bearer ' + user.idToken } : {}),
    },
    body: JSON.stringify({
      data: {
        query: spec.query,
        mode,
        count: 1,
        useStyleMemory: false,
        weatherContext: { tempF: spec.temp, condition: 'clear', forDate: '2026-12-07' },
        localDate: '2026-12-07',
      },
    }),
  });
  const { result, error } = await res.json();
  return { status: res.status, result, error };
}
const passed = [];
async function check(name, fn) {
  await fn();
  passed.push(name);
}
async function denied(user, status, code, authenticated = true) {
  const before = attempts;
  const out = await call(user, authenticated);
  assert.equal(out.status, status, code);
  assert.equal(out.error?.details?.code ?? out.error?.status, code);
  assert.equal(attempts, before);
  return out.error.details;
}
async function delivered(user, mode) {
  user.expected = true;
  const { status, result, error } = await call(user, true, mode);
  assert.equal(status, 200, error?.status);
  assert.equal(user.expected, false);
  assert.deepEqual(
    result.outfits[0].items.map((i) => i.itemId),
    user.ids,
  );
  assert.equal(result.outfits[0].occasion, user.spec.occasion);
  assert.ok(result.message && !result.diagnostics);
}
async function choose(user, status, expectedRevision) {
  await consent.updateAiConsent(user.uid, { status, policyVersion: AI_CONSENT_VERSION, expectedRevision });
}
async function main() {
  await once(server, 'listening');
  assert.equal((await db.listCollections()).length, 0, 'Use an empty emulator without import/export');
  assert.equal((await auth.listUsers(1)).users.length, 0, 'Use an empty Auth emulator');
  const c = await seed('office-luna-low'),
    e = await seed('museum-sol-medium');
  await check('missing authentication rejected', () => denied(c, 401, 'UNAUTHENTICATED', false));
  await check('missing consent', () => denied(c, 400, 'AI_CONSENT_REQUIRED'));
  await choose(c, 'accepted', 0);
  await choose(e, 'accepted', 0);
  await check('concurrent recorded results stay with their owners', () =>
    Promise.all([delivered(c), delivered(e)]),
  );
  await check('automatic mode delivers both recorded briefs', () =>
    Promise.all([delivered(c, 'auto'), delivered(e, 'auto')]),
  );
  await check('no fallback to live provider', () =>
    consent.runWithAiConsentScope(async () => {
      consent.setAiConsentUser(c.uid);
      await assert.rejects(
        consent.consentedProviderFetch('https://offline.invalid/'),
        (err) => err.details?.code === 'INTERNAL_OFFLINE',
      );
    }),
  );
  await check('client cannot toggle maintenance', async () => {
    await denyClientWrite(c, control, { enabled: { booleanValue: false } });
    assert.equal((await control.get()).exists, false);
  });
  await check('maintenance blocks both accounts before generation', async () => {
    await control.create({ enabled: false });
    try {
      await denied(c, 503, 'AI_MAINTENANCE');
      await denied(e, 503, 'AI_MAINTENANCE');
    } finally {
      await control.delete();
    }
  });
  await check('service recovers with original consent', () => delivered(c));
  await choose(e, 'revoked', 1);
  await check('revocation prevents generation', () => denied(e, 400, 'AI_CONSENT_REQUIRED'));
  await check('stale acceptance cannot restore consent', async () => {
    await assert.rejects(choose(e, 'accepted', 1), { code: 'failed-precondition' });
    await denied(e, 400, 'AI_CONSENT_REQUIRED');
  });
  await choose(e, 'accepted', 2);
  await check('fresh consent restores service', () => delivered(e));
  const counters = db.collection('functionRateLimits/auraChat/users/' + redactUid(c.uid) + '/windows');
  for (const rule of RATE_LIMITS.auraChat) {
    await check(rule.key + ' limit and retry boundary', async () => {
      const remaining = rule.windowMs - (Date.now() % rule.windowMs);
      if (remaining < 2000) await new Promise((resolve) => setTimeout(resolve, remaining + 100));
      const bucket = Math.floor(Date.now() / rule.windowMs);
      const ref = counters.doc(rule.key + '_' + bucket);
      await ref.set({ count: rule.max }, { merge: true });
      const info = await denied(c, 429, 'RESOURCE_EXHAUSTED');
      assert.equal(info.window, rule.key);
      assert.equal(info.retryAt, (bucket + 1) * rule.windowMs);
      assert.equal((await ref.get()).get('count'), rule.max);
    });
  }
  await check('client cannot reset daily quota', async () => {
    const day = RATE_LIMITS.auraChat.find((r) => r.key === 'day');
    const counter = counters.doc('day_' + Math.floor(Date.now() / day.windowMs));
    await denyClientWrite(c, counter, { count: { integerValue: '0' } });
    assert.equal((await counter.get()).get('count'), day.max);
  });
  await check('quota isolation', () => delivered(e));
  await check('account deletion blocks previously authorized account', async () => {
    await db.doc('accountDeletionJobs/' + e.uid).set({ state: 'pending' });
    await denied(e, 400, 'ACCOUNT_DELETING');
  });
  await check('synthetic wardrobes unchanged', async () => {
    for (const user of users.values()) assert.deepEqual(await inventory(user), user.initial);
  });
  assert.equal(attempts, 7);
  return {
    passed,
    fixtureAttempts: attempts,
    accounts: users.size,
    verifiedSources: Object.keys(manifest.files).length,
    verifiedScripts: compiled.length,
    garmentCount: [...users.values()].reduce((n, u) => n + u.initial.length, 0),
  };
}
main()
  .finally(async () => {
    server.close();
    for (const { uid, ref } of users.values()) {
      await db.recursiveDelete(ref);
      await db.doc('accountDeletionJobs/' + uid).delete();
      await db.recursiveDelete(db.doc('functionRateLimits/auraChat/users/' + redactUid(uid)));
      await auth.deleteUser(uid);
    }
    await req('firebase-admin/app').deleteApp(req('firebase-admin/app').getApp());
  })
  .then((receipt) => console.log('RECEIPT ' + JSON.stringify(receipt)))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
