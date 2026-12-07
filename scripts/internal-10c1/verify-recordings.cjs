// Offline replay of sanitized synthetic 10B.6 proposals through AURA's compiled generator.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const baseline = process.argv[2] === '--baseline';
const cwd = baseline ? path.resolve(process.argv[3]) : root;
const phases = path.join(root, 'docs/qa');
const plan = require(path.join(phases, 'application-intelligence-10b5-2026-12-07/evidence/future-plan.json'));
const transcripts = require(path.join(phases, 'final-model-selection-10b6-2026-12-07/evidence/conversations.json'));
const archive = require('../application-intelligence-10b5/recorded.json');
const cases = require('../model-comparison-10b4/cases.json');
const history = Array.from({length:7}, (_, i) => {
  const id = 'T' + (i + 1);
  return {query:cases.find(t=>t.id===id).query, out:archive[id]['gpt-6-luna'].result.out};
});
const env = baseline ? {} : {AURA_INTERNAL_STYLIST:'luna-low', FUNCTIONS_EMULATOR:'true', GCLOUD_PROJECT:'demo-aura-beta'};
const results = [];
for (const f of require('./proposals.json')) {
  const row = plan.rows[f.group];
  const old = transcripts.find(t=>t.group===f.group && t.arm===f.config);
  const raw = JSON.parse(f.text);
  assert.equal(createHash('sha256').update(f.text).digest('hex'), f.sha256);
  assert.equal(raw.stylistMessage, old.raw);
  assert.deepEqual(raw.outfits.map(g=>g.items.map(i=>i.itemId)), old.rawCards.map(c=>c.ids));
  const input = {spec:row.spec, history:history.slice(0,row.historyTurns), raw:f.text};
  const log = execFileSync(process.execPath, [path.join(cwd,'scripts/model-comparison-10b4/bench.cjs')], {
    cwd, env, input:JSON.stringify(input), encoding:'utf8', timeout:90000
  });
  const result = JSON.parse(log.split('RESULT ').at(-1));
  const cards = result.out?.outfits || [];
  const visible = result.out?.visible || '';
  const ids = cards.map(g=>g.items.map(i=>i.itemId));
  assert.equal(result.schemaOK,true);
  if (baseline) {
    assert.deepEqual(ids,old.cards.map(c=>c.ids));
    assert.equal(visible,old.visible || '');
  } else {
    assert.equal(result.body.reasoning.effort,'low');
    assert.equal(result.body.service_tier,'default');
    assert.equal(result.body.store,false);
    assert.equal(result.body.text.format.name,'aura_outfit_recommendations');
    assert.equal(result.repairRequested || false,false);
    assert.deepEqual(ids,old.rawCards.map(c=>c.ids));
    if (f.group===12 || f.group===2) assert.equal(cards[0].occasion,row.spec.occasion);
    if (f.group===9) {
      assert.match(visible,/tan suede loafers/i);
      assert.doesNotMatch(visible,/brown.*boots/i);
      const previous=old.history.at(-1).cards[0].ids;
      assert.deepEqual(previous.filter(i=>!ids[0].includes(i)),['a-brown-boots']);
      assert.deepEqual(ids[0].filter(i=>!previous.includes(i)),['a-tan-suede-loafers']);
    }
    if (f.group===10) assert.match(visible,/waterproofing is not verified/i);
  }
  results.push({id:f.id,recordingHash:f.sha256,visible,ids,occasion:cards[0]?.occasion || null,repairRequested:!!result.repairRequested});
}
console.log(JSON.stringify({baseline,results},null,2));
