const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { prepare, validateTarget } = require('./prepare-cloud-rehearsal.cjs');

test('reject production, implicit aliases and malformed targets', () => {
  for (const target of ['closet-app-57146', 'default', '', undefined, 'aura-rehearsal-x/../../prod', 'aura-rehearsal-']) {
    assert.throws(() => validateTarget(target));
  }
  assert.doesNotThrow(() => validateTarget('aura-rehearsal-20261011'));
});
test('refuse repository or existing-directory overwrite before writing', () => {
  assert.throws(() => prepare('aura-rehearsal-20261011', path.resolve(__dirname, '..')));
  assert.throws(() => prepare('aura-rehearsal-20261011', path.resolve(__dirname, '../tmp-rehearsal')));
  assert.throws(() => prepare('aura-rehearsal-20261011', '.'));
});
test('package full dependency closure while excluding environment, native and user data', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-rehearsal-package-test-'));
  try {
    const dest = path.join(temp, 'candidate');
    const manifest = prepare('aura-rehearsal-20261011', dest);
    assert.equal(manifest.providerCallsAuthorized, false);
    assert.equal(manifest.status, 'PREPARED_NOT_AUTHORIZED');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dest, '.firebaserc'))), { projects: {} });
    assert.equal(fs.existsSync(path.join(dest, 'functions/.env')), false);
    assert.equal(fs.existsSync(path.join(dest, 'ios')), false);
    assert.equal(fs.existsSync(path.join(dest, 'functions/node_modules')), false);
    assert.equal(fs.existsSync(path.join(dest, 'shared/aiConsent.ts')), true);
    assert.equal(fs.existsSync(path.join(dest, 'functions/src/prepareMediaWrite.ts')), true);
    assert.equal(fs.existsSync(path.join(dest, 'functions/scripts/write-main.cjs')), true);
    assert.equal(fs.existsSync(path.join(dest, 'functions/tsconfig.dev.json')), true);
    const indexes = JSON.parse(fs.readFileSync(path.join(dest, 'firestore.indexes.json')));
    const active = fs.readFileSync(path.resolve(__dirname, '../firestore.indexes.json'));
    assert.deepEqual(indexes, JSON.parse(active));
    assert.equal(manifest.files['firestore.indexes.json'], require('node:crypto').createHash('sha256').update(active).digest('hex'));
    assert.equal(indexes.indexes.filter(i => i.fields.some(f => f.vectorConfig?.dimension === 2048)).length, 2);
    const config = JSON.parse(fs.readFileSync(path.join(dest, 'firebase.json')));
    assert.ok(config.functions[0].ignore.includes('.env*'));
    assert.throws(() => prepare('aura-rehearsal-20261011', dest));
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});

const dependencies = path.resolve(__dirname, '../functions/node_modules');
const compiler = path.join(dependencies, 'typescript/bin/tsc');
test('isolated Functions package compiles without the mobile workspace or its Firebase client', {
  skip: !fs.existsSync(compiler) && 'Install Functions dependencies to exercise the standalone compiler',
}, () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-rehearsal-build-'));
  try {
    const dest = path.join(temp, 'candidate');
    const {files} = prepare('aura-rehearsal-10c', dest);
    assert.ok(files['src/lib/shoppingRecommendationScoring.ts']);
    assert.equal(fs.existsSync(path.join(dest, 'app')), false);
    assert.equal(fs.existsSync(path.join(dest, 'src/components')), false);
    const cwd = path.join(dest, 'functions');
    fs.symlinkSync(dependencies, path.join(cwd, 'node_modules'), 'junction');
    const {execFileSync} = require('node:child_process');
    execFileSync(process.execPath, [compiler], {cwd, stdio: 'inherit'});
    execFileSync(process.execPath, ['scripts/write-main.cjs'], {cwd, stdio: 'inherit'});
    assert.ok(fs.existsSync(path.join(cwd, 'lib/index.js')));
    assert.ok(fs.existsSync(path.join(cwd, 'lib/src/lib/shoppingRecommendationScoring.js')));
    const item = fs.readFileSync(path.join(cwd, 'lib/src/types/ClothingItem.js'), 'utf8');
    assert.doesNotMatch(item, /firebase\/firestore/);
  } finally { fs.rmSync(temp, {recursive: true, force: true}); }
});
