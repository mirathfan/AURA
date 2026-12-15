// Run after npm run build in functions; optional first argument is a JSON output path.
const fs=require('fs'),{performance}=require('perf_hooks');
const {analyzeWardrobe,clearWardrobeAnalysisCache}=require('../functions/lib/shared/wardrobeAnalysis.js');
const now=Date.parse('2026-12-04T12:00:00Z'),results=[];
for(const n of [10,50,100,250,500]){
 const items=Array.from({length:n},(_,i)=>({id:'fixture-'+String(i).padStart(3,'0'),category:['top','bottom','footwear','outerwear'][i%4],name:['Cotton tee','Straight trousers','Minimal sneakers','Wool coat'][i%4],subCategory:['tee','trousers','sneakers','coat'][i%4],colors:['black'],fit:'regular',material:'cotton',pattern:'solid'}));
 const input={userId:'synthetic-performance-owner',items,now};const cold=[],warm=[];let result;
 for(let i=0;i<5;i++){clearWardrobeAnalysisCache();let start=performance.now();result=analyzeWardrobe(input);cold.push(performance.now()-start);start=performance.now();if(result!==analyzeWardrobe(input))throw Error('cache not reused');warm.push(performance.now()-start);}
 const median=x=>+x.sort((a,b)=>a-b)[2].toFixed(2);
 results.push({garments:n,coldMedianMs:median(cold),warmMedianMs:median(warm),evaluated:result.combinations.evaluated,validated:result.combinations.count,method:result.combinations.method,providerRequests:0,modelRequests:0,firestoreReadsInEngine:0});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({runtime:process.version,environment:'local Node; not native-device timings',samplesPerSize:5,results},null,2));console.log(JSON.stringify(results,null,2));
