import { createHash } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { assertAiConsent } from "../../shared/aiConsent";
import { logger } from "../../shared/logger";
import { checkCatalogDispatch } from "../../shared/catalogAuthority";
import { normalizeShoppingRequest, runShoppingSearch } from "../../products/searchLiveProducts";
import { getChannel3ShoppingProduct } from "../../products/channel3Provider";
import type { NormalizedSearchRequest, SearchLiveProductsResponse } from "../../products/types";
import { generateShoppingRecommendations } from "../../../../src/lib/shoppingRecommendationScoring";
import type { UserProfilePreferences } from "../../../../src/types/UserProfilePreferences";
import type { ClothingItem } from "../../../../src/types/ClothingItem";
import type { ShoppingProduct } from "../../../../src/types/shoppingRecommendations";
import { matchesVisualIntent, parseVisualIntent } from "../../../../shared/visualSearch";
import { productOfferState } from "../../../../shared/productOffer";
import type { ProductOption } from "../../../../shared/shoppingProducts";
import { additionalOutfitCost, cleanProductReference, isShoppingItem, minorToMoney, moneyToMinor,
  catalogDirective, parseStylistShoppingIntent, productReference, readShoppingContext, SHOPPING_ROLE_CATEGORY, SHOPPING_ROLE_NOUN, shoppingRole,
  type ShoppingProductReference, type ShoppingRole, type StylistShoppingIntent } from "../../../../shared/stylistShopping";
import { loadWardrobeForRetrieval } from "./hybridRetrieval";
import { buildWardrobeRetrievalResult, type WardrobeVectorCandidate } from "./retrieval";
import { normalizeOutfitGenerationInput, retrievalResultToOutfitCandidate } from "./outfitContext";
import { classifyAuraStylingAgentIntent } from "./agentIntent";
import type { AuraAgentDeps } from "./agentNodes";
import type { AuraStylingAgentRequest, AuraStylingAgentResponse } from "./agentTypes";
import type { ValidatedOutfit, ValidatedOutfitItem } from "./outfitTypes";

export type StylistShoppingDeps = {
  search?: (request: NormalizedSearchRequest, uid: string) => Promise<SearchLiveProductsResponse>;
  detail?: (ref: ShoppingProductReference) => Promise<ProductOption | null>;
  profile?: (uid: string) => Promise<Partial<UserProfilePreferences>>;
  now?: () => number;
};
type ClosetRunner = (uid: string, request: AuraStylingAgentRequest, deps: AuraAgentDeps) => Promise<AuraStylingAgentResponse>;
const MAX_SEARCHES = 3;
const clean = (value: unknown, max = 160) => String(value ?? "").replace(/\p{Cc}/gu, " ").trim().slice(0,max);
const object = (value: unknown): Record<string,unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string,unknown> : {};
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0,20);

