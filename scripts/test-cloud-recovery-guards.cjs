const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const script = path.join(__dirname, 'run-cloud-recovery-smoke.cjs');
for (const [name, args, env, expected] of [
  ['production target', ['closet-app-57146', '--run-synthetic'], {}, 'Explicit isolated project required'],
  ['missing opt-in', ['aura-rehearsal-20261011'], {}, 'Explicit execution flag required'],
  ['credential override', ['aura-rehearsal-20261011', '--run-synthetic'], { GOOGLE_APPLICATION_CREDENTIALS: '/nonexistent' }, 'Unexpected credential/emulator override'],
  ['emulator override', ['aura-rehearsal-20261011', '--run-synthetic'], { FIRESTORE_EMULATOR_HOST: 'localhost:8080' }, 'Unexpected credential/emulator override'],
]) {
  test(`rejects ${name} before loading any credentials`, () => {
    const result = spawnSync(process.execPath, [script, ...args], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes(expected));
  });
}
