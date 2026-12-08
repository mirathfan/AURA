// Differential regression for the pinned Firestore 4.11.0 view implementation.
// Exercises the installed SDK class, not a copy of the optimized algorithm.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const parser = require('@babel/parser');
const sdkRoot = path.dirname(require.resolve('@firebase/firestore/package.json'));
const candidates = fs.readdirSync(path.join(sdkRoot, 'dist')).filter(name => /^common-.*\.rn\.js$/.test(name));
assert.equal(candidates.length, 1, 'Re-audit the SDK patch when its artifact layout changes');
const source = fs.readFileSync(process.env.AURA_FIRESTORE_TEST_SOURCE || path.join(sdkRoot, 'dist', candidates[0]), 'utf8');
const ast = parser.parse(source, {sourceType: 'module'});
const compareNode = ast.program.body.find(node => node.type === 'FunctionDeclaration' && node.id.name === '__PRIVATE_compareUtf8Strings');
const compare = vm.runInNewContext(`(${source.slice(compareNode.start, compareNode.end)})`, {
  __PRIVATE_primitiveComparator: (a, b) => a < b ? -1 : a > b ? 1 : 0,
  __PRIVATE_isSurrogate: character => character.charCodeAt(0) >= 0xd800 && character.charCodeAt(0) <= 0xdfff,
});
test('equal path segments return immediately and Unicode key ordering remains UTF-8', () => {
  // A boxed value would expose an unnecessary character scan even at equality.
  const identical = {length: 120, charAt: () => {throw new Error('Equal paths must not scan characters');}};
  assert.equal(compare(identical, identical), 0);
  const strings = ['', 'users', 'engineering-audit-n1000', 'a', 'aa', 'z', 'é', '中', '\ufffd', '😀', '𐀀'];
  for (const a of strings) for (const b of strings) {
    assert.equal(Math.sign(compare(a, b)), Math.sign(Buffer.compare(Buffer.from(a), Buffer.from(b))), `${a} vs ${b}`);
  }
});
const viewClass = ast.program.body.find(node => node.type === 'ClassDeclaration' && node.id.name === '__PRIVATE_View');
assert(viewClass, 'The pinned SDK View must remain inspectable');
class Keys {
  constructor(values = []) { this.values = new Set(values); }
  get size() { return this.values.size; }
  has(key) { return this.values.has(key); }
  add(key) { return new Keys([...this.values, key]); }
  delete(key) { return new Keys([...this.values].filter(value => value !== key)); }
  forEach(fn) { [...this.values].sort().forEach(fn); }
}
class Docs {
  constructor(rows = []) { this.rows = new Map((Array.isArray(rows) ? rows : []).map(row => [row.key, row])); }
  forEach(fn) { [...this.rows.values()].sort((a, b) => a.key.localeCompare(b.key)).forEach(fn); }
  has(key) { return this.rows.has(key); }
  get(key) { return this.rows.get(key); }
}
const View = vm.runInNewContext(`(${source.slice(viewClass.start, viewClass.end)})`, {
  __PRIVATE_documentKeySet: () => new Keys(),
  __PRIVATE_newQueryComparator: () => (a, b) => a.key.localeCompare(b.key),
  DocumentSet: Docs,
  ViewSnapshot: class {},
  __PRIVATE_AddedLimboDocument: class { constructor(key) { this.key = key; this.kind = 'added'; } },
  __PRIVATE_RemovedLimboDocument: class { constructor(key) { this.key = key; this.kind = 'removed'; } },
});
const document = (key, local = false) => ({key, hasLocalMutations: local});
const sorted = set => [...set.values].sort();
function apply(view, rows, changed, remoteAdded = [], remoteRemoved = [], current = true, pendingReset = false, enabled = true) {
  const before = sorted(view.Ya);
  const changes = {tu: new Docs(rows), mutatedKeys: new Keys(), iu: {ya: () => changed.map(key => ({type: 2, doc: document(key)}))}};
  const target = {addedDocuments: new Keys(remoteAdded), removedDocuments: new Keys(remoteRemoved), modifiedDocuments: new Keys(), current, resumeToken: {approximateByteSize: () => 1}};
  const result = view.applyChanges(changes, enabled, target, pendingReset);
  if (current && !pendingReset && enabled) {
    const expected = rows.filter(row => !view.Za.has(row.key) && !row.hasLocalMutations).map(row => row.key).sort();
    assert.deepEqual(sorted(view.Ya), expected, 'Incremental membership must equal a complete recomputation');
    const events = [...before.filter(key => !expected.includes(key)).map(key => `removed:${key}`),
      ...expected.filter(key => !before.includes(key)).map(key => `added:${key}`)].sort();
    assert.deepEqual(Array.from(result.au, event => `${event.kind}:${event.key}`).sort(), events);
  }
}
test('membership remains correct across adds, deletes, local writes, reconnects and resets', () => {
  const view = new View({}, new Keys());
  let rows = Array.from({length: 100}, (_, n) => document(`garment-${n}`));
  apply(view, rows, rows.map(row => row.key), rows.map(row => row.key));
  let seed = 8041;
  for (let iteration = 0; iteration < 1000; iteration++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const key = `garment-${seed % 150}`;
    const mode = iteration % 6;
    if (mode === 0) rows = rows.filter(row => row.key !== key);
    else {
      rows = rows.filter(row => row.key !== key);
      rows.push(document(key, mode === 1));
    }
    apply(view, rows, [key], mode === 2 ? [key] : [], mode === 3 ? [key] : [], iteration % 43 !== 0, iteration % 37 === 0, iteration % 41 !== 0);
  }
  apply(view, rows, [], [], [], true);
  // Primary-client/query resynchronization clears the old limbo set.
  view.ru = docs => ({tu: docs, mutatedKeys: new Keys(), iu: {ya: () => []}});
  view.cu({ks: new Keys(), documents: new Docs(rows)});
  assert.deepEqual(sorted(view.Ya), rows.filter(row => !row.hasLocalMutations).map(row => row.key).sort());
});
test('an ordinary update visits changed keys, not the entire 1000-item wardrobe', () => {
  const view = new View({}, new Keys());
  const rows = Array.from({length: 1000}, (_, n) => document(`garment-${n}`));
  apply(view, rows, rows.map(row => row.key), rows.map(row => row.key));
  let visits = 0;
  const original = view.uu;
  view.uu = function(key) { visits++; return original.call(this, key); };
  apply(view, rows, ['garment-2']);
  assert.equal(visits, 1, 'A single changed document must not rescan 1000 documents');
});
