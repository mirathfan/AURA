// No SDK client and no transport: reconstruct prompts from preserved synthetic candidates.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
global.fetch=()=>{throw Error('Offline measurement forbids network');};
const root=path.resolve(__dirname,'..');
const {buildOutfitGenerationUserPrompt,buildOutfitGenerationDeveloperPrompt}=require('../functions/lib/functions/src/ai/wardrobeIntelligence/outfitPrompt');
const {normalizeOutfitGenerationInput}=require('../functions/lib/functions/src/ai/wardrobeIntelligence/outfitContext');
const dir=path.join(root,'docs/qa/live-intelligence-10b-2026-12-07/evidence/model-evidence');
const rows=[];
const content=x=>typeof x==='string'?x:(x??[]).map(v=>v.text??'').join('\n');
const bytes=x=>Buffer.byteLength(typeof x==='string'?x:JSON.stringify(x));
for(let attempt=1;attempt<=17;attempt++){
 const original=JSON.parse(fs.readFileSync(path.join(dir,`attempt-${attempt}-request.json`))).body;
 const user=original.input.find(m=>m.role==='user');let data;
 try{data=JSON.parse(content(user.content));}catch{continue;}
 if(!data.candidatesByRole)continue;
 const candidates=Object.fromEntries(Object.entries(data.candidatesByRole).map(([role,items])=>[role,items.map(item=>({...item,canonicalRole:role,aiMetadata:{...item},laundryState:item.inLaundry?'in_laundry':'clean',wearCountSinceWash:item.wornSinceWash||0}))]));
 const temp=/(-?\d+)\s*°?F/.exec(data.weatherNow??'');
 const input=normalizeOutfitGenerationInput({query:data.userQuery,count:data.requestedOutfitCount,occasion:data.occasion,formality:data.formality,weather:data.weather,...(temp?{weatherContext:{tempF:Number(temp[1])}}:{}),requiredItemIds:data.hardConstraints.requiredItemIds,avoidItemIds:data.hardConstraints.avoidItemIds,avoidTerms:data.hardConstraints.avoidTerms});
 const context={candidates,retrievalPlan:data.retrievalPlan,userPreferences:data.userPreferences,styleMemory:data.styleMemory?{...data.styleMemory,positiveMemories:data.styleMemory.positiveMemories.map(text=>({text:text.replace(/^User tends to like: /,'')})),negativeMemories:data.styleMemory.negativeMemories.map(text=>({text:text.replace(/^Avoid: /,'')}))}:undefined,diagnostics:{}};
 const start=performance.now();let next;
 for(let repeat=0;repeat<200;repeat++)next=buildOutfitGenerationUserPrompt(input,context);
 const averageMs=(performance.now()-start)/200;const parsed=JSON.parse(next);
 const ids=value=>Object.fromEntries(Object.entries(value).map(([role,items])=>[role,items.map(item=>item.itemId)]));
 assert.deepEqual(ids(parsed.candidatesByRole),ids(data.candidatesByRole));
 for(const role of Object.keys(data.candidatesByRole))for(let i=0;i<data.candidatesByRole[role].length;i++){
  const before=data.candidatesByRole[role][i],after=parsed.candidatesByRole[role][i];
  for(const field of ['name','fit','material','warmth','colors','allowedRole'])assert.deepEqual(after[field],before[field]);
 }
 const body={...original,input:original.input.map(m=>m.role==='user'?{...m,content:[{type:'input_text',text:next}]}:m.role==='developer'?{...m,content:buildOutfitGenerationDeveloperPrompt()}:m)};
 rows.push({attempt,beforeUserBytes:bytes(content(user.content)),afterUserBytes:bytes(next),beforeRequestBytes:bytes(original),afterRequestBytes:bytes(body),beforeRoughInputTokens:Math.ceil(original.input.reduce((n,m)=>n+bytes(content(m.content)),0)/4),afterRoughInputTokens:Math.ceil(body.input.reduce((n,m)=>n+bytes(content(m.content)),0)/4),candidateCounts:Object.fromEntries(Object.entries(candidates).map(([role,items])=>[role,items.length])),candidateFactsAndIdsPreserved:true,promptBuildAverageMs:averageMs});
}
const sum=key=>rows.reduce((n,row)=>n+row[key],0);
const result={measurement:'Current production prompt builder; same preserved candidate lists and factual fields; context reconstruction is not full historical conversation replay',networkRequests:0,iterationsPerRow:200,tokenEstimate:'UTF-8 input bytes / 4, rounded up; not tokenizer counts or billable usage',rows,totals:{beforeRequestBytes:sum('beforeRequestBytes'),afterRequestBytes:sum('afterRequestBytes'),beforeRoughInputTokens:sum('beforeRoughInputTokens'),afterRoughInputTokens:sum('afterRoughInputTokens')},limitations:['Candidate sets held fixed; ranking and newly inherited conversation context can change real request size.','Microbenchmark excludes Firebase, authentication, native rendering and live model time.']};
const out=process.argv[2];if(out)fs.writeFileSync(out,JSON.stringify(result,null,2));
console.log(JSON.stringify({rows:rows.length,...result.totals,networkRequests:0}));
