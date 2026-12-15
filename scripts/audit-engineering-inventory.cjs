#!/usr/bin/env node
// Read-only source inventory. Findings are review leads, never defect verdicts.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] || '/tmp/aura-engineering-inventory.json');
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.[cm]?[jt]sx?$/.test(file) && !/\.test\.|__tests__|\/evals\//.test(file)) files.push(file);
  }
}
['app', 'src', 'shared', 'functions/src'].forEach(walk);
const known = new Set(files), edges = new Map(), calls = [], reviewLeads = [], source = [];
function resolve(file, request) {
  const base = request.startsWith('@/') ? request.slice(2) : request.startsWith('@shared/') ? 'shared/' + request.slice(8) :
    request.startsWith('.') ? path.normalize(path.join(path.dirname(file), request)) : null;
  return base && [base, ...['.ts', '.tsx', '.js', '/index.ts', '/index.tsx'].map(suffix => base + suffix)].find(value => known.has(value));
}
const observed = /^(collection|collectionGroup|doc|query|where|orderBy|limit|startAfter|getDoc|getDocs|onSnapshot|runTransaction|writeBatch|setDoc|updateDoc|deleteDoc|addDoc|uploadBytes|uploadBytesResumable|deleteObject|getDownloadURL|fetch|consentedProviderFetch|safeFetch|onCall|onRequest|onSchedule|onDocumentCreated|onDocumentWritten|onDocumentUpdated|setTimeout|setInterval|clearTimeout|clearInterval|addEventListener|removeEventListener)$/;
const methods = /\.(get|set|update|delete|create|collection|collectionGroup|doc|where|orderBy|limit|startAfter|onSnapshot|runTransaction|batch|commit|findNearest|addListener|remove|abort|cancel)$/;
for (const file of files.sort()) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const imports = [];
  const line = node => ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const target = resolve(file, node.moduleSpecifier.text);
      const typeOnly = !!node.isTypeOnly || !!node.importClause?.isTypeOnly;
      if (target && !typeOnly) imports.push(target);
    }
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(ast);
      if (observed.test(name) || methods.test(name)) calls.push({ file, line: line(node), call: name,
        arguments: node.arguments.slice(0, 3).map(arg => ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg) || ts.isTemplateExpression(arg) ? arg.getText(ast).slice(0, 200) : ts.isNumericLiteral(arg) ? arg.text : '[expression]') });
    }
    if (ts.isCatchClause(node) && node.block.statements.length === 0) reviewLeads.push({ file, line: line(node), kind: 'empty-catch' });
    if (node.kind === ts.SyntaxKind.AnyKeyword) reviewLeads.push({ file, line: line(node), kind: 'explicit-any' });
    if (ts.isNonNullExpression(node)) reviewLeads.push({ file, line: line(node), kind: 'non-null-assertion' });
    ts.forEachChild(node, visit);
  }
  visit(ast); edges.set(file, [...new Set(imports)]);
  source.push({ file, lines: text.split('\n').length, sha256: crypto.createHash('sha256').update(text).digest('hex') });
}
// Strongly connected components of statically resolved value imports. Dynamic
// imports and per-specifier type imports need manual inspection before action.
let next = 0; const index = new Map(), low = new Map(), stack = [], active = new Set(), cycles = [];
function connect(v) {
  index.set(v, next); low.set(v, next++); stack.push(v); active.add(v);
  for (const w of edges.get(v) || []) {
    if (!index.has(w)) { connect(w); low.set(v, Math.min(low.get(v), low.get(w))); }
    else if (active.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
  }
  if (low.get(v) === index.get(v)) {
    const group = []; let w;
    do { w = stack.pop(); active.delete(w); group.push(w); } while (w !== v);
    if (group.length > 1) cycles.push(group.sort());
  }
}
for (const file of files) if (!index.has(file)) connect(file);
const versions = {};
for (const scope of ['', 'functions/']) {
  const lock = JSON.parse(fs.readFileSync(path.join(root, scope, 'package-lock.json')));
  const pkg = JSON.parse(fs.readFileSync(path.join(root, scope, 'package.json')));
  versions[scope || 'mobile'] = Object.fromEntries(Object.entries({ ...pkg.dependencies, ...pkg.devDependencies }).map(([name, declared]) =>
    [name, { declared, installed: lock.packages['node_modules/' + name]?.version || 'local' }]));
}
const report = { date: '2026-12-06', note: 'Static review leads; not proof of bugs or complete runtime coverage.', files: source, versions, calls, reviewLeads, cycles,
  totals: { files: files.length, lines: source.reduce((n, x) => n + x.lines, 0), calls: calls.length, reviewLeads: reviewLeads.length, cycles: cycles.length } };
fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ output, ...report.totals, cycles }));
