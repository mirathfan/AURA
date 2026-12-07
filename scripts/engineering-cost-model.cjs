#!/usr/bin/env node
// Planning model. All usage, token counts, durations and hit ratios are explicit assumptions.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const configPath=process.argv[2]||'docs/qa/engineering-audit-2026-12-06/evidence/cost-inputs.json';
const outputPath=process.argv[3]||'docs/qa/engineering-audit-2026-12-06/evidence/cost-projections.json';
const c=JSON.parse(fs.readFileSync(configPath)),p=c.prices,a=c.actions;
for(const [k,v]of Object.entries(p))if(typeof v==='number')assert(Number.isFinite(v)&&v>=0,k);
const text=(i,o,model='mini')=>(i*p[model+'InputPerMillion']+o*p[model+'OutputPerMillion'])/1e6;
const actionCosts={
 styling:text(a.styling.inputTokens,a.styling.outputTokens)*a.styling.meanCalls+a.styling.embeddingTokens*p.embeddingPerMillion/1e6,
 photo:text(a.photo.inputTokens,a.photo.outputTokens)*a.photo.meanCalls+a.photo.embeddingTokens*p.embeddingPerMillion/1e6,
 textChat:text(a.textChat.inputTokens,a.textChat.outputTokens,'flagship')*a.textChat.meanCalls,
 search:p.channel3Credit*(1-a.search.cacheHitRate),visual:p.channel3Credit*(1-a.visual.cacheHitRate),
 productImport:p.channel3Credit*(1-a.productImport.cacheHitRate)+a.productImport.retailerAiFallbackFraction*text(a.productImport.inputTokens,a.productImport.outputTokens)*2,
 voice:(a.voice.audioInputTokens*p.audioInputPerMillion+a.voice.outputTokens*p.audioOutputPerMillion)/1e6,
 saveOutfit:a.saveOutfit.embeddingTokens*p.embeddingPerMillion/1e6,
 financial:0,wardrobeInsights:0,manualItem:0,backgroundRemoval:0,aiPhotoPolishing:0,
};
const scenarios=[];
for(const users of c.userCounts)for(const [name,u]of Object.entries(c.usage)){
 const monthly={};for(const [action,cost]of Object.entries(actionCosts))monthly[action]=users*30*(u.actionsPerDay[action]||0)*cost;
 const grossProvider=Object.values(monthly).reduce((n,v)=>n+v,0);
 const credits=users*30*((u.actionsPerDay.search||0)*(1-a.search.cacheHitRate)+(u.actionsPerDay.visual||0)*(1-a.visual.cacheHitRate)+(u.actionsPerDay.productImport||0)*(1-a.productImport.cacheHitRate));
 const readsDay=users*u.firestoreReadsPerDay,writesDay=users*u.firestoreWritesPerDay,deletesDay=users*u.firestoreDeletesPerDay;
 const firebase={reads:Math.max(0,readsDay-50000)*30*p.readPer100k/1e5,writes:Math.max(0,writesDay-20000)*30*p.writePer100k/1e5,deletes:Math.max(0,deletesDay-20000)*30*p.deletePer100k/1e5,
   computeCpu:Math.max(0,users*30*u.vcpuSecondsPerDay-180000)*p.vcpuSecond,computeMemory:Math.max(0,users*30*u.gibSecondsPerDay-360000)*p.gibSecond,
   invocations:Math.max(0,users*30*u.functionCallsPerDay-2e6)*p.invocationPerMillion/1e6,
   storedImages:Math.max(0,users*u.storedImageGB-5)*p.storageGBMonth,
   imageEgress:Math.max(0,users*u.imageEgressGBPerDay-1)*30*p.storageEgressGB,
   storageUploadOps:Math.max(0,users*u.storageUploadsPerDay-20000)*30*p.storageUploadPer10k/10000,
   storageDownloadOps:Math.max(0,users*u.storageDownloadsPerDay-50000)*30*p.storageDownloadPer10k/10000,
   firestoreStored:Math.max(0,users*u.firestoreStoredGiB-1)*p.firestoreGiBMonth,
   ancillary:c.fixedMonthlyAllowance,
 };
 const providerAfterFree=grossProvider-Math.min(credits,p.channel3FreeMonthlyCredits)*p.channel3Credit;
 const total=providerAfterFree+Object.values(firebase).reduce((n,v)=>n+v,0);
 scenarios.push({activeUsers:users,usage:name,monthlyByProviderAction:monthly,monthlyChannel3Credits:credits,monthlyProviderAfterFree:providerAfterFree,monthlyInfrastructure:firebase,estimatedMonthlyUSD:total,estimatedDailyUSD:total/30,estimatedPerActiveUserMonthlyUSD:total/users});
}
const maxStyle=text(a.styling.maximumInputTokens,8192)*4+21*a.styling.maximumEmbeddingTokens*p.embeddingPerMillion/1e6;
const out={date:c.date,kind:'Projected planning estimates, not measured invoices',assumptions:c.assumptions,actionCostsUSD:actionCosts,scenarios,
 worstCase:{scope:'One styling endpoint only; does not bound all endpoints, users, functions or input-token size globally',assumedMaxStyleUSD:maxStyle,perUser40RequestsDailyUSD:maxStyle*40,perUser30DaysUSD:maxStyle*40*30,noGlobalOpenAIHardDollarCap:true},sources:c.sources};
fs.mkdirSync(path.dirname(outputPath),{recursive:true});fs.writeFileSync(outputPath,JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({actionCostsUSD:actionCosts,scenarios:scenarios.map(s=>({users:s.activeUsers,usage:s.usage,monthlyUSD:+s.estimatedMonthlyUSD.toFixed(2)}))},null,2));
