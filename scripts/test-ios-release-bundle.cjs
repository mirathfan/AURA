const test = require('node:test');
const assert = require('node:assert/strict');
const { required, verifyIosReleaseBundle: verify } = require('./verify-ios-release-bundle.cjs');
const project = 'release-example';
const env = Object.fromEntries(required.map((k, i) => [k, 'public-value-' + i]));
env.EXPO_PUBLIC_FIREBASE_PROJECT_ID = project;
const bundle = Buffer.from(Object.values(env).join('\0'));
test('checks the exported binary with all expected public values', () => assert.equal(verify(bundle, env, project), 8));
test('detects a build that inherited none of the production values', () => assert.throws(() => verify(Buffer.from('main'), env, project), /Missing public configuration/));
test('identifies the missing field without revealing its value', () => {
  const e = { ...env, EXPO_PUBLIC_FIREBASE_APP_ID: 'unique-missing-value' };
  assert.throws(() => verify(bundle, e, project), err => err.message.includes('FIREBASE_APP_ID') && !err.message.includes('unique-missing-value'));
});
test('rejects a wrong or demo project', () => {
  for (const p of ['demo-qa', 'another-project']) assert.throws(() => verify(bundle, env, p), /project mismatch/);
});
test('rejects emulator opt-in and QA bridge in the shipping bundle', () => {
  assert.throws(() => verify(bundle, { ...env, EXPO_PUBLIC_AURA_USE_EMULATORS: '1' }, project), /emulator/);
  assert.throws(() => verify(Buffer.concat([bundle, Buffer.from('__AURA_LIVE_BRIDGE__')]), env, project), /QA instrumentation/);
});
