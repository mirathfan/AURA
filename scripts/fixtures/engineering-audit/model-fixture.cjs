require('./provider-fixture.cjs');
const path=require('node:path'),root=process.env.AURA_ENGINEERING_QA_DIR||'/tmp/aura-engineering-audit-2026-12-06';
const fs=require('node:fs');const prior=global.fetch;
const log=(kind,data={})=>fs.appendFileSync(path.join(root,'provider-events.jsonl'),JSON.stringify({kind,...data,at:Date.now()})+'\n');
const json=body=>new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json'}});
global.fetch=async(input,init={})=>{
 const u=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(u.hostname!=='api.openai.com')return prior(input,init);
 const body=JSON.parse(typeof init.body==='string'?init.body:input instanceof Request?await input.clone().text():'{}');
 if(u.pathname.endsWith('/embeddings')){const entries=Array.isArray(body.input)?body.input:[body.input];log('embedding_fixture',{count:entries.length,liveRequests:0});return json({object:'list',data:entries.map((_,i)=>({object:'embedding',index:i,embedding:Array(body.dimensions||2048).fill(0.01)})),model:body.model,usage:{prompt_tokens:0,total_tokens:0}});}
 if(!u.pathname.endsWith('/responses')){log('blocked_model_route',{path:u.pathname});return new Response('{}',{status:503});}
 let fault;try{fault=JSON.parse(fs.readFileSync(path.join(root,'fail-model'),'utf8'));}catch{}
 if(fault){log('model_failure_fixture',{mode:fault.mode,status:fault.status});
  if(fault.delayMs)await new Promise((resolve,reject)=>{const timer=setTimeout(resolve,Math.min(65000,fault.delayMs));const signal=init.signal||(input instanceof Request?input.signal:null);signal?.addEventListener('abort',()=>{clearTimeout(timer);reject(new DOMException('Aborted','AbortError'));},{once:true});});
  if(fault.status)return new Response(JSON.stringify({error:{message:'Offline simulated provider error'}}),{status:fault.status,headers:{'content-type':'application/json'}});
  if(fault.mode==='invalid')return json({id:'resp_fixture',object:'response',status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'not valid outfit JSON',annotations:[]}]}]});
 }

 const user=body.input?.find(m=>m.role==='user');const content=typeof user?.content==='string'?user.content:user?.content?.find(p=>p.type==='input_text')?.text;
 let p;try{p=JSON.parse((content||'{}').split('\n\nRepair instruction:')[0]);}catch{}
 if(!p?.candidatesByRole){log('blocked_unrecognized_model_prompt',{model:body.model});return new Response('{}',{status:503});}
 const h=p.hardConstraints||{}, all=Object.values(p.candidatesByRole).flat(), required=(h.requiredItemIds||[]).map(id=>all.find(c=>c.itemId===id)).filter(Boolean), excluded=new Set(h.avoidItemIds||[]);
 const count=Math.min(8,p.batchAlternatives?.draftCount||p.requestedOutfitCount||1), outfits=[];
 for(let n=0;n<count;n++){
  const chosen=[...required];
  for(const role of ['top','bottom','footwear','outerwear']){
   if(chosen.some(c=>c.allowedRole===role))continue;
   let choices=(p.candidatesByRole[role]||[]).filter(c=>!excluded.has(c.itemId));
   choices=choices.filter(c=>!(h.avoidTerms||[]).some(term=>term.split(' ').every(t=>JSON.stringify(c).toLowerCase().includes(t.replace(/s$/,'')))));
   if(role==='outerwear'&&h.warmLayerItemIds?.length)choices=choices.filter(c=>h.warmLayerItemIds.includes(c.itemId));
   // A deterministic transport specimen, not a fashion or personalization oracle.
   if(choices.length)chosen.push(choices[n%choices.length]);
  }
  outfits.push({title:'Offline audit look '+(n+1),vibe:'Synthetic wardrobe check',occasion:p.occasion||p.retrievalPlan?.intent?.occasion||'everyday',formality:['casual','smart_casual','formal'].includes(p.formality)?p.formality:'casual',items:chosen.map(c=>({itemId:c.itemId,role:c.allowedRole,reason:'Selected by the offline QA fixture.'})),explanation:'Offline fixture: verify the displayed owned garments and editing controls.',stylingTips:['Offline fixture — not a live stylist judgment.'],missingItems:[],confidence:.8});
 }
 const payload=JSON.stringify({stylistMessage:'Offline QA fixture. These cards verify the local app flow.',outfits});
 log('generation_fixture',{model:body.model,count,requested:p.requestedOutfitCount,inputBytes:Buffer.byteLength(content),requiredIds:h.requiredItemIds,avoidIds:h.avoidItemIds,liveRequests:0});
 return json({id:'resp_audit_fixture',object:'response',status:'completed',model:body.model,output:[{type:'message',id:'msg_fixture',role:'assistant',status:'completed',content:[{type:'output_text',text:payload,annotations:[]}]}],usage:{input_tokens:0,output_tokens:0,total_tokens:0}});
};