function ownedItem(row: WardrobeVectorCandidate, request: AuraStylingAgentRequest): ValidatedOutfitItem | undefined {
  const input = normalizeOutfitGenerationInput({query:request.query,occasion:request.occasion,formality:request.formality});
  const result = buildWardrobeRetrievalResult({ query:input.query,limit:1,categories:[],styleTags:[],colors:[],formality:input.formality,includeDiagnostics:false },row,
    {requireEmbedding:false,applyFilters:false,forceScore:1,reasonPrefix:"Selected from your closet"});
  const candidate = result && retrievalResultToOutfitCandidate(result);
  if (!candidate || candidate.laundryState === "in_laundry") return undefined;
  return { itemId:row.itemId,sourceType:"owned",role:candidate.role,name:candidate.name,category:candidate.category,
    colors:candidate.colors,imageUrl:candidate.imageUrl,aiMetadata:candidate.aiMetadata,reason:"From your closet",
    ...(candidate.brand ? {brand:candidate.brand} : {}),...(candidate.subcategory ? {subcategory:candidate.subcategory} : {}) };
}
function emptyLook(intent: StylistShoppingIntent): ValidatedOutfit {
  return {outfitId:"shopping-idea",title:"Outfit idea",vibe:"",occasion:intent.occasion ?? "everyday",formality:"casual",items:[],
    explanation:"An outfit idea with suggested purchases.",stylingTips:[],missingItems:[],confidence:0,scoreBreakdown:{} as ValidatedOutfit["scoreBreakdown"]};
}
function selectedLook(raw: Record<string,unknown>, ready: Map<string,ValidatedOutfitItem>, intent:StylistShoppingIntent) {
  const items = Array.isArray(raw.items) ? raw.items.slice(0,12) : [];
  const owned = items.filter(i=>!isShoppingItem(object(i))).flatMap(i=>{const item=ready.get(clean(object(i).itemId));return item ? [item] : [];});
  const base=emptyLook(intent);
  return {...base,outfitId:clean(raw.outfitId)||base.outfitId,title:clean(raw.title)||base.title,occasion:clean(raw.occasion)||base.occasion,
    formality:["athletic","lounge","casual","smart_casual","business_casual","formal"].includes(String(raw.formality)) ? raw.formality as ValidatedOutfit["formality"] : base.formality,
    vibe:clean(raw.vibe),items:owned,explanation:clean(raw.explanation,500),stylingTips:[],missingItems:[]};
}
function shoppingItem(product:ProductOption,role:ShoppingRole):ValidatedOutfitItem | undefined {
  const ref=productReference(product);if(!ref)return undefined;
  return {itemId:"",sourceType:"shopping",productRef:ref,product,role,category:role,name:product.title,brand:product.brand,
    colors:product.colours??[],imageUrl:product.imageUrl??null,aiMetadata:{},reason:"Suggested purchase for this outfit; confirm current price and availability."};
}
function briefEligible(p:ProductOption,role:ShoppingRole,intent:StylistShoppingIntent,look:ValidatedOutfit,request:AuraStylingAgentRequest) {
  const constraint=parseVisualIntent({category:SHOPPING_ROLE_CATEGORY[role],color:intent.color,brand:intent.brand,excludeBrands:intent.excludeBrands,currency:intent.budget.currency});
  if(!matchesVisualIntent(p,constraint)||productOfferState(p).availability==="unavailable")return false;
  const text=[p.title,p.material,p.fit,...p.styleTags??[],...p.occasionTags??[]].join(" ").toLowerCase();
  const formal=/formal|wedding|interview|business/.test(`${intent.occasion} ${look.occasion} ${look.formality}`);
  if(formal && /sneaker|athletic|running|gym|sports|jersey|flip.flop/.test(text))return false;
  if(formal && role==="footwear" && !/loafer|oxford|derb|dress|formal|heel|pump/.test(text))return false;
  if(intent.fit==="wide" && !/wide|relaxed/.test(text))return false;
  if((request.weatherContext?.tempF??100)<45 && /sandal|flip.flop/.test(text))return false;
  return true;
}
function scoreProducts(products:ProductOption[],wardrobe:WardrobeVectorCandidate[],profile:Partial<UserProfilePreferences>,look:ValidatedOutfit,intent:StylistShoppingIntent,request:AuraStylingAgentRequest) {
  // The existing scorer is pure: no client SDK, model or external requests occur here.
  const explicitBudget = intent.budget.totalMinor !== undefined || intent.budget.perItemMinor !== undefined || Object.keys(intent.budget.categoryMinor).length > 0;
  const effectiveProfile = explicitBudget ? {...profile, shoppingMaxPrice:undefined} : profile;
  const mapped:ShoppingProduct[]=products.map(p=>({...p,url:p.productUrl,retailer:p.merchant,category:p.category??"",colours:p.colours??[],sizesAvailable:p.sizesAvailable??[],styleTags:p.styleTags??[],seasonTags:p.seasonTags??[],occasionTags:p.occasionTags??[]}));
  const ranked=generateShoppingRecommendations({shoppingProducts:mapped,wardrobeItems:wardrobe.map(row=>({...row.item,id:row.itemId}) as Partial<ClothingItem>),profilePreferences:effectiveProfile,
    context:{sourceSurface:"aura",outfitId:look.outfitId,outfitItemIds:look.items.filter(i=>!isShoppingItem(i)).map(i=>i.itemId),temperatureC:request.weatherContext?.tempF===undefined?undefined:(request.weatherContext.tempF-32)*5/9,occasion:intent.occasion??look.occasion,currency:intent.budget.currency,allowOwnedDuplicates:intent.mode==="replace"||intent.mode==="cheaper"||intent.mode==="discover",limit:12}});
  const ids=new Map(ranked.map((r,index)=>[r.product.id,index]));
  return products.filter(p=>ids.has(p.id)).sort((a,b)=>intent.cheapest ? (a.price??Infinity)-(b.price??Infinity) : ids.get(a.id)!-ids.get(b.id)!);
}

