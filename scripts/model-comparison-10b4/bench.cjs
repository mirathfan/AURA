// Run from the candidate root after building Functions. No network or Firebase access.
const fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),assert=require("node:assert/strict");
require("node:net").Socket.prototype.connect=function(){throw Error("offline evaluator")};
global.fetch=async()=>{throw Error("offline evaluator")};
const root=process.cwd(),load=file=>require(path.resolve(root,file)),ts=load("node_modules/typescript");
const resolve=Module._resolveFilename;
Module._resolveFilename=function(id,...rest){return resolve.call(this,id.startsWith("@/")?path.resolve(root,id.slice(2)):id,...rest)};
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const ai=f=>load("functions/lib/functions/src/ai/wardrobeIntelligence/"+f+".js");
const actions=load("src/lib/auraAgentActions.ts"),conversation=load("src/lib/auraConversationContext.ts"),display=load("src/lib/auraAgentDisplay.ts");
const {normalizeOutfitGenerationInput,buildOutfitRetrievalPlan}=ai("outfitContext");
const {generateValidatedOutfitsFromContext}=ai("outfitGeneration");
const Ajv=load("functions/node_modules/ajv");
const data=JSON.parse(fs.readFileSync(0,"utf8"));
const {spec:x,history=[],raw}=data;
const profiles=load("docs/qa/live-intelligence-10b-2026-12-07/evidence/frozen-plan.json").profiles;
const p=profiles.find(a=>a.id===x.profile);
if(x.profile==="I"){
 const jacket=p.items.find(i=>i.id==="i-brown-leather");
 p.items.push({...jacket,id:"i-red-jacket",name:"Red relaxed cotton jacket",material:"cotton",colors:["red"],laundryState:"clean",status:"AVAILABLE"});
 p.preferences.avoidedColors.push("red");
}
const pref=p.preferences;
const preferences={wardrobeMode:pref.wardrobeMode,styleAesthetics:pref.styleAesthetics,preferredFit:pref.preferredFit,fitPreferences:pref.fitPreferences,favoriteColors:pref.favoriteColors,avoidedColors:pref.avoidedColors,accessoryPreferences:pref.accessoryPreferences,...x.preferences};
const roles=["top","bottom","footwear","outerwear","accessory","one_piece"];
const fromItem=g=>({itemId:g.id,name:g.name,role:g.role,canonicalRole:g.role,allowedRole:g.role,sourceRole:g.role,sourceCategory:g.role,sourceAiMetadataCategory:g.role,category:g.role,subcategory:g.subcategory,brand:g.brand,colors:g.colors,score:.8,vectorScore:.8,finalScore:.8,reason:"Eligible owned item",imageUrl:null,aiMetadata:Object.fromEntries(["category","subcategory","styleTags","occasionTags","material","warmth","seasonTags","weatherTags","fit","formality","pattern"].map(k=>[k,k==="category"?g.role:g[k]])),status:"AVAILABLE",laundryState:g.laundryState,daysSinceWorn:g.daysSinceWorn});
const candidates=Object.fromEntries(roles.map(role=>[role,p.items.filter(g=>g.role===role && g.laundryState!=="in_laundry" && g.status==="AVAILABLE" && !(x.remove||[]).includes(g.id)).sort((a,b)=>x.id==="J"?(b.daysSinceWorn??0)-(a.daysSinceWorn??0):0).slice(0,x.id==="J"?6:12).map(fromItem)]));
const makeContext=input=>({candidates,retrievalPlan:buildOutfitRetrievalPlan(input),userPreferences:preferences,diagnostics:{missingRequiredRoles:candidates.footwear.length?[]:["footwear"],candidateCounts:Object.fromEntries(roles.map(k=>[k,candidates[k].length]))}});
const result={id:x.id,profile:p.id,profileSize:p.items.length,preferences,candidateIds:Object.values(candidates).flat().map(i=>i.itemId),query:x.query};
const started=performance.now();
const client={responses:{create:async body=>{
 if(result.body){result.repairRequested=true;throw Error("No additional model request authorized for this turn");}
 const {model,...request}=body;result.body=request;
 result.prepareMs=performance.now()-started;
 if(!raw)throw Error("capture");
 result.preValidation=performance.now();
 try{const ajv=new Ajv({strict:false});result.schemaOK=ajv.validate(body.text.format.schema,JSON.parse(raw));}catch{result.schemaOK=false;}
 return {output_text:raw};
}}};
const cleanOut=a=>({mode:a.mode,message:a.message,visible:display.getAgentDisplayMessage(a),outfits:a.outfits||[],intent:a.intent,requestedCount:a.requestedCount});
async function main(){
 const weatherContext={tempF:x.temp,condition:x.condition||"clear",forDate:"2026-12-07"};
 const last=history.at(-1)?.out, selected=last?.outfits?.[0],batches=history.map(h=>h.out).filter(a=>a?.outfits?.length);
 if(x.local){
  const action=actions.resolveLocalOutfitAction(x.query,last,selected,batches);
  if(action?.response)result.out=cleanOut(action.response);
  else result.failure=action?.clarification||"unresolved local operation";
  return;
 }
 const prior=history.flatMap((h,i)=>[{type:"user",id:"q"+i,text:h.query},{type:"assistant",id:"a"+i,text:h.out?.visible||"",agentResponse:h.out}]);
 const ref=actions.resolveReferencedOutfit(x.query,last,selected,batches)??selected;
 const context=conversation.buildAuraAgentConversationContext(prior,{selectedOutfit:ref});
 const request=actions.buildAuraAgentInitialRequest({prompt:x.query,chatIntent:history.length?"MODIFY_OUTFIT":"GENERATE_OUTFIT",previousAgentOutfit:ref,displayedOutfits:last?.outfits,conversationContext:context});
 Object.assign(request,{count:x.count||1,weatherContext,localDate:"2026-12-07",useStyleMemory:false,includeDiagnostics:true});
 if(x.track==="B"||x.id==="I"){
  if(x.needsPrior&&!selected){result.failure="previous result unavailable";return;}
  const response=await ai("agentCallables").handleRunAuraStylingAgent("synthetic-eval",request,{
   retrieveStyleMemory:async()=>null,loadUserPreferences:async()=>preferences,
   retrieveOutfitContext:async(uid,input)=>makeContext(input),
   generateOutfits:async({input,context})=>{
    const o=await generateValidatedOutfitsFromContext(input,context,{client});result.repaired=o.repaired;return o;
   }});
  result.out=cleanOut(response);return;
 }
 const input=normalizeOutfitGenerationInput({...request,query:x.query+(x.context?" Current context: "+x.context:""),userText:x.query,occasion:x.occasion,formality:x.formality,requiredItemIds:x.required||[],avoidItemIds:x.avoid||[],weather:x.condition,weatherContext});
 const ctx=makeContext(input);
 const o=await generateValidatedOutfitsFromContext(input,ctx,{client});
 result.repaired=o.repaired;
 const intent=ai("agentIntent").classifyAuraStylingAgentIntent(request);
 const response=ai("agentResponse").buildAgentResponse({request,intent,input,context:ctx,...o,diagnostics:{warnings:[],nodes:[]}});
 result.out=cleanOut(response);
}
main().catch(err=>{if(!result.body||raw)result.failure=String(err.message).slice(0,180)}).finally(()=>{
 if(result.preValidation){result.validationMs=performance.now()-result.preValidation;delete result.preValidation;}
 if(result.out && !result.body)result.localMs=performance.now()-started;
 process.stdout.write("\nRESULT "+JSON.stringify(result)+"\n");
});
