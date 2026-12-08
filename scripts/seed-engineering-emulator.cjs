#!/usr/bin/env node
// Synthetic Phase 9 data only. Credentials are written privately outside Git.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const { createRequire } = require('node:module');
assert.equal(process.env.GCLOUD_PROJECT, 'demo-aura-local');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18899');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19298');
const destination = path.resolve(process.argv[2] || '/tmp/aura-engineering-audit-2026-12-06');
assert(!destination.startsWith(path.resolve(__dirname, '..') + path.sep), 'Credentials must remain outside the repository');
fs.mkdirSync(destination, { recursive: true, mode: 0o700 });
const req = createRequire(path.resolve(__dirname, '../functions/package.json'));
const { initializeApp, deleteApp } = req('firebase-admin/app'), { getAuth } = req('firebase-admin/auth');
const { getFirestore, Timestamp } = req('firebase-admin/firestore');
const { AI_CONSENT_VERSION } = require('../functions/lib/shared/aiConsent');
const { normalizePurchase } = require('../functions/lib/shared/wardrobeFinancial');
const app = initializeApp({ projectId: 'demo-aura-local' }), db = getFirestore(), now = Date.parse('2026-12-06T12:00:00Z');
const rows = [
  ['top', 'Cotton tee', 'tee', 'basic', 'cotton'],
  ['bottom', 'Straight trousers', 'trousers', 'bottom', 'cotton'],
  ['footwear', 'Leather loafers', 'loafers', 'shoe', 'leather'],
  ['outerwear', 'Wool jacket', 'jacket', 'jacket', 'wool'],
];
(async () => {
  const accounts = {}, evidence = [];
  for (const count of [0, 10, 50, 100, 250, 500, 1000]) {
    const key = `n${count}`, uid = `engineering-audit-${key}`, email = `${key}@engineering-audit.example.invalid`;
    const password = crypto.randomBytes(24).toString('base64url');
    await getAuth().createUser({ uid, email, password, displayName: `Engineering QA ${count}`, emailVerified: true });
    accounts[key] = { uid, email, password };
    const user = db.doc(`users/${uid}`);
    await user.set({ displayName: `Engineering QA ${count}`, profileComplete: true, onboardingComplete: true,
      onboardingCompleted: true, createdAt: Timestamp.fromMillis(now), profilePreferences: {
        onboardingCompleted: true, preferredCurrency: 'USD', wardrobeMode: 'masculine', styleAesthetics: ['minimalist'],
        favoriteColors: ['black', 'navy'], shoppingMaxPrice: 150, occasionPriority: ['everyday'],
      } });
    await user.collection('privacy').doc('aiConsent').set({ status: 'accepted', policyVersion: AI_CONSENT_VERSION, revision: 1, updatedAt: Timestamp.now() });
    await user.collection('financialState').doc('migration').set({ complete: true });
    let batch = db.batch(), pending = 0;
    for (let i = 0; i < count; i++) {
      const [role, name, subtype, image, material] = rows[i % rows.length];
      const id = `garment-${String(i).padStart(4, '0')}`, color = ['Black', 'Navy', 'Cream', 'Brown', 'Grey'][Math.floor(i / 4) % 5];
      const photoUrl = `http://127.0.0.1:18088/aura-fixture-${image}.png`;
      batch.set(user.collection('items').doc(id), { id, userId: uid, name: `${color} ${name} ${i + 1}`,
        brand: 'AURA Authorized Fixture', category: role, subCategory: subtype, primaryColor: color, colors: [color.toLowerCase()],
        fit: 'regular', material, pattern: 'solid', styleTags: ['minimalist'], seasonTags: ['all season'],
        status: 'AVAILABLE', ingestionStatus: 'done', itemLifecycleStatus: 'ready', draftState: 'ready',
        laundryStatus: 'clean', wearCountSinceWash: 0, sourceType: 'owned', isDraft: false, photoUrl, cleanedImageUrl: photoUrl,
        createdAt: Timestamp.fromMillis(now - (count - i) * 1000), updatedAt: Timestamp.fromMillis(now),
      }); pending++;
      if (count === 10) {
        batch.set(user.collection('purchases').doc(id), normalizePurchase({ currency: 'USD', amountMinor: (i + 1) * 1000,
          confirmation: 'confirmed', acquisition: 'purchased', purchaseDate: '2026-11-01' }, null,
        { ownerId: uid, itemId: id, name: `${color} ${name} ${i + 1}`, category: role, brand: 'AURA Authorized Fixture', now, today: '2026-12-06' }));
        batch.set(user.collection('wearSummaries').doc(id), { ownerId: uid, itemId: id, count: i + 1 }); pending += 2;
      }
      if (pending >= 400) { await batch.commit(); batch = db.batch(); pending = 0; }
    }
    if (pending) await batch.commit();
    const actual = await user.collection('items').count().get(); assert.equal(actual.data().count, count);
    evidence.push({ profile: key, ownedItems: count, purchases: count === 10 ? 10 : 0, providerRequestsDuringSeed: 0 });
  }
  fs.writeFileSync(path.join(destination, 'accounts.local.json'), JSON.stringify(accounts), { mode: 0o600 });
  fs.writeFileSync(path.join(destination, 'seed-evidence.json'), JSON.stringify({ profiles: evidence, totalItems: evidence.reduce((n, row) => n + row.ownedItems, 0) }, null, 2));
  console.log(JSON.stringify(evidence)); await deleteApp(app);
})().catch(error => { console.error('Synthetic seed failed:', error.code || error.name); process.exitCode = 1; });
