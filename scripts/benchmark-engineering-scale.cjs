#!/usr/bin/env node
// Local synthetic Node/emulator measurements; never native-device or cloud-capacity claims.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { performance } = require('node:perf_hooks'), { createRequire } = require('node:module');
assert.equal(process.env.GCLOUD_PROJECT, 'demo-aura-local');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18899');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19298');
const req = createRequire(path.resolve(__dirname, '../functions/package.json'));
const { initializeApp, deleteApp } = req('firebase-admin/app'), { getFirestore } = req('firebase-admin/firestore');
const app = initializeApp({ projectId: 'demo-aura-local' }), db = getFirestore();
const { analyzeWardrobe, clearWardrobeAnalysisCache } = require('../functions/lib/shared/wardrobeAnalysis');
const { analyzeWardrobeFinancials, clearFinancialAnalysisCache } = require('../functions/lib/shared/wardrobeFinancial');
const { loadWardrobeForRetrieval } = require('../functions/lib/functions/src/ai/wardrobeIntelligence/hybridRetrieval');
const destination = path.resolve(process.argv[2] || 'docs/qa/engineering-audit-2026-12-06/evidence/scale.json');
const rows = [], now = Date.parse('2026-12-06T12:00:00Z');
const q = (a, p) => [...a].sort((x,y) => x-y)[Math.min(a.length-1, Math.floor(a.length*p))];
const measure = fn => { const start=performance.now(), result=fn();return { ms:performance.now()-start, result }; };
(async () => {
  for (const size of [0,10,50,100,250,500,1000]) {
    const uid=`engineering-audit-n${size}`, start=performance.now();
    const snapshot=await db.collection(`users/${uid}/items`).limit(1001).get();
    const fetchMs=performance.now()-start;assert.equal(snapshot.size,size);
    const items=snapshot.docs.map(doc=>({...doc.data(),id:doc.id}));
    const input={ userId:uid, items, now, inventoryComplete:true };
    const analysis=[], cached=[], financial=[], search=[], sort=[];let result;
    global.gc?.();const before=process.memoryUsage();
    for(let n=0;n<15;n++){
      clearWardrobeAnalysisCache();let m=measure(()=>analyzeWardrobe(input));analysis.push(m.ms);result=m.result;
      m=measure(()=>analyzeWardrobe(input));assert.equal(m.result,result);cached.push(m.ms);
      clearFinancialAnalysisCache();m=measure(()=>analyzeWardrobeFinancials({uid,items,purchases:[],wears:[],now,complete:true,wearMigrationComplete:true}));financial.push(m.ms);
      search.push(measure(()=>items.filter(i=>`${i.name} ${i.brand} ${i.category} ${i.colors}`.toLowerCase().includes('black'))).ms);
      sort.push(measure(()=>[...items].sort((a,b)=>a.name.localeCompare(b.name))).ms);
    }
    let retrieval;const t=performance.now();
    try { const records=await loadWardrobeForRetrieval(uid);retrieval={ status:'ready', count:records.length };assert.equal(records.length,size); }
    catch(error){assert.equal(size,1000);assert.equal(error.code,'failed-precondition');retrieval={status:error.code,documentedLimit:500};}
    retrieval.ms=performance.now()-t;
    const after=process.memoryUsage();
    const summary=a=>({medianMs:q(a,.5),p95Ms:q(a,.95)});
    rows.push({garments:size,firestoreFetchMs:fetchMs,returnedDocuments:snapshot.size,serializedBytes:Buffer.byteLength(JSON.stringify(items)),retrieval,
      wardrobe:summary(analysis),warmCache:summary(cached),financial:summary(financial),filter:summary(search),sort:summary(sort),
      combinationsEvaluated:result.combinations.evaluated,heapDeltaBytes:after.heapUsed-before.heapUsed,rssBytes:after.rss});
  }
  fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,JSON.stringify({runtime:process.version,samplesPerSize:15,
    environment:'Local Node and Firebase emulator. Heap delta includes temporary allocations; no retained-memory or physical-device claim.',providerRequests:0,rows},null,2)+'\n');
  console.log(JSON.stringify(rows.map(r=>({garments:r.garments,wardrobe:r.wardrobe,fetchMs:r.firestoreFetchMs,retrieval:r.retrieval.status}))));
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{await db.terminate();await deleteApp(app);});
