// Deterministic synthetic benchmark. No Firebase, network, credentials or user data.
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {analyzeWardrobeFinancials,normalizePurchase,clearFinancialAnalysisCache}=require('../functions/lib/shared/wardrobeFinancial');
const now=Date.parse('2026-12-05T18:00:00Z'),uid='synthetic-financial-benchmark';
const elapsed=fn=>{const start=performance.now();const result=fn();return{ms:performance.now()-start,result};};
const quantile=(rows,p)=>[...rows].sort((a,b)=>a-b)[Math.min(rows.length-1,Math.floor(rows.length*p))];
const results=[];
for(const size of [10,50,100,250,500]){
 if(global.gc)global.gc();const before=process.memoryUsage().heapUsed;
 const items=Array.from({length:size},(_,n)=>({id:`item-${n}`,userId:uid,name:`Fixture garment ${n}`,category:['top','bottom','outerwear','footwear'][n%4],seasonTags:['all season'],brand:`Brand ${n%8}`}));
 const purchases=items.map((i,n)=>normalizePurchase({acquisition:'purchased',currency:n%3===0?'INR':'USD',amountMinor:n%7===0?null:10000+n,confirmation:n%7===0?'unknown':'confirmed',purchaseDate:`2026-${String(n%11+1).padStart(2,'0')}-01`},null,{ownerId:uid,itemId:i.id,name:i.name,category:i.category,brand:i.brand,now,today:'2026-12-05'}));
 const events=Array.from({length:size*52},(_,n)=>({itemId:items[n%size].id,at:now-(n%365)*86400000,active:n%17!==0}));
 const summarization=elapsed(()=>{const counts=new Map();for(const e of events)if(e.active)counts.set(e.itemId,(counts.get(e.itemId)||0)+1);return [...counts].map(([itemId,count])=>({itemId,ownerId:uid,count}));});
 const input={uid,items,purchases,wears:summarization.result,now,complete:true,wearMigrationComplete:true};
 const cold=[],warm=[];let snapshot;
 for(let repeat=0;repeat<30;repeat++){clearFinancialAnalysisCache();const run=elapsed(()=>analyzeWardrobeFinancials(input));cold.push(run.ms);snapshot=run.result;const cached=elapsed(()=>analyzeWardrobeFinancials(input));warm.push(cached.ms);assert.equal(cached.result,snapshot);}
 for(const code of ['USD','INR']){const expected=purchases.filter(p=>p.currency===code&&p.confirmation==='confirmed').reduce((sum,p)=>sum+p.amountMinor,0);assert.equal(snapshot.currencies.find(c=>c.currency===code)?.netMinor||0,expected);}
 for(const g of snapshot.garments){assert.equal(g.wears,events.filter(e=>e.active&&e.itemId===g.itemId).length);}
 results.push({garments:size,syntheticHistoricalEvents:events.length,summarizationMs:summarization.ms,coldMedianMs:quantile(cold,.5),coldP95Ms:quantile(cold,.95),cacheMedianMs:quantile(warm,.5),cacheP95Ms:quantile(warm,.95),heapDeltaBytes:process.memoryUsage().heapUsed-before,serializedInputBytes:Buffer.byteLength(JSON.stringify(input)),calculationFirestoreReads:0,providerRequests:0,modelRequests:0});
}
console.log(JSON.stringify({method:'30 cold and warm samples; separate one-time event summarization; heap delta includes fixtures and transient allocations, not retained-memory attribution',results},null,2));