export async function runStylistShopping(uid:string,request:AuraStylingAgentRequest,runCloset:ClosetRunner,deps:AuraAgentDeps={}):Promise<AuraStylingAgentResponse|null> {
  if(process.env.AURA_STYLIST_SHOPPING_ENABLED!=="true")return null;
  if(request.mode==="feedback")return null;
  const prior=readShoppingContext(request.previousOutfit?.shoppingContext);
  let intent=parseStylistShoppingIntent(request.query??"",prior);
  const declined = catalogDirective(request.query ?? "").denied;
  const authorized = intent.permitted && !declined;
  const detailOnly = /^keep\b/i.test(request.query?.trim() ?? "") && !catalogDirective(request.query ?? "").positive;
  const previous=object(request.previousOutfit);
  const previouslyMixed=Array.isArray(previous.items)&&previous.items.some(i=>isShoppingItem(object(i)));
  if(!intent.permitted&&previouslyMixed&&/\b(?:new (?:outfit|look|occasion)|start (?:over|again)|unrelated)\b/i.test(request.query??"")) {
    return runCloset(uid,{...request,mode:"generate_outfit",previousOutfit:undefined,conversationContext:undefined},deps);
  }
  if(request.mode==="explain_outfit"&&!previouslyMixed)return null;
  if(!intent.permitted&&!previouslyMixed)return null; // Ordinary closet-only requests take the unchanged graph.
  await assertAiConsent(uid);
  const started=Date.now(), shopping=deps.shopping??{}, now=shopping.now?.()??Date.now();
  const [wardrobe,profile]=await Promise.all([(deps.loadWardrobe??loadWardrobeForRetrieval)(uid),shopping.profile?shopping.profile(uid):getFirestore().doc(`users/${uid}`).get().then(s=>object(s.data()?.profilePreferences) as Partial<UserProfilePreferences>)]);
  if(!prior && !/\bUSD|GBP|EUR|CAD|AUD|INR|AED|JPY\b|[£€]/.test(request.query??"")) {
    const configured=clean(profile.currencyMode==="manual"?profile.preferredCurrency:profile.detectedCurrency??profile.preferredCurrency);
    if(/^[A-Z]{3}$/.test(configured))intent=parseStylistShoppingIntent(request.query??"",prior,configured);
  }
  const ready=new Map(wardrobe.flatMap(row=>{const item=ownedItem(row,request);return item?[[item.itemId,item] as const]:[];}));
  const hasPrevious=Array.isArray(previous.items)&&previous.items.length>0;
  let base:ValidatedOutfit[], closetResponse:AuraStylingAgentResponse|undefined;
  if(hasPrevious)base=[selectedLook(previous,ready,intent)];
  else if(intent.mode==="discover"||intent.onlyShopping)base=[];
  else {
    const query=`Give me ${Math.min(3,request.count??3)} outfits from my closet${intent.occasion?` for ${intent.occasion}`:""}. ${request.weather??""}`;
    try { closetResponse=await runCloset(uid,{...request,query,count:Math.min(3,request.count??3),mode:"generate_outfit",previousOutfit:undefined,conversationContext:undefined}, {...deps,loadWardrobe:async()=>wardrobe});base=closetResponse.outfits??[]; }
    catch(error){if(!(error instanceof HttpsError)||error.code!=="failed-precondition")throw error;base=[];}
  }
  if (!intent.occasion && base[0]?.occasion) intent = {...intent,occasion:base[0].occasion};
  const response=(message:string,outfits:ValidatedOutfit[],products:ProductOption[]=[],extra:Partial<AuraStylingAgentResponse>={}):AuraStylingAgentResponse=>{
    logger.info("stylist_shopping_completed",{searches:searches.size,detailRequests:details.size,searchCacheHits,productsConsidered:considered,productsDisplayed:products.length||outfits.flatMap(o=>o.items.filter(isShoppingItem)).length,latencyMs:Date.now()-started,additionalModelRequests:0});
    return {...closetResponse,mode:hasPrevious?"refine_outfit":"generate_outfit",intent:classifyAuraStylingAgentIntent({...request,mode:hasPrevious?"refine_outfit":"generate_outfit"}),message,messageSource:"template",suggestedActions:[],
      outfits:outfits.map(o=>({...o,items:o.items.map(i=>({...i,sourceType:isShoppingItem(i)?"shopping" as const:"owned" as const})),shoppingContext:intent,additionalCost:additionalOutfitCost(o.items,intent.budget,now)})),shoppingContext:intent,
      ...(products.length?{shoppingProducts:products,shoppingRefs:products.flatMap(p=>productReference(p)??[])}:{}),...extra};
  };
  const searches=new Map<string,Promise<ProductOption[]>>(),details=new Map<string,Promise<ProductOption|null>>();let considered=0,searchCacheHits=0;
  const previousOwned = (Array.isArray(previous.items) ? previous.items : []).map(object).filter(item => !isShoppingItem(item));
  if (previousOwned.some(item => !ready.has(clean(item.itemId)))) {
    return response("A previously selected closet item is no longer available. Choose a current item or start a new outfit.", []);
  }
  if (previouslyMixed && !declined && intent.targetRole &&
      previousOwned.some(item => item.role === intent.targetRole) &&
      !parseStylistShoppingIntent(request.query ?? "").permitted) {
    return response("Would you like to change that piece using your closet, or search for a purchase? Your saved product remains an unowned idea.", []);
  }
  async function refresh(ref:ShoppingProductReference) {
    if (!authorized || intent.mode === "similar") return null;
    const key=JSON.stringify(ref);if(details.has(key))return details.get(key)!;
    if(details.size>=6)return null;
    await checkCatalogDispatch(uid);
    const result=(shopping.detail?shopping.detail(ref):ref.provider==="channel3"?getChannel3ShoppingProduct(ref.productId,normalizeShoppingRequest({itemType:"clothing",currency:ref.currency,country:ref.country}),ref.merchant):Promise.resolve(null))
      .then(p=>p&&p.providerProductId===ref.productId&&p.currency===ref.currency&&p.merchant===ref.merchant?p:null).catch(()=>null).then(async product => { await checkCatalogDispatch(uid); return product; });
    details.set(key,result);return result;
  }
  if (!declined && previouslyMixed && (intent.mode === "similar" || request.mode === "explain_outfit")) {
    const mode = intent.mode;
    if (request.mode === "explain_outfit") intent = prior ?? intent;
    const items = [...(base[0]?.items ?? [])];
    for (const raw of (previous.items as unknown[]).slice(0, 12)) {
      const item = object(raw), ref = cleanProductReference(item.productRef), role = item.role as ShoppingRole;
      if (!ref || !(role in SHOPPING_ROLE_NOUN)) continue;
      const fresh = await refresh(ref), entry = fresh && shoppingItem(fresh, role);
      items.push(entry || {itemId:"",sourceType:"shopping",productRef:ref,role,category:role,name:`Suggested ${SHOPPING_ROLE_NOUN[role]}`,colors:[],imageUrl:null,aiMetadata:{},reason:"Saved idea; refresh the offer before choosing."});
    }
    const baseline = object(previous.ownedBaseline);
    const preserved = {...base[0],items,ownedBaseline:selectedLook(Object.keys(baseline).length ? baseline : previous,ready,intent)};
    await assertAiConsent(uid);
    return response(mode === "similar" ? "Review and crop the selected image in Find Similar before sharing it. Nothing has been sent for visual search." :
      "This idea keeps your selected closet pieces and adds a suggested purchase. It is not yet a fully owned outfit. Prices are last listed estimates; confirm availability with the retailer.", [preserved], [], mode === "similar" ? {visualSearchRole:intent.targetRole??"outerwear"} : {});
  }
  const ownRole = previouslyMixed && /\buse my own\b/i.test(request.query??"") ? shoppingRole(request.query??"") : undefined;
  const removeRole = previouslyMixed && /\bremove suggested\b/i.test(request.query??"") ? shoppingRole(request.query??"") : undefined;
  if(ownRole) intent={...intent,permitted:false,mode:"closet",targetRole:ownRole};
  if(!intent.permitted && !ownRole && !removeRole){
    const baseline=object(previous.ownedBaseline);const restored=selectedLook(Object.keys(baseline).length?baseline:previous,ready,intent);
    return response("Back to clothes you own. Suggested purchases have been removed.",[restored]);
  }
  if(intent.mode==="similar")return response("Review and crop the selected image in Find Similar before sharing it. Nothing has been sent for visual search.",base,[],{visualSearchRole:intent.targetRole??"outerwear"});
  const selected=base[0]??emptyLook(intent);
  let roles:ShoppingRole[]=intent.targetRole?[intent.targetRole]:[];
  if(!roles.length){
    const missing=selected.missingItems.map(shoppingRole).filter((r):r is ShoppingRole=>!!r);
    const required:ShoppingRole[]=selected.items.some(i=>i.role==="one_piece")?["footwear"]:["top","bottom","footwear"];
    roles=[...new Set([...missing,...required.filter(role=>!selected.items.some(i=>i.role===role))])];
    if((request.weatherContext?.tempF??100)<45&&!selected.items.some(i=>i.role==="outerwear"))roles.unshift("outerwear");
  }
  const keepOnly=/^(?:please )?keep (?:everything|all (?:the )?(?:other|remaining) (?:pieces|items)) else[.!]?$/i.test((request.query??"").trim());
  roles=keepOnly||ownRole||removeRole?[]:roles.filter(role=>!intent.keepRoles.includes(role)).slice(0,MAX_SEARCHES);
  if(!roles.length&&!previouslyMixed)return response("Your closet already covers this look. I kept the owned pieces without adding a purchase.",base);
  let chosen=selected.items.filter(i=>!isShoppingItem(i));
  const original=object(previous.ownedBaseline);
  const ownedBaseline=Object.keys(original).length?selectedLook(original,ready,intent):selected;
  // Preserve unrelated purchases by refreshing stable references, never trusting client prices.
  if(Array.isArray(previous.items))for(const raw of previous.items.slice(0,12)){
    const item=object(raw),role=item.role as ShoppingRole,ref=cleanProductReference(item.productRef);
    if(!ref||roles.includes(role)||role===ownRole||role===removeRole||!isShoppingItem(item))continue;
    if(chosen.filter(isShoppingItem).length>=3)break;
    const product=await refresh(ref);
    const entry=product&&shoppingItem(product,role);if(entry&&additionalOutfitCost([...chosen,entry],intent.budget,now).eligible)chosen.push(entry);
  }
  if(ownRole) {
    const own=ownedBaseline.items.find(i=>i.role===ownRole);
    if(own)chosen=[...chosen.filter(i=>i.role!==ownRole),own];
    else {
      const candidate=[...ready.values()].find(i=>i.role===ownRole);
      if(candidate)chosen=[...chosen.filter(i=>i.role!==ownRole),candidate];
    }
  }
  if(ownRole||removeRole) return response(ownRole?"I replaced that suggestion with an available closet item where possible. The other pieces stay in this idea.":"The suggested purchase has been removed.",[{...selected,items:chosen,ownedBaseline,missingItems:chosen.some(i=>i.role===(ownRole??removeRole))?[]:[`${SHOPPING_ROLE_NOUN[(ownRole??removeRole)!]} still needed`]}]);
  const discovery:ProductOption[]=[];
  for(const role of roles){
    const remaining=additionalOutfitCost(chosen.filter(i=>i.role!==role),intent.budget,now);
    const caps=[intent.comparisonCeilingMinor,intent.budget.perItemMinor,intent.budget.categoryMinor[role],intent.budget.totalMinor===undefined?undefined:intent.budget.totalMinor-(remaining.additionalMinor??Infinity)].filter((n):n is number=>typeof n==="number");
    if(intent.mode==="cheaper"&&Array.isArray(previous.items)){
      const priorItem=previous.items.map(object).find(i=>i.role===role),ref=cleanProductReference(priorItem?.productRef);
      const refreshed=ref?await refresh(ref):undefined;
      if(ref&&!refreshed)continue; // Cannot claim cheaper than an unavailable or unknown reference price.
      const priorPrice=refreshed?.currency===intent.budget.currency&&typeof refreshed.price==="number"?moneyToMinor(refreshed.price,intent.budget.currency):undefined;
      if(priorPrice!==undefined){ intent={...intent,comparisonCeilingMinor:Math.max(0,priorPrice-1)};caps.push(intent.comparisonCeilingMinor!); }
    }
    const cap=caps.length?Math.min(...caps):undefined;if(cap!==undefined&&cap<=0)continue;
    const normalized=normalizeShoppingRequest({itemType:[intent.color,intent.fit,selected.formality!=="casual"?selected.formality:"",SHOPPING_ROLE_NOUN[role],intent.brand].filter(Boolean).join(" "),category:SHOPPING_ROLE_CATEGORY[role],currency:intent.budget.currency,country:profile.region??"US",maxResults:12,
      ...(cap!==undefined?{maxPrice:minorToMoney(cap,intent.budget.currency)}:{}),preferredColors:intent.color?[intent.color]:[],preferredBrands:intent.brand?[intent.brand]:[],sourceScreen:"aura_chat"});
    const key=JSON.stringify(normalized);
    if (!authorized) break;
    if (detailOnly) continue;
    await checkCatalogDispatch(uid);
    if(!searches.has(key)&&searches.size<MAX_SEARCHES)searches.set(key,(shopping.search??runShoppingSearch)(normalized,uid).then(r=>{if(r.cacheHit)searchCacheHits++;return r.products;}).catch(()=>[]));
    const pool=await searches.get(key)??[];
    await checkCatalogDispatch(uid);
    considered+=pool.length;
    const suitable=scoreProducts(pool.filter(p=>productReference(p) && briefEligible(p,role,intent,selected,request) &&
      (cap===undefined || (p.currency===intent.budget.currency && typeof p.price==="number" && (moneyToMinor(p.price,p.currency)??Infinity)<=cap))),wardrobe,profile,selected,intent,request)
      .filter(p=>{const item=shoppingItem(p,role);return item&&additionalOutfitCost([...chosen.filter(i=>i.role!==role),item],intent.budget,now).eligible;});
    if(intent.mode==="discover"){discovery.push(...suitable.slice(0,6));continue;}
    const entry=suitable[0]&&shoppingItem(suitable[0],role);
    if(entry)chosen=[...chosen.filter(i=>i.role!==role),entry];
  }
  await assertAiConsent(uid);
  if(intent.mode==="discover")return response(discovery.length?"These are product options at their last listed prices. Confirm price, size, tax and shipping with the retailer.":"I couldn't find suitable products within those constraints. Your budget has not changed.",[],discovery);
  if(!chosen.some(isShoppingItem))return response("I couldn't find a suitable purchase within your constraints. I kept the available closet options and your budget unchanged.",ownedBaseline.items.length?[ownedBaseline]:base);
  const mixed:ValidatedOutfit={...selected,outfitId:`shopping-${hash(chosen.map(i=>i.productRef??i.itemId))}`,title:`${selected.title.replace(/(?: · outfit idea)+$/, "")} · outfit idea`,items:chosen,ownedBaseline,
    explanation:"Owned pieces with a suggested purchase. Additional cost uses last listed prices and excludes tax and shipping.",missingItems:[]};
  const required:ShoppingRole[]=chosen.some(i=>i.role==="one_piece")?["footwear"]:["top","bottom","footwear"];
  mixed.missingItems=required.filter(role=>!chosen.some(i=>i.role===role)).map(role=>`${SHOPPING_ROLE_NOUN[role]} still needed`);
  const purchases=mixed.items.filter(isShoppingItem);
  const moreMixed=base.slice(1,Math.max(1,Math.min(3,request.count??1))).map(owned=>{
    const eligible=purchases.filter(p=>p.product && briefEligible(p.product,p.role as ShoppingRole,intent,owned,request));
    const items=[...owned.items.filter(i=>!eligible.some(p=>p.role===i.role)),...eligible];
    return {...owned,outfitId:`shopping-${hash(items.map(i=>i.productRef??i.itemId))}`,title:`${owned.title.replace(/(?: · outfit idea)+$/, "")} · outfit idea`,items,ownedBaseline:owned};
  });
  const alternatives=hasPrevious||intent.onlyShopping?[mixed]:[...base.slice(0,1),...(moreMixed.length?moreMixed:[mixed])];
  return response("Here is an outfit idea with a suggested purchase. The additional cost is an estimate from listed prices; tax and shipping are excluded.",alternatives);
}
