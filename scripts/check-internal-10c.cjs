#!/usr/bin/env node
// Offline only. Use the published candidate's synthetic data and its network-disabled
// renderer. No user input, credentials, env files, Firebase, or provider client.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const plan = require('../docs/qa/application-intelligence-10b5-2026-12-07/evidence/future-plan.json');
const archive = require('./application-intelligence-10b5/recorded.json');
const cases = require('./model-comparison-10b4/cases.json');
const env = {
  FUNCTIONS_EMULATOR: 'true', GCLOUD_PROJECT: 'demo-aura-beta',
  AURA_INTERNAL_STYLIST: 'luna-low', FIREBASE_CONFIG: JSON.stringify({projectId: 'demo-aura-beta'}),
};
const run = (args, input) => execFileSync(process.execPath, args, {
  cwd: root, env, encoding: 'utf8', input, timeout: 30000, maxBuffer: 4 * 1024 * 1024,
});
const profile = JSON.parse(run(['-e',
  'const {outfitGenerationConfig}=require("./functions/lib/functions/src/ai/wardrobeIntelligence/config");' +
  'process.stdout.write(JSON.stringify(outfitGenerationConfig()))']));
assert.equal(profile.model, 'gpt-6-luna');
assert.equal(profile.internalLunaLow, true);
const history = Array.from({length: 7}, (_, i) => {
  const id = 'T' + (i + 1);
  return {query: cases.find(c => c.id === id).query, out: archive[id][profile.model].result.out};
});
function replay(row, fixture) {
  const input = JSON.stringify({spec: row.spec, history: history.slice(0, row.historyTurns),
    raw: fixture && JSON.stringify(fixture)});
  const result = JSON.parse(run(['scripts/model-comparison-10b4/bench.cjs'], input).split('RESULT ').at(-1));
  if (row.inputHash === null) {
    assert.ok(!result.body && !result.failure && result.out?.visible && !result.out.outfits.length, row.label);
    assert.equal(result.out.visible, row.localReply);
    return result;
  }
  assert.ok(result.body, row.label);
  // The archived harness removes the model ID before returning the captured body.
  const {reasoning, service_tier, store, max_output_tokens, ...brief} = result.body;
  assert.deepEqual(reasoning, {effort: 'low'});
  assert.equal(service_tier, 'default');
  assert.equal(store, false);
  assert.equal(max_output_tokens, row.spec.count === 3 ? 4096 : 3072);
  assert.equal(brief.text.format.name, 'aura_outfit_recommendations');
  assert.equal(createHash('sha256').update(JSON.stringify(brief)).digest('hex'), row.inputHash, row.label);
  assert.ok(Buffer.byteLength(JSON.stringify({model: profile.model, ...result.body})) <= 35400);
  return result;
}
assert.equal(plan.rows.length, 14);
assert.equal(plan.rows.filter(row => row.inputHash !== null).length, 12);
for (const row of plan.rows) replay(row);

// Synthetic controls derived from the frozen brief. Never count them as live answers.
const museum = plan.rows.find(row => row.label.endsWith('museum lights'));
const items = [
  {itemId: 'e-cream-blouse', role: 'top', reason: 'The cream blouse contrasts with the skirt.'},
  {itemId: 'e-black-skirt', role: 'bottom', reason: 'The black skirt anchors the look.'},
  {itemId: 'e-ballet-flats', role: 'footwear', reason: 'Ballet flats keep the line simple.'},
];
for (const occasion of ['exhibition to evening', 'gallery exhibition → evening reception', 'office to dinner']) {
  const result = replay(museum, {stylistMessage: 'Wear the cream blouse with the black skirt and ballet flats.',
    outfits: [{title: 'Gallery Look', vibe: 'relaxed', occasion, formality: 'smart_casual', items,
      explanation: 'Tuck the blouse into the skirt for a clean line.', stylingTips: ['Keep the flats for both stops.'],
      missingItems: [], confidence: 0.9}]});
  assert.equal(result.schemaOK, true);
  if (occasion === 'office to dinner') {
    assert.ok(!result.out?.outfits?.length && result.repairRequested);
  } else {
    assert.ok(!result.repairRequested && !result.failure, result.failure);
    assert.deepEqual(result.out.outfits[0].items.map(i => i.itemId).sort(), items.map(i => i.itemId).sort());
  }
}
const edit = JSON.parse(archive.T4[profile.model].text);
edit.stylistMessage = 'The hoodie stays. These boots are waterproof.';
const changed = replay(plan.rows.find(row => row.spec.id === 'T4'), edit);
assert.ok(changed.schemaOK && !changed.failure && !changed.repairRequested);
assert.match(changed.out.visible, /black Chelsea boots/i);
assert.doesNotMatch(changed.out.visible, /waterproof|sole specification/i);
assert.deepEqual(changed.out.outfits[0].items.map(i => i.itemId).sort(), edit.outfits[0].items.map(i => i.itemId).sort());
console.log('PASS 12 frozen request bodies, 2 local gates, 3 occasion controls and 1 shoe edit. Offline only.');
