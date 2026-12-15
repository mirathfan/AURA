import { reduceAuraSessionContext, sessionFromConversation } from '../../shared/auraConversationState';
import { normalizeAuraSessionContext, type AuraSessionContext } from '../../shared/auraMemory';
import { priorGarmentReference } from '../../shared/auraReferences';
import { groundedLookTitle, groundOutfitSurface, groundOutfitText, groundLegacyAuraResponse, unsupportedOutfitClaim } from '../../shared/auraGrounding';
import { parseStylistShoppingIntent } from '../../shared/stylistShopping';
import { resolveLocalOutfitAction, buildAuraAgentInitialRequest, shouldRouteToAuraStylingAgent } from './auraAgentActions';
import type { AuraAgentOutfit, AuraAgentResponse } from '../types/auraAgent';
import { classifyAuraChatIntent } from './auraChatHelpers';
jest.mock('@/src/lib/aiChats', () => ({summarizeChatTitle: jest.fn()}));
const initial: AuraSessionContext = {updatedAt: 0, currentOccasion:'dinner', weather:{tempF:36}, preferredFit:'relaxed', location:'Chicago'};
const stateCases: [string, Partial<AuraSessionContext>][] = [
  ['Make it more streetwear.', {currentOccasion:'dinner',vibeForThisSession:'streetwear',weather:{tempF:36}}],
  ['Make it less formal.', {currentOccasion:'dinner',formality:'casual'}],
  ['Make it more formal.', {currentOccasion:'dinner',formality:'smart_casual'}],
  ['Actually it will snow.', {currentOccasion:'dinner',weather:{tempF:36,condition:'snow'}}],
  ["I'll be walking outside for 30 minutes.", {activity:'walking',walkingMinutes:30,environment:'outdoor',weather:{tempF:36}}],
  ['We will stay indoors.', {environment:'indoor'}],
  ['Both indoors and outdoors.', {environment:'mixed'}],
  ['Actually a museum visit.', {currentOccasion:'museum'}],
  ['An office outfit.', {currentOccasion:'office'}],
  ['A work outfit.', {currentOccasion:'office'}],
  ['A date outfit.', {currentOccasion:'dinner'}],
  ['An interview outfit.', {currentOccasion:'interview'}],
  ['A wedding outfit.', {currentOccasion:'wedding'}],
  ['For a concert.', {currentOccasion:'concert'}],
  ['For campus.', {currentOccasion:'campus'}],
  ['For brunch.', {currentOccasion:'brunch'}],
  ['For a party.', {currentOccasion:'party'}],
  ['For travel.', {currentOccasion:'travel'}],
  ['For the gym.', {currentOccasion:'gym'}],
  ['Use an oversized fit.', {preferredFit:'oversized'}],
  ['Use wide-leg trousers.', {preferredFit:'wide-leg'}],
  ['Keep it fitted.', {preferredFit:'fitted'}],
  ['Try an edgy vibe.', {vibeForThisSession:'edgy'}],
  ['Try a feminine vibe.', {vibeForThisSession:'feminine'}],
  ['Try a preppy vibe.', {vibeForThisSession:'preppy'}],
  ['Use something orange.', {colorConstraints:['orange']}],
  ["Don't use white sneakers.", {rejectedTerms:['white sneakers']}],
  ['Avoid skinny jeans.', {rejectedTerms:['skinny jeans']}],
  ['Use only what I own.', {wardrobeScope:'owned'}],
  ['Forget shopping.', {wardrobeScope:'owned'}],
  ['It is 10°C.', {weather:{tempF:50}}],
  ['It is -10°F.', {weather:{tempF:-10}}],
  ['It is rainy.', {weather:{tempF:36,condition:'rain'}}],
  ['For tomorrow.', {eventDay:'tomorrow'}],
  ['For 2026-12-12.', {eventDay:'2026-12-12'}],
  ['I am in Boston.', {location:'Boston'}],
  ['A 90 minute hike outside.', {activity:'hiking',walkingMinutes:90,environment:'outdoor'}],
];
it.each(stateCases)('carries and changes only explicit brief fields: %s', (prompt, expected) => {
  const before = JSON.stringify(initial); const result = reduceAuraSessionContext(initial,prompt);
  expect(result).toMatchObject(expected); expect(JSON.stringify(initial)).toBe(before);
});
it('does not invent dinner from a one-evening exception',()=>expect(reduceAuraSessionContext(null,'For one evening, ignore my usual palette and wear orange.').currentOccasion).toBeUndefined());
it('routes a palette override without the word outfit to styling',()=>{
 const prompt='For this one evening, ignore my usual neutral palette. Use orange and keep the fit relaxed.';
 const intent=classifyAuraChatIntent(prompt,{attachmentCount:0,hasPreviousLook:false,hasRecentItemAnchor:false});
 expect(shouldRouteToAuraStylingAgent({enabled:true,prompt,attachmentCount:0,chatIntent:intent,hasPreviousOutfit:false})).toBe(true);
});
it('clears one-turn exceptions on the next request',()=>expect(reduceAuraSessionContext(reduceAuraSessionContext(initial,'Ignore my usual palette and wear orange.'),'Give me another option.').oneTurnOverride).toBeUndefined());
it('does not retain an exception color as a persistent constraint',()=>expect(reduceAuraSessionContext(initial,'For this evening, ignore my usual palette and wear orange.').colorConstraints).toEqual([]));
it('new brief removes old weather and location',()=>{const s=reduceAuraSessionContext(initial,'Start over. An office look.');expect(s.weather).toBeUndefined();expect(s.location).toBeUndefined();expect(s.currentOccasion).toBe('office');});
it('changed day drops the old forecast',()=>expect(reduceAuraSessionContext({...initial,eventDay:'tonight'},'Tomorrow instead.').weather).toBeUndefined());
it('forget that restores the brief before the last user instruction',()=>expect(sessionFromConversation([{role:'user',text:'Dinner at 36°F.'},{role:'user',text:'Actually office at 80°F.'},{role:'assistant',text:'Office reply'},{role:'user',text:'Forget that.'}])).toMatchObject({currentOccasion:'dinner',weather:{tempF:36}}));
it('assistant invented occasion cannot rewrite explicit state',()=>expect(sessionFromConversation([{role:'user',text:'Museum in rain.'},{role:'assistant',text:'Dinner at 80°F'}])).toMatchObject({currentOccasion:'museum',weather:{condition:'rain'}}));
it('normalizes and bounds replayed untrusted session fields',()=>expect(normalizeAuraSessionContext({updatedAt:0,weather:{tempF:500,credential:'x'},walkingMinutes:9999,recentItemIds:Array.from({length:99},(_,i)=>String(i))})).toMatchObject({weather:{},recentItemIds:Array.from({length:32},(_,i)=>String(i))}));
it('retains complete eight-piece active selections',()=>expect(normalizeAuraSessionContext({updatedAt:0,selectedItems:['a','b','c','d','e','f','g','h']})?.selectedItems).toHaveLength(8));
it('cannot authorize shopping from state prose',()=>expect(reduceAuraSessionContext(initial,'Buy a jacket.').wardrobeScope).toBeUndefined());
const prior = parseStylistShoppingIntent('Find a brown jacket under EUR 80');
const shoppingCases: [string,boolean,string|undefined,number|undefined][] = [
 ['Another option.',true,'outerwear',7999],['Another jacket.',true,'outerwear',7999],['The other color.',true,'outerwear',7999],
 ['Make it cheaper.',true,'outerwear',7999],['Under 70.',true,'outerwear',7999],['Keep the jacket.',true,'outerwear',7999],
 ['In black.',true,'outerwear',7999],['Wider instead.',true,'outerwear',7999],['With what I own.',false,'outerwear',7999],
 ['Forget shopping.',false,'outerwear',7999],['Owned only.',false,undefined,undefined],['Do I own similar?',false,undefined,undefined],
 ['Is it worth buying?',false,'outerwear',7999],['Start over.',false,undefined,undefined],['New occasion.',false,undefined,undefined],
];
it.each(shoppingCases)('shopping consent and currency scope: %s',(q,permitted,role,cap)=>{
 const result=parseStylistShoppingIntent(q,prior);expect(result.permitted).toBe(permitted);expect(result.targetRole).toBe(role);expect(result.budget.categoryMinor.outerwear).toBe(cap);
 if(role)expect(result.budget.currency).toBe('EUR');
});
it('ambiguous cheaper has no catalog permission',()=>expect(parseStylistShoppingIntent('Can you make it cheaper?').permitted).toBe(false));
it('bare amount cannot authorize catalog',()=>expect(parseStylistShoppingIntent('Under 80.').permitted).toBe(false));
it('product-only discovery retains routing and a strict budget without inventing an outfit',()=>{
 const previous=parseStylistShoppingIntent('Find brown loafers under $100.');
 const before=process.env.EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED;
 process.env.EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED='true';
 try {
  expect(shouldRouteToAuraStylingAgent({enabled:true,prompt:'Give me something under $80.',attachmentCount:0,chatIntent:'GENERAL_CHAT',shoppingContext:previous})).toBe(true);
  const request=buildAuraAgentInitialRequest({prompt:'Give me something under $80.',chatIntent:'GENERAL_CHAT',previousShoppingContext:previous});
  expect(request.previousOutfit?.items).toEqual([]);
  expect(parseStylistShoppingIntent(request.query!,request.previousOutfit?.shoppingContext as any)).toMatchObject({mode:'discover',permitted:true,targetRole:'footwear',budget:{currency:'USD',totalMinor:7999}});
 } finally {if(before===undefined)delete process.env.EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED;else process.env.EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED=before;}
});
it('currency switch does not reinterpret euro cap as dollars',()=>{const next=parseStylistShoppingIntent('Find a jacket under USD 90',prior);expect(next.budget.currency).toBe('USD');expect(next.budget.categoryMinor.outerwear).toBe(8999);});
it('new category retains strict inherited total budget',()=>{const a=parseStylistShoppingIntent('Shopping budget EUR 80 total');const b=parseStylistShoppingIntent('Find shoes',a);expect(b.budget.totalMinor).toBe(8000);expect(b.targetRole).toBe('footwear');});
const boot={itemId:'boot',name:'Black Chelsea Boots — Sole Specification Unknown',role:'footwear',colors:['black'],aiMetadata:{material:'leather',warmth:2,weatherTags:['snow','rain']}};
const unsupported = [
 'These boots are waterproof.','These boots are water resistant.','Snow-ready layers','Snow-safe outfit','This gives real snow protection.',
 'The safest choice for snow.','They keep your feet dry.','They keep you warm.','This is warm enough for 30 minutes.',
 'These have all-day comfort.','An all-day comfortable choice.','These boots have excellent traction.','The non-slip sole is ideal.',
 'The slip-proof boots work.','These boots have reliable grip.','The fabric is breathable.','This offers breathability.',
 'The shell handles rain.','It protects you from rain.','This outfit is safe for 30 minutes.',
 'Black Chelsea Boots — Sole Specification Unknown are waterproof.',
];
it.each(unsupported)('rejects unsupported performance independent of tags: %s',claim=>expect(unsupportedOutfitClaim(claim,[boot])).toBe(true));
it('explicit verified waterproof property permits that specific claim',()=>expect(unsupportedOutfitClaim('The boots are waterproof.',[{...boot,aiMetadata:{verifiedPerformance:{waterproof:true}}}])).toBe(false));
it('waterproof verification does not verify traction',()=>expect(unsupportedOutfitClaim('The boots have grip.',[{...boot,aiMetadata:{verifiedPerformance:{waterproof:true}}}])).toBe(true));
it('keeps comparative warmth without temperature guarantees',()=>expect(groundOutfitText('Add the wool coat as an extra layer for warmth.',[boot])).toContain('extra layer'));
it('retains a specific uncertainty statement',()=>expect(groundOutfitText('Waterproofing is not verified for these boots.',[boot])).toContain('not verified'));
it('does not erase an expressive style opinion',()=>expect(groundOutfitText('Oversized-on-oversized can make a deliberate, relaxed silhouette.',[boot])).toContain('deliberate'));
it('removes an obsolete garment after repair',()=>expect(groundOutfitText('Wear the Red Loafers. Keep the dark palette.',[boot],{candidates:[boot,{itemId:'old',name:'Red Loafers'}]})).toBe('Keep the dark palette.'));
it.each(['reason','swapSuggestion'])('grounds legacy top-level %s outside the look',field=>{
 const value:any={reply:'A quiet combination.',[field]:'These shoes guarantee traction on ice.',look:{pieces:[boot],lookTitle:'Winter layers',shortExplanation:'A quiet combination.'}};
 const result:any=groundLegacyAuraResponse(value,[boot],'Snow outside.');
 expect(result[field]).toBe('');
 expect(result.look.pieces[0].itemId).toBe(boot.itemId);
 expect(result.look.shortExplanation).toContain('not verified');
});
it('cannot label faux leather as genuine',()=>expect(groundOutfitText('The genuine leather adds texture.',[{itemId:'f',name:'Faux jacket',aiMetadata:{material:'polyurethane'}}])).toBe(''));
it.each(['title','vibe','explanation','stylingTips','reason','shortExplanation','stylingNote','description'])('grounds final field %s, including nested item reasons',field=>{
 const look:any={items:[boot],title:'Rain look',explanation:'A dark palette.',[field]:field==='stylingTips'?['Snow-ready for the walk.']:'Snow-ready for the walk.'};
 expect(JSON.stringify(groundOutfitSurface(look,{query:'snow for a 30 minute walk'}))).not.toContain('Snow-ready');
});
it('legacy single and multiple cards receive the same final guard',()=>{const look={pieces:[boot],lookTitle:'Snow-ready',shortExplanation:'The boots are waterproof.'};const r:any=groundLegacyAuraResponse({look,lookOptions:[look],reply:'The safest choice.'},[boot],'snow');expect(JSON.stringify(r)).not.toMatch(/Snow-ready|safest|are waterproof/);expect(r.look.shortExplanation).toContain('not verified');});
function look(label:string,shoe:string='shoes'):AuraAgentOutfit{return {outfitId:'outfit-1',title:label,vibe:'minimal',occasion:'dinner',formality:'smart_casual',items:[['top',label+'-top'],['bottom',label+'-bottom'],['footwear',shoe],['outerwear',label+'-coat'],['accessory',label+'-scarf']].map(([role,itemId])=>({role,itemId,name:itemId,category:role,reason:'Fits',colors:[label==='two'?'brown':'black'],imageUrl:null})) as any,explanation:'A quiet palette.',stylingTips:[],missingItems:[],confidence:.8};}
const batch=(outfits:AuraAgentOutfit[])=>({mode:'generate_outfit',intent:{mode:'generate_outfit',constraints:{}},message:'Options',outfits,suggestedActions:[]}) as unknown as AuraAgentResponse;
const one=look('one'),two=look('two'),three=look('three');const original=batch([one,two,three]);
it.each(['The second one.','Choose option 2.','I like the second one.','Use the second look.'])('displayed ordinal remains exact: %s',prompt=>expect(resolveLocalOutfitAction(prompt,original,one,[original])?.response?.outfits?.[0].items).toEqual(two.items));
it('brown one is selected only when unambiguous',()=>expect(resolveLocalOutfitAction('The brown one.',original,one,[original])?.response?.outfits?.[0].items).toEqual(two.items));
it('a correction can name the unambiguous brown option',()=>expect(resolveLocalOutfitAction('I meant the brown one.',original,one,[original])?.response?.outfits?.[0].items).toEqual(two.items));
it.each(['The previous outfit.','Actually forget that.'])('resolves the previous complete version: %s',prompt=>{
 const before=batch([one]),latest=batch([two]);
 expect(resolveLocalOutfitAction(prompt,latest,two,[before,latest])?.response?.outfits?.[0].items).toEqual(one.items);
});
it('keep everything else is an exact no-op, not another generation',()=>{
 const result=resolveLocalOutfitAction('Keep everything else.',original,two,[original]);
 expect(result?.response?.outfits?.[0].items).toEqual(two.items);
 expect(result?.response?.message).toBe('Kept two unchanged.');
});
it('other one with three options requires clarification',()=>expect(resolveLocalOutfitAction('The other one.',original,one,[original])?.response).toBeNull());
it('other one with exactly two choices selects the distinct card',()=>{const b=batch([one,two]);expect(resolveLocalOutfitAction('The other one.',b,one,[b])?.response?.outfits?.[0].items).toEqual(two.items);});
it('color ambiguity does not select the first match',()=>{const b=batch([two,{...three,items:two.items}]);expect(resolveLocalOutfitAction('The brown one.',b,one,[b])?.response).toBeNull();});
it('unavailable ordinal clarifies without model work',()=>expect(resolveLocalOutfitAction('Choose option 5.',original,one,[original])?.response).toBeNull());
it('combines first top with second outfit, including second accessories',()=>{const r=resolveLocalOutfitAction('Combine the first top with the second outfit.',original,two,[original])?.response?.outfits?.[0];expect(r?.items.find(i=>i.role==='top')?.itemId).toBe('one-top');expect(r?.items.filter(i=>i.role!=='top').map(i=>i.itemId)).toEqual(two.items.filter(i=>i.role!=='top').map(i=>i.itemId));});
it.each([['footwear','Bring the previous shoes back.'],['bottom','Use the earlier trousers.'],['outerwear','Restore the previous jacket.'],['top','Bring the original shirt back.']])('role-specific exact restoration: %s',(role,prompt)=>{const changed={...two,items:two.items.map(i=>i.role===role?{...i,itemId:'changed'}:i)};const before=batch([two]),latest=batch([changed]);const result=resolveLocalOutfitAction(prompt,latest,changed,[before,latest]);expect(result?.response?.outfits?.[0].items.map(i=>i.itemId)).toEqual(two.items.map(i=>i.itemId));});
it('restores the footwear slot and keeps the latest metadata on unaffected garments', () => {
  const edited = {...two, items: two.items.map(item => item.role === 'footwear'
    ? {...item, itemId: 'replacement'}
    : {...item, reason: 'Updated since selection'})};
  const before = batch([two]), latest = batch([edited]);
  const result = resolveLocalOutfitAction('Bring the original shoes back.', latest, edited, [before, latest]);
  const restored = result?.response?.outfits?.[0].items;
  expect(restored?.map(item => item.itemId)).toEqual(two.items.map(item => item.itemId));
  expect(restored?.filter(item => item.role !== 'footwear').map(item => item.reason))
    .toEqual(edited.items.filter(item => item.role !== 'footwear').map(item => item.reason));
});
it('undo restores one prior complete version',()=>{const old=batch([one]),latest=batch([two]);expect(resolveLocalOutfitAction('Undo.',latest,two,[old,latest])?.response?.outfits?.[0].items).toEqual(one.items);});
it('undo with only ambiguous earlier batch clarifies',()=>{const latest=batch([three]);expect(resolveLocalOutfitAction('Go back.',latest,three,[batch([one,two]),latest])?.response).toBeNull();});
it('JSON save/reopen retains exact undo IDs despite reused outfit ID',()=>{const changed={...two,items:two.items.map(i=>i.role==='footwear'?{...i,itemId:'new'}:i)};const h=JSON.parse(JSON.stringify([batch([two]),batch([changed])]));expect(resolveLocalOutfitAction('Bring the previous shoes back.',h[1],h[1].outfits[0],h)?.response?.outfits?.[0].items.find(i=>i.role==='footwear')?.itemId).toBe('shoes');});
it('narrow edit does not silently execute as a selection',()=>expect(resolveLocalOutfitAction('Use the second one but only change the jacket.',original,two,[original])).toBeNull());
it('history from another chat is not needed or consulted',()=>expect(resolveLocalOutfitAction('Bring the previous shoes back.',batch([two]),two,[])?.response).toBeNull());

