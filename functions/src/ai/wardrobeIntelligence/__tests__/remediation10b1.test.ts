import fs from "node:fs";
import path from "node:path";
import { groundOutfitSurface, groundLegacyAuraResponse, groundOutfitText } from "../../../../../shared/auraGrounding";
import { reduceAuraSessionContext } from "../../../../../shared/auraConversationState";
import { classifyIntentNode, retrieveOutfitContextNode } from "../agentNodes";
import { normalizeOutfitGenerationInput, buildOutfitRetrievalPlan, excludeLaundryCandidates } from "../outfitContext";
import { buildValidatedOutfitResponse, validateGeneratedOutfits, warmLayerItemIds, scoreGeneratedOutfit } from "../outfitValidation";
import { buildOutfitGenerationUserPrompt } from "../outfitPrompt";
import { classifyAuraStylingAgentIntent } from "../agentIntent";
import type { OutfitCandidate, OutfitGenerationContext, GeneratedOutfit } from "../outfitTypes";
import type { AuraStylingAgentState } from "../agentTypes";
import {normalizeClosetItemMetadata} from "../metadata";
jest.mock("../metrics",()=>({safeRecordAuraMetricEvent:jest.fn(async()=>undefined)}));
const evidence=path.resolve(__dirname,"../../../../../docs/qa/live-intelligence-10b-2026-12-07/evidence");
const read=(file:string)=>JSON.parse(fs.readFileSync(path.join(evidence,file),"utf8"));
const profiles=read("frozen-plan.json").profiles as any[];
const reviews=read("fashion-review.json").outfits as any[];
function candidate(g:any):OutfitCandidate{return {...g,itemId:g.id,category:g.role,canonicalRole:g.role,allowedRole:g.role,score:.5,vectorScore:.5,finalScore:.5,reason:"Fixture",imageUrl:null,aiMetadata:{...g},embeddingTextPreview:null,status:g.laundryState==="in_laundry"?"IN_LAUNDRY":"AVAILABLE"};}
function context(p:any):OutfitGenerationContext{const candidates:any=Object.fromEntries(["top","bottom","footwear","outerwear","accessory","one_piece"].map(r=>[r,p.items.filter((g:any)=>g.role===r).map(candidate)]));const filtered=excludeLaundryCandidates(candidates,[]).buckets;return {candidates:filtered,retrievalPlan:buildOutfitRetrievalPlan(normalizeOutfitGenerationInput({query:"An everyday outfit"})),diagnostics:{candidateCounts:Object.fromEntries(Object.entries(filtered).map(([k,v])=>[k,(v as any[]).length])) as any,candidateLimitPerCategory:100,rawLimitPerCategory:100,missingRequiredRoles:[],categoryQueries:{} as any}};}
function draft(c:OutfitGenerationContext):GeneratedOutfit{return {title:"Everyday",vibe:"relaxed",occasion:"everyday",formality:"casual",items:["top","bottom","footwear"].flatMap(r=>((c.candidates as any)[r][0]?[{itemId:(c.candidates as any)[r][0].itemId,role:r,reason:"Coordinated"}]:[])) as any,explanation:"A relaxed combination.",stylingTips:[],missingItems:[],confidence:.8};}
it.each(reviews.map(o=>[o.key,o]) as [string,any][])("preserved output %s: exact IDs survive grounding; technical claims do not",(_,review)=>{
 const raw=read(`model-evidence/attempt-${review.attempt}-response.json`).result;
 const parsed=JSON.parse(raw.output.flatMap((x:any)=>x.content??[]).map((x:any)=>x.text??"").join(""));
 const p=profiles.find(p=>p.id===review.profile),candidates=p.items.map(candidate);
 const original=parsed.outfits?.find((o:any)=>o.title===review.title) ?? parsed.outfits?.[0] ?? parsed.look;
 const legacy=!parsed.outfits;
 const merged=legacy?original:{...original,items:original.items.map((i:any)=>({...candidates.find((g:any)=>g.itemId===i.itemId),...i}))};
 const query=/^(D|retest-D)/.test(review.key)?"snow 17°F 30 minutes outdoors":review.key==="holdout-rain"?"rain 40 minute walk":"dinner";
 const result:any=groundOutfitSurface(merged,{candidates,query});
 expect((result.items??result.pieces).map((i:any)=>i.itemId)).toEqual(review.selectedGarmentIds);
 const surface=JSON.stringify({title:result.title??result.lookTitle,explanation:result.explanation??result.shortExplanation,tips:result.stylingTips,reasons:result.items?.map((i:any)=>i.reason)});
 expect(surface).not.toMatch(/Snow-ready|warm enough|safest|real snow protection/);
 if(/snow|rain/.test(query))expect(result.explanation??result.shortExplanation).toContain("not verified");
 if(legacy)expect((groundLegacyAuraResponse(parsed,candidates,query) as any).reply).not.toMatch(/shell handles the rain|easy for 40 minutes/);
 else expect(groundOutfitText(parsed.stylistMessage,result.items,{candidates})).not.toMatch(/safest|real snow protection|properly warm/);
});
it.each(profiles.map(p=>[p.id,p]) as [string,any][])("profile %s: completeness, laundry and foreign ownership boundaries",(id,p)=>{
 const c=context(p),o=draft(c),input=normalizeOutfitGenerationInput({query:"An everyday outfit"});
 expect(validateGeneratedOutfits([o],c,input).valid).toBe(!["D","F"].includes(id));
 expect(validateGeneratedOutfits([{...o,items:[...o.items,{itemId:"foreign-secret",role:"accessory",reason:""}]}],c,input).errors.join(" ")).toContain("hallucinated itemId");
 expect(Object.values(c.candidates).flat().some(i=>i.laundryState==="in_laundry")).toBe(false);
});
it("36°F dinner requires a warm layer even without the word walk",()=>{const c=context(profiles[0]),input=normalizeOutfitGenerationInput({query:"Dinner tonight",weatherContext:{tempF:36}});expect(warmLayerItemIds(input,c)).toContain("a-black-puffer");expect(warmLayerItemIds(input,c)).not.toContain("a-faux-leather");expect(validateGeneratedOutfits([draft(c)],c,input).errors.join(" ")).toContain("warm layer");});
it("mild weather has no forced coat",()=>expect(warmLayerItemIds(normalizeOutfitGenerationInput({query:"Dinner",weatherContext:{tempF:68}}),context(profiles[0]))).toBeNull());
it("accessory-only change is not a second alternative",()=>{const c=context(profiles[0]),a=draft(c),b={...a,items:[...a.items,{itemId:c.candidates.accessory[0].itemId,role:"accessory" as const,reason:"Watch"}]};expect(buildValidatedOutfitResponse([a,b],c,normalizeOutfitGenerationInput({query:"Two options",count:2}))).toHaveLength(1);});
it("recent suggestion penalty respects locks and is bounded",()=>{const c=context(profiles[0]),o=draft(c),input=normalizeOutfitGenerationInput({query:"Another option"}),ids=o.items.map(i=>i.itemId);const ordinary=scoreGeneratedOutfit(o,c,input).total;expect(ordinary-scoreGeneratedOutfit(o,c,{...input,recentItemIds:ids}).total).toBeCloseTo(.04,2);expect(scoreGeneratedOutfit(o,c,{...input,recentItemIds:ids,requiredItemIds:ids}).total).toBe(ordinary);});
it("compact prompt keeps factual candidates and locks without redundant retrieval plan",()=>{const c=context(profiles[0]),input=normalizeOutfitGenerationInput({query:"Dinner",requiredItemIds:["a-scarf"]}),prompt=buildOutfitGenerationUserPrompt(input,c),data=JSON.parse(prompt);expect(data.hardConstraints.requiredItemIds).toEqual(["a-scarf"]);expect(data.candidatesByRole.footwear[0].material).toBeTruthy();expect(data.retrievalPlan).toBeUndefined();expect(prompt.length).toBeLessThan(JSON.stringify(data,null,2).length*.85);});
it("active dinner and temperature survive classification and retrieval",async()=>{const session=reduceAuraSessionContext(null,"Dinner in Chicago tonight at 36°F. Classy and relaxed.");const start={uid:"synthetic",request:{query:"Make it a little more streetwear.",conversationContext:{session,recentTurns:[],priorOutfitRefs:[],selectedItemIds:[],feedbackSignals:[]}},diagnostics:{warnings:[],nodeTimings:[]}} as unknown as AuraStylingAgentState;const classified=await classifyIntentNode(start,{});expect(classified.intent?.constraints.occasion).toBe("dinner");let actual:any;await retrieveOutfitContextNode(classified,{retrieveOutfitContext:async(_,input)=>{actual=input;return context(profiles[0]);},loadUserPreferences:async()=>null});expect(actual.weatherContext.tempF).toBe(36);expect(actual.occasion).toBe("dinner");expect(actual.query).toContain("streetwear");});
it("only jacket locks all other exact pieces including accessory",()=>{const items=[...draft(context(profiles[0])).items,{itemId:"a-faux-leather",role:"outerwear"},{itemId:"a-scarf",role:"accessory"}];const intent=classifyAuraStylingAgentIntent({query:"Change only the jacket.",previousOutfit:{items}});expect(intent.constraints.selectedItemIds.sort()).toEqual(items.filter(i=>i.role!=="outerwear").map(i=>i.itemId).sort());expect(intent.constraints.avoidItemIds).toContain("a-faux-leather");});
it("explicit current fit survives a palette exception",async()=>{const s={uid:"synthetic",request:{query:"Ignore my usual palette; wear orange and keep it relaxed.",conversationContext:{session:reduceAuraSessionContext(null,"Ignore my usual palette; wear orange and keep it relaxed."),recentTurns:[],priorOutfitRefs:[],selectedItemIds:[],feedbackSignals:[]}},diagnostics:{warnings:[],nodeTimings:[]}} as unknown as AuraStylingAgentState;const classified=await classifyIntentNode(s,{});const result=await retrieveOutfitContextNode(classified,{retrieveOutfitContext:async()=>context(profiles[8]),loadUserPreferences:async()=>({preferredFit:"slim",avoidedColors:["orange"]})});expect(result.context?.userPreferences?.preferredFit).toBe("relaxed");expect(result.context?.userPreferences?.avoidedColors).toBeUndefined();});
it("recorded numeric warmth survives indexing instead of being inferred from jacket", () => {
  expect(normalizeClosetItemMetadata({name:"Faux leather jacket",category:"outerwear",warmth:2,weatherTags:["winter"]}).warmth).toBe(2);
  expect(normalizeClosetItemMetadata({name:"Rain shell jacket",category:"outerwear",warmth:1}).warmth).toBe(1);
});
it("a cold two-linen base is rejected when warmer eligible bases exist", () => {
  const c=context(profiles[0]); const o={...draft(c),items:[{itemId:"a-blue-linen-shirt",role:"top",reason:""},{itemId:"a-stone-linen-trousers",role:"bottom",reason:""},{itemId:"a-oxfords",role:"footwear",reason:""},{itemId:"a-black-puffer",role:"outerwear",reason:""}]} as GeneratedOutfit;
  const verdict=validateGeneratedOutfits([o],c,normalizeOutfitGenerationInput({query:"Dinner",weatherContext:{tempF:36}}));
  expect(verdict.errors.join(" ")).toContain("low-warmth base");
});
it("only-shoes cannot silently add an accessory", () => {
 const c=context(profiles[0]), o=draft(c), accessory=c.candidates.accessory[0];
 const input=normalizeOutfitGenerationInput({query:"Change only shoes",preservedRoleItemIds:{top:[o.items[0].itemId],bottom:[o.items[1].itemId],accessory:[]}});
 expect(validateGeneratedOutfits([{...o,items:[...o.items,{itemId:accessory.itemId,role:"accessory",reason:""}]}],c,input).errors.join(" ")).toContain("preserve accessory exactly");
});
it("a simple pants replacement preserves the unmentioned pieces", () => {
 const items=[...draft(context(profiles[0])).items,{itemId:"a-scarf",role:"accessory"}];
 const intent=classifyAuraStylingAgentIntent({query:"Change the pants.",previousOutfit:{items}});
 expect(intent.constraints.selectedItemIds.sort()).toEqual(items.filter(i=>i.role!=="bottom").map(i=>i.itemId).sort());
});
it("negative shoe color does not become a positive retrieval filter", () => {
 const input=normalizeOutfitGenerationInput({query:"Don't use black shoes. Keep the trousers and coat."});
 expect(buildOutfitRetrievalPlan(input).intent.categorySpecificConstraints.footwear ?? []).not.toContain("black");
});
it.each(["For one evening, use orange and relaxed clothes.","Give me a streetwear outfit.","An outfit for warm summer weather."])("retrieval does not invent an event from style or time: %s", query => {
  expect(buildOutfitRetrievalPlan(normalizeOutfitGenerationInput({query})).intent.occasion).toBeUndefined();
});
