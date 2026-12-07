import {classifyAuraChatIntent} from './auraChatHelpers';
import {buildAuraAgentInitialRequest, shouldRouteToAuraStylingAgent, resolveReferencedOutfit, extractRequestedOutfitCount} from './auraAgentActions';
import {parseStylistShoppingIntent} from '../../shared/stylistShopping';
import {resolveOutfitSave} from './auraOutfitSave';
import type {AuraAgentOutfit, AuraAgentResponse} from '../types/auraAgent';
import type {AIMessage} from '../components/ai/chatTypes';
jest.mock('./aiChats', () => ({summarizeChatTitle: jest.fn()}));
const card = (i: number) => ({outfitId: `look-${i}`, title: `Option ${i}`, items: [{itemId: `shirt-${i}`, role: 'top', category: 'top'}, {itemId:`pants-${i}`,role:'bottom',category:'bottom'}, {itemId:`shoes-${i}`,role:'footwear',category:'footwear'}]} as AuraAgentOutfit);
const cards = [card(1), card(2), card(3)], response = {outfits:cards} as AuraAgentResponse;
const requests = ['Give me three outfits for a date.','Give me an outfit for tomorrow.','Give me a dinner outfit.',...['office','weekend','date','winter','rain','vacation','commute','interview','concert','campus','indoors','gallery','coffee','travel','restaurant'].map(x=>`Give me an outfit for ${x}.`)];
it.each(requests)('preserves a fresh owned-outfit request without granting shopping: %s', prompt => {
 const chatIntent=classifyAuraChatIntent(prompt,{hasPreviousLook:false});
 expect(shouldRouteToAuraStylingAgent({enabled:true,prompt,attachmentCount:0,chatIntent})).toBe(true);
 expect(buildAuraAgentInitialRequest({prompt,chatIntent})).toMatchObject({mode:'generate_outfit',query:prompt});
 expect(parseStylistShoppingIntent(prompt).permitted).toBe(false);
});
it.each(['Change the pants.','Make it slightly more casual.','Show me different shoes.','Actually go back to the previous shoes.','My shirt is in the laundry.','Use the blue one instead.','Actually I want to wear the brown jacket.','Show me two alternatives.'])('keeps an existing outfit on the structured editing route: %s', prompt => {
 const chatIntent=classifyAuraChatIntent(prompt,{hasPreviousLook:true});
 expect(shouldRouteToAuraStylingAgent({enabled:true,prompt,attachmentCount:0,chatIntent,hasPreviousOutfit:true})).toBe(true);
 expect(buildAuraAgentInitialRequest({prompt,chatIntent,previousAgentOutfit:cards[1]}).mode).toBe('refine_outfit');
});
it.each([['I like the second one.',1],['I like the third one.',2],['Make the first one more formal.',0]] as const)('resolves explicit option identity: %s',(prompt,index)=>expect(resolveReferencedOutfit(prompt,response,cards[0])?.outfitId).toBe(cards[index].outfitId));
it.each(['Give me three more options.','Give me three different looks.'])('keeps requested three-option batch count: %s',prompt=>expect(extractRequestedOutfitCount(prompt)).toBe(3));
it('bounds a bare follow-up budget without independently authorizing a purchase search',()=>{
 const previous=parseStylistShoppingIntent('Find me a jacket under $100.');
 const next=parseStylistShoppingIntent('Under $70.',previous);
 expect(next.permitted).toBe(true);expect(next.targetRole).toBe('outerwear');expect(next.budget.totalMinor).toBe(6999);
 expect(parseStylistShoppingIntent('Under $70.').permitted).toBe(false);
});
it.each(['Save this outfit.','Save this look.'])('resolves the selected exact card without generation: %s',prompt=>{
 const source={id:'message',type:'assistant',agentResponse:response} as AIMessage;
 const decision=resolveOutfitSave(prompt,[source],{messageId:source.id,outfitId:cards[1].outfitId});
 expect(decision?.kind).toBe('save');if(decision?.kind==='save')expect(decision.outfit.outfitId).toBe(cards[1].outfitId);
});

it('preserves a requested two-alternative count',()=>expect(extractRequestedOutfitCount('Show me two alternatives.')).toBe(2));
