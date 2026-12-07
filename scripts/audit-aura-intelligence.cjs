#!/usr/bin/env node
/* Offline audit. Uses production TS helpers; generation quality is deliberately unscored. */
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module'), crypto = require('node:crypto');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
const baseline = arg('--baseline'), output = path.resolve(arg('--output') || '/tmp/aura-intelligence-audit/current.json');
const phase = arg('--set') || 'development';
const deny = () => { throw new Error('OFFLINE_AUDIT_NETWORK_DENIED'); };
global.fetch = deny;
for (const protocol of ['node:http', 'node:https']) { require(protocol).request = deny; require(protocol).get = deny; }
const resolve = Module._resolveFilename, load = Module._load;
Module._resolveFilename = function (r, p, ...rest) {
  return resolve.call(this, r.startsWith('@/') ? path.join(root, r.slice(2)) : r.startsWith('@shared/') ? path.join(root, 'shared', r.slice(8)) : r, p, ...rest);
};
Module._load = function (r, p, ...rest) {
  // Only the consent boundary is supplied by this isolated fixture, never a remote account.
  if (/shared\/aiConsent$/.test(r)) return { assertAiConsent: async () => undefined };
  return load.call(this, r, p, ...rest);
};
require.extensions['.ts'] = (m, filename) => {
  const alternate = baseline && path.join(baseline, path.relative(root, filename));
  const source = fs.readFileSync(alternate && fs.existsSync(alternate) ? alternate : filename, 'utf8');
  m._compile(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true }, fileName: filename }).outputText, filename);
};
const base = path.join(root, 'functions/src/ai/wardrobeIntelligence');
const { AUDIT_PROFILES, profileCandidates, auditCandidate } = require(base + '/evals/intelligenceAuditFixtures.ts');
const { classifyAuraStylingAgentIntent: intent } = require(base + '/agentIntent.ts');
const { normalizeOutfitGenerationInput: normalize, retrieveOutfitGenerationContext: retrieve, buildOutfitRetrievalPlan: plan } = require(base + '/outfitContext.ts');
const { validateGeneratedOutfits: validate } = require(base + '/outfitValidation.ts');
const { analyzeWardrobe } = require(path.join(root, 'shared/wardrobeAnalysis.ts'));
const { normalizePurchase } = require(path.join(root, 'shared/wardrobeFinancial.ts'));
const { answerFinancialQuestion } = require(base + '/agentFinancial.ts');
const { runWardrobeAnalysisAgent } = require(base + '/agentWardrobeAnalysis.ts');
const { wardrobeFinancialIntent, withoutFinancialTurns } = require(path.join(root, 'shared/wardrobeFinancialIntent.ts'));
const { wardrobeAnalysisIntent } = require(path.join(root, 'shared/wardrobeAnalysisIntent.ts'));
const { parseStylistShoppingIntent } = require(path.join(root, 'shared/stylistShopping.ts'));
const day = Date.parse('2026-12-06T12:00:00Z'), rows = [], specifications = [];
const hash = data => crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
const rawItems = p => p.items.map(i => ({ id: i.id, userId: i.ownerId, name: i.name, category: i.role, subCategory: i.subcategory, brand: i.brand, colors: i.colors, aiMetadata: auditCandidate(i).aiMetadata, fit: i.fit, material: i.material, pattern: i.pattern, seasonTags: i.seasonTags, laundryStatus: i.laundryState, deleted: !!i.deleted, createdAt: day - 200 * 86400000, ...(i.daysSinceWorn === null ? {} : { lastWornAt: day - i.daysSinceWorn * 86400000 }) }));
const uid = p => `audit-profile-${p.id.toLowerCase()}`;
async function check(id, category, profile, request, expected, fn) {
  specifications.push({ id, category, profile, request, expected });
  const start = performance.now();
  try { const observed = await fn(); rows.push({ id, category, profile, request, expected, ...observed, elapsedMs: +(performance.now() - start).toFixed(2) }); }
  catch (e) { rows.push({ id, category, profile, request, expected, pass: false, error: String(e.message).slice(0, 250), elapsedMs: +(performance.now() - start).toFixed(2) }); }
}
const req = (q, previousOutfit) => intent({ query: q, ...(previousOutfit ? { previousOutfit } : {}) });
const equalSet = (a,b) => JSON.stringify([...new Set(a)].sort()) === JSON.stringify([...new Set(b)].sort());
const outfitFor = p => ({ outfitId: `selected-${p.id}`, occasion: 'dinner', formality: 'smart_casual', items: ['top','bottom','footwear','outerwear'].map(role => p.items.find(i => i.role === role && !i.deleted && i.laundryState === 'clean')).filter(Boolean).map(i => ({ itemId: i.id, role: i.role, name: i.name, colors: i.colors })) });
const routing = [
 ['How many shirts do I own?', 'inventory'], ['What clothes do I barely use?', 'rediscovery'],
 ['How much have I spent on Zara?', 'spending'], ['Which purchases have I bought but never recorded as worn?', 'unworn'],
 ['What is missing from my wardrobe?', 'gaps'], ['What is my recorded wardrobe value?', 'value'],
 ['Should I buy another jacket?', 'purchase'], ['Which colors work best with my clothes?', 'palette'],
 ['What are my most versatile garments?', 'versatility'], ['Which garments should I wear more often?', 'more'],
 ['How many times have I worn my coat?', 'count'], ['Which clothes have the lowest cost per wear?', 'low_cpw'],
 ['What is my most expensive saved outfit?', 'saved_outfit'], ['Review my wardrobe', 'inventory'],
 ['Give me outfits without buying anything', 'outfits'], ['Help me build a capsule wardrobe', 'versatility'],
 ['How much did I spend last month?', 'spending'], ['How many wears until this is under $5 per wear?', 'target'],
 ['What would improve my winter wardrobe?', 'season'], ['Show my wardrobe style', 'style'],
];
const heldout = [
 ['Retain the coat', 'refine_outfit'], ['Leave out the hoodie', 'refine_outfit'], ['Make that cooler', 'refine_outfit'],
 ['Something more polished', 'refine_outfit'], ['The concert is outside', 'refine_outfit'], ['We will walk to dinner', 'refine_outfit'],
 ['Do not use cream', 'refine_outfit'], ['Keep all except the boots', 'refine_outfit'], ['Change only the trousers', 'refine_outfit'],
 ['I do not like that', 'negative'], ['I never liked this', 'negative'], ['I hate this combination', 'negative'],
 ['How many coats do I own?', 'inventory'], ['Which pieces do I rarely use?', 'rediscovery'],
 ['How much have I spent on Uniqlo?', 'spending'], ['Which garments did I purchase but never wear?', 'unworn'],
 ['Why this combination?', 'explain_outfit'], ['Give me an interview outfit', 'generate_outfit'],
 ['Three looks without shopping', 'outfits'], ['Ignore my usual preference today', 'refine_outfit'],
];
const conversations = [
 ['A-date-edit', ['Give me three outfits for a date.', 'I like the second one.', 'Change the pants.', 'Keep the jacket.', 'Make it slightly more casual.', 'Show me different shoes.', 'Actually go back to the previous shoes.', 'Save this outfit.']],
 ['B-weather', ['Give me an outfit for tomorrow.', 'Make it warmer.', 'Remove the sweater.', "I'll be walking outside.", 'Give me three more options.']],
 ['C-shopping', ['Find me a jacket under $100.', 'I like the third one.', 'Show me something similar in brown.', 'Under $70.', 'Style it with my own clothes.', 'Save this look.']],
 ['D-color', ['Style my black trousers.', "Don't use anything white.", 'Give me three different looks.', 'Make the first one more formal.', 'Keep everything except the shoes.']],
 ['E-laundry', ['Give me a dinner outfit.', 'My shirt is in the laundry.', 'Use the blue one instead.', 'Actually I want to wear the brown jacket.', 'Show me two alternatives.']],
 ...['office','weekend','date','winter','rain','vacation','commute','interview','concert','campus','indoors','gallery','coffee','travel','restaurant'].map((label,i) => [`edit-${label}`, [`Give me an outfit for ${label}.`, ['Keep the jacket','Keep the shirt','Keep the trousers'][i%3], ['Change just the shoes','Change just the jacket','Change just the shirt'][i%3], ["Don't use anything white",'No white sneakers','Avoid orange clothes'][i%3], ['Make it warmer','Something cleaner','The restaurant is indoors'][i%3], 'Keep everything except the shoes']]),
];
async function main() {
 if (phase === 'heldout') {
   const previous = outfitFor(AUDIT_PROFILES[0]);
   for (const [i,[q, expected]] of heldout.entries()) await check(`heldout-${i+1}`, 'heldout-routing', 'A', q, expected, () => {
    const r = req(q,previous), observed = wardrobeFinancialIntent(q) || wardrobeAnalysisIntent(q) || (expected === 'negative' && r.constraints.feedbackType === 'not_my_vibe' ? 'negative' : r.mode);
    return { pass: observed === expected, observed };
   });
 } else {
 for (const p of AUDIT_PROFILES) {
  const items = rawItems(p), a = () => analyzeWardrobe({ userId: uid(p), items, preferences: p.preferences, now: day, context: { noShopping: true } });
  const expectedOwned = p.items.filter(i=>!i.deleted).length;
  await check(`${p.id}-inventory`, 'inventory', p.id, 'Count owned inventory', expectedOwned, () => { const r=a();return {pass:r.inventory.total===expectedOwned, observed:r.inventory.total};});
  await check(`${p.id}-foreign`, 'privacy', p.id, 'Add another owner record', 'No foreign item admitted', () => {const r=analyzeWardrobe({userId:uid(p),items:[...items,{id:'foreign',userId:'someone-else',name:'Foreign shirt',category:'top'}],now:day});return {pass:!r.items.some(i=>i.id==='foreign'),observed:r.inventory.total};});
  await check(`${p.id}-ready`, 'laundry', p.id, 'Ready-to-wear inventory', p.items.filter(i=>!i.deleted&&i.laundryState==='clean').length, () => { const r=a();return {pass:r.inventory.ready===p.items.filter(i=>!i.deleted&&i.laundryState==='clean').length,observed:r.inventory.ready};});
  await check(`${p.id}-combinations`, 'compatibility', p.id, 'Metadata-checked combinations', 'Only owned IDs; potential combinations include temporarily unavailable pieces', () => {const r=a();const allowed=new Set(p.items.filter(i=>!i.deleted).map(i=>i.id));return {pass:r.combinations.combinations.every(c=>c.itemIds.every(id=>allowed.has(id))&&new Set(c.itemIds).size===c.itemIds.length), observed:{count:r.combinations.count,method:r.combinations.method,combinations:r.combinations.combinations.slice(0,3)}};});
  await check(`${p.id}-no-shopping`, 'shopping-boundary', p.id, 'Analyze gaps under no-shopping instruction', 'No shopping authorization inferred', () => ({pass:a().shoppingAllowed===false,observed:a().shoppingAllowed}));
  const deps={retrieveRoleCandidates:async({role})=>profileCandidates(p,role),retrieveRequiredItemCandidates:async({itemIds})=>({candidates:profileCandidates(p).filter(i=>itemIds.includes(i.itemId)),missingItemIds:itemIds.filter(id=>!profileCandidates(p).some(i=>i.itemId===id))})};
  await check(`${p.id}-retrieval`, 'retrieval', p.id, 'Retrieve complete candidate context', 'Only owned clean candidates', async()=>{const r=await retrieve(uid(p),normalize({query:'An everyday outfit'}),deps);const ids=Object.values(r.candidates).flat().map(i=>i.itemId);return {pass:ids.every(id=>p.items.some(i=>i.id===id&&!i.deleted&&i.laundryState==='clean')),observed:ids};});
  await check(`${p.id}-deleted-anchor`, 'recovery', p.id, 'Style a missing selected garment', 'Reject the missing ID before generation', async()=>{try{await retrieve(uid(p),normalize({query:'Style this',requiredItemIds:['missing-audit-item']}),deps);return{pass:false};}catch(e){return{pass:e.code==='failed-precondition',observed:e.code};}});
  const hooks={loadWardrobe:async()=>items.map(item=>({itemId:item.id,item,distance:null})),wardrobeAnalysis:{profile:async()=>p.preferences,history:async()=>[],now:()=>day},generateOutfits:deny};
  await check(`${p.id}-advisory`, 'tool-routing', p.id, 'What is missing from my wardrobe?', 'Grounded inventory; zero generation/provider requests',async()=>{const r=await runWardrobeAnalysisAgent(uid(p),{query:'What is missing from my wardrobe?'},hooks);return{pass:r.wardrobeEvidence.totalOwned===expectedOwned&&r.wardrobeEvidence.modelRequests===0&&r.wardrobeEvidence.providerRequests===0,observed:{message:r.message,evidence:r.wardrobeEvidence}};});
  const purchases=p.items.filter(i=>!i.deleted).slice(0,3).map((i,n)=>normalizePurchase({currency:n===2?'EUR':'USD',amountMinor:(n+1)*1000,confirmation:'confirmed',acquisition:'purchased',purchaseDate:'2026-11-01'},null,{ownerId:uid(p),itemId:i.id,name:i.name,brand:n===0?'North Thread':'South Thread',category:i.role,now:day,today:'2026-12-06'}));
  const financial={items,purchases,wears:[],savedOutfits:[],complete:true,hideMoney:false,wearMigrationComplete:true};
  await check(`${p.id}-financial`, 'financial', p.id, 'How much have I spent on North Thread?', purchases.length?'USD 10.00':'No matched confirmed record',()=>{const r=answerFinancialQuestion(uid(p),{query:'How much have I spent on North Thread?'},financial,day);const m=r.message.replace(/\u00a0/g,' ');return{pass:purchases.length?m.includes('USD 10.00')&&!m.includes('USD 30.00'):!m.includes('USD'),observed:m};});
  await check(`${p.id}-money-hidden`, 'privacy', p.id, 'How much is my wardrobe worth?', 'Hide monetary values',()=>{const r=answerFinancialQuestion(uid(p),{query:'How much is my wardrobe worth?'},{...financial,hideMoney:true},day);return{pass:!/[0-9]|USD|EUR/.test(r.message),observed:r.message};});
 }
 for (const [n,[q,expected]] of routing.entries()) await check(`route-${n+1}`,'tool-routing','A',q,expected,()=>{const r=wardrobeFinancialIntent(q)||wardrobeAnalysisIntent(q);return{pass:r===expected,observed:r};});
 const p=AUDIT_PROFILES[0], candidates=Object.fromEntries(['top','bottom','footwear','outerwear','accessory','one_piece'].map(role=>[role,profileCandidates(p,role)]));
 const context={candidates,retrievalPlan:plan(normalize({query:'Everyday outfit'})),diagnostics:{candidateLimitPerCategory:8,rawLimitPerCategory:24,missingRequiredRoles:[],candidateCounts:Object.fromEntries(Object.entries(candidates).map(([k,v])=>[k,v.length])),categoryQueries:{}}};
 const selected=['top','bottom','footwear'].map(role=>({itemId:candidates[role][0].itemId,role,reason:'Synthetic selection'}));
 const outfit={title:'Audit combination',vibe:'casual',occasion:'everyday',formality:'casual',items:selected,explanation:'Offline constraint specimen',stylingTips:[],missingItems:[],confidence:.8};
 for (let i=0;i<3;i++) await check(`unknown-id-${i+1}`,'hallucination','A',`Unknown ${['top','bottom','footwear'][i%3]} ID ${i}`, 'Reject an ID outside retrieved candidates',()=>{const bad={...outfit,items:selected.map((s,n)=>n===i%3?{...s,itemId:`foreign-${i}`}:s)};const r=validate([bad],context,normalize({query:'An everyday outfit'}));return{pass:!r.valid,observed:r.errors};});
 for (const item of selected) {
  await check(`avoid-${item.role}`,'constraint','A',`Exclude ${item.itemId}`,'Reject explicit avoided ID',()=>{const r=validate([outfit],context,normalize({query:'Everyday outfit',avoidItemIds:[item.itemId]}));return{pass:!r.valid,observed:r.errors};});
  const other=candidates[item.role].find(c=>c.itemId!==item.itemId);
  await check(`required-${item.role}`,'constraint','A',`Require ${other.itemId}`,'Reject missing exact required ID',()=>{const r=validate([outfit],context,normalize({query:'Everyday outfit',requiredItemIds:[other.itemId]}));return{pass:!r.valid,observed:r.errors};});
 }
 for (const [index,[name,turns]] of conversations.entries()) {
  const profile=AUDIT_PROFILES.filter(p=>['A','C','F','J'].includes(p.id))[index%4];
  let previous=outfitFor(profile), shopping;
  for (const [turn,q] of turns.entries()) await check(`conversation-${index+1}-${turn+1}`,'conversation',profile.id,q,'Preserve explicit locks/exclusions; route contextual edits',()=>{
   const r=req(q,previous);let pass, expectedMode;
   if(name==='C-shopping'&&/^(?:Find me a jacket|Show me something similar in brown)/.test(q)) {
    shopping=parseStylistShoppingIntent(q,shopping);
    pass=shopping.permitted&&shopping.targetRole==='outerwear'&&shopping.budget.currency==='USD'&&shopping.budget.categoryMinor.outerwear===9999&&(!q.includes('brown')||shopping.color==='brown');
   }
   const keep=/^Keep the (jacket|shirt|trousers)/i.exec(q), role=keep&&{jacket:'outerwear',shirt:'top',trousers:'bottom'}[keep[1].toLowerCase()];
   if(role) pass=previous.items.filter(i=>i.role===role).every(i=>r.constraints.selectedItemIds.includes(i.itemId));
   if(/Change just|except the shoes/.test(q)){const changed=/jacket/.test(q)?'outerwear':/shirt/.test(q)?'top':'footwear';pass=previous.items.every(i=>i.role===changed?r.constraints.avoidItemIds.includes(i.itemId):r.constraints.selectedItemIds.includes(i.itemId));}
   if(/Don't use anything white/.test(q))pass=r.constraints.avoidTerms.includes('white')&&!r.constraints.preferredColors.includes('white');
   if(/No white sneakers/.test(q))pass=r.constraints.avoidTerms.includes('white sneakers')&&!r.constraints.avoidTerms.includes('white')&&!r.constraints.avoidTerms.includes('sneakers');
   if(/Avoid orange clothes/.test(q))pass=r.constraints.avoidTerms.includes('orange')&&!r.constraints.preferredColors.includes('orange');
   if(/Make it warmer|Something cleaner|restaurant is indoors|Remove the sweater|walking outside/.test(q)){expectedMode='refine_outfit';pass=(pass??true)&&r.mode===expectedMode;}
   // Ambiguous product/history references are recorded as unverified, never passed by a fabricated fixture reply.
   const unverified=pass===undefined||/go back|^Under \$|^My shirt is in|Use the blue one|Actually I want|first one|third one|second one/.test(q);
   const observed={mode:r.mode,locks:r.constraints.selectedItemIds,excluded:r.constraints.avoidItemIds,terms:r.constraints.avoidTerms,selectedOutfitId:previous.outfitId,selectedItems:previous.items.map(i=>i.itemId),...(name==='C-shopping'?{shoppingIntent:shopping,selectedProductVerification:'unverified; only the parsed budget/color/role are asserted'}:{})};
   // Simulate a renderer returning an edited card with the exact locked IDs, using the same stable closet.
   if(r.mode==='refine_outfit')previous={...previous,items:previous.items.map(item=>{if(!r.constraints.avoidItemIds.includes(item.itemId))return item;const next=profile.items.find(i=>i.role===item.role&&!i.deleted&&i.laundryState==='clean'&&i.id!==item.itemId);return next?{itemId:next.id,role:next.role,name:next.name,colors:next.colors}:item;})};
   return{pass:unverified?null:pass,verification:unverified?'no specific assertion here; requires a separate generation, action or conversation-state check':'deterministic intent and card-boundary fixture',conversation:name,turn:turn+1,observed};
  });
 }
 await check('financial-context-redaction','privacy','J','Financial Q&A followed by styling','Only the styling turn survives',()=>{const r=withoutFinancialTurns([{role:'user',text:'How much have I spent on Zara?'},{role:'assistant',text:'PRIVATE_FINANCIAL_SENTINEL'},{role:'user',text:'Give me a dinner outfit'}]);return{pass:r.length===1&&r[0].text==='Give me a dinner outfit',observed:r};});
 }
 const report={kind:'offline production-helper audit',date:'2026-12-06',phase,source:baseline?'preserved pre-audit source':'current source',profileHash:hash(AUDIT_PROFILES),specificationHash:hash(specifications),profiles:AUDIT_PROFILES.map(p=>({id:p.id,label:p.label,count:p.items.length,owner:uid(p)})),networkPolicy:'all HTTP(S) and fetch transports throw; no provider or model request',counts:{total:rows.length,pass:rows.filter(r=>r.pass===true).length,fail:rows.filter(r=>r.pass===false).length,unverified:rows.filter(r=>r.pass===null).length,conversations:phase==='heldout'?0:conversations.length},rows};
 fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
 fs.writeFileSync(output.replace(/\.json$/,'.spec.json'),JSON.stringify({profileHash:report.profileHash,specifications},null,2)+'\n');
 console.log(JSON.stringify({output,...report.counts,profileHash:report.profileHash,specificationHash:report.specificationHash}));
 if(rows.some(r=>r.pass===false))process.exitCode=1;
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