it('binds a reference across a product-only turn only with one named match',()=>{
 const pair={name:"Dark Indigo Jeans",id:"a"};
 const resolve=(items:typeof pair[])=>priorGarmentReference("With the same jeans.","A coat for my dark jeans.",items);
 expect(resolve([pair])).toBe("a");
 expect(resolve([])).toBeNull();
 expect(resolve([pair,{...pair,id:"b"}])).toBeNull();
});
it('invalidates stale render titles even when the Oxford shirt remains',()=>{
 for (const name of ["Brown boots","Ballet flats","Black Oxfords"]) {
  const items=[{role:"top",name:"Oxford shirt"},{role:"footwear",name}];
  expect(groundedLookTitle("Minimal Sneaker Fit",items)).not.toMatch(/sneaker/i);
  if (name!=="Black Oxfords") expect(groundedLookTitle("Oxford Shoes",items)).not.toMatch(/oxford/i);
 }
});
it('removes unsupported nested performance and obsolete rank claims after repairs',()=>{
 const look=groundOutfitSurface({items:[{...boot,reason:"These block wind."}],title:"Sneaker look",stylingTips:["A warmer substitute.","Keep it comfortable indoors and out.","Tuck the shirt."],explanation:"More casual than the first. The dark palette works."});
 expect(JSON.stringify(look)).not.toMatch(/wind|warmer|comfortable|first|Sneaker/);
 expect(look.explanation).toBe("The dark palette works.");
 const advice = groundOutfitText("The camel coat makes it work in 36°F without losing the relaxed feel. The coat adds needed warmth for 31°F. It is 38°F outside. Keep the layers adjustable.",[boot]);
 expect(advice).toBe("It is 38°F outside. Keep the layers adjustable.");
});
it('combines independently numbered roles from the displayed order',()=>{
 const display=batch([two,one]);
 const result=resolveLocalOutfitAction("Use the top from number two and shoes from number one, with the first trousers.",display,two,[display]);
 expect(result?.response?.outfits?.[0].items.map(i=>i.itemId)).toEqual(["one-top","two-bottom","shoes","two-coat","two-scarf"]);
});

it("does not accept model edit confirmations on a fresh look",()=>{
 const look=groundOutfitSurface({items:[boot],explanation:"Only the top was adjusted. The dark palette works.",stylingTips:["I changed the shoes."]},{hasEditBase:false});
 expect(look.explanation).toBe("The dark palette works.");
 expect(look.stylingTips).toEqual([]);
});
