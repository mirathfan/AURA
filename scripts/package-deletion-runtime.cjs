// Run after `npm --prefix functions run build`. Creates a small, locked package
// from the real compiled handlers; no alternate implementation or credentials.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const compiled = path.join(root, 'functions/lib');
const output = process.argv[2] && path.resolve(process.argv[2]);
assert(output && !fs.existsSync(output), 'Provide a new output directory');
fs.mkdirSync(output, { recursive: true });
for (const name of ['package.json', 'package-lock.json', 'index.js']) {
  fs.copyFileSync(path.join(root, 'ops/deletion-runtime', name), path.join(output, name));
}
const visited = new Set();
function copyModule(file) {
  assert(file.startsWith(compiled + path.sep), 'Module escaped compiled tree');
  if (visited.has(file)) return;
  visited.add(file);
  const source = fs.readFileSync(file, 'utf8');
  const destination = path.join(output, path.relative(compiled, file));
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(file, destination);
  for (const match of source.matchAll(/require\(["']([^"']+)["']\)/g)) {
    if (match[1].startsWith('.')) {
      copyModule(require.resolve(path.resolve(path.dirname(file), match[1])));
    } else {
      assert(/^(node:|firebase-admin(?:\/|$)|firebase-functions(?:\/|$))/.test(match[1]),
        `Unexpected runtime dependency: ${match[1]}`);
    }
  }
}
for (const entry of ['deleteAccountData', 'deleteClosetItem']) {
  copyModule(path.join(compiled, 'functions/src', entry + '.js'));
}
console.log(`Packaged ${visited.size} compiled modules with the checked-in dependency lock`);
