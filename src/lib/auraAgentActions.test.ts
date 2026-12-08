import { classifyAuraStylingIntent } from "@/shared/auraStylingIntelligence";
import { classifyAuraChatIntent } from "@/src/lib/auraChatHelpers";
import { getAgentDisplayMessage } from "@/src/lib/auraAgentDisplay";
import {
  auraAgentActionStateKey,
  buildAuraAgentActionRequest,
  buildAuraAgentInitialRequest,
  decorateAuraAgentActionForState,
  extractRequestedOutfitCount,
  shouldRouteToAuraStylingAgent,
  resolveReferencedOutfit,
  restorePreviousFootwear,
  auraAgentOutfitItemIds,
  isOutfitSelectionPrompt,
  resolveLocalOutfitAction,
} from "@/src/lib/auraAgentActions";
import type { AuraAgentOutfit, AuraAgentResponse, AuraAgentSuggestedAction } from "@/src/types/auraAgent";

jest.mock("@/src/lib/aiChats", () => ({ summarizeChatTitle: jest.fn() }));

const outfit: AuraAgentOutfit = {
  outfitId: "outfit-1",
  title: "Office neutrals",
  vibe: "clean",
  occasion: "office",
  formality: "business_casual",
  items: [
    {
      itemId: "shirt-1",
      role: "top",
      reason: "Balances the trousers.",
      name: "White oxford",
      category: "top",
      colors: ["white"],
      imageUrl: null,
    },
    {
      itemId: "shoe-1",
      role: "footwear",
      reason: "Keeps it polished.",
      name: "Black loafers",
      category: "footwear",
      colors: ["black"],
      imageUrl: null,
    },
  ],
  explanation: "The outfit keeps contrast simple.",
  stylingTips: ["Keep accessories minimal."],
  missingItems: [],
  confidence: 0.82,
};

describe("aura agent action helpers", () => {
  it.each(['I like the second one.', 'Choose option 2', 'Use the second look', 'I prefer the second outfit', 'Go with the second one.'])('selects the displayed option before a later narrow edit: %s', prompt => {
    const second = { ...outfit, outfitId: 'outfit-2', title: 'Second look', items: outfit.items.map(item => ({ ...item, itemId: `second-${item.itemId}` })) };
    const batch = { mode: 'generate_outfit', outfits: [outfit, second], intent: { mode: 'generate_outfit' }, message: 'Two looks', suggestedActions: [] } as unknown as AuraAgentResponse;
    const action = resolveLocalOutfitAction(prompt, batch, outfit, [batch]);
    expect(action?.response?.outfits).toEqual([second]);
    expect(getAgentDisplayMessage(JSON.parse(JSON.stringify(action!.response)))).toBe('Selected Second look.');
    const selected = action!.response!.outfits![0];
    const request = buildAuraAgentInitialRequest({ prompt: 'Change only the shoes', chatIntent: 'MODIFY_OUTFIT', previousAgentOutfit: selected });
    expect((request.previousOutfit?.items as any[]).map(item => item.itemId)).toEqual(['second-shirt-1', 'second-shoe-1']);
    expect(batch.outfits).toHaveLength(2);
  });

  it.each(['I like the second one but change the jacket', 'Save the second look', "I don't like the second one", 'Compare the first and second look', 'Why choose the second outfit?', 'Use the second one with white sneakers', 'Go with the second outfit with boots'])('does not turn another action into a selection: %s', prompt => {
    expect(isOutfitSelectionPrompt(prompt)).toBe(false);
  });

  it.each(["Give me something I'd actually wear.", "I need an easy outdoor lunch look.", "It's rainy for a long walk; use only my closet.", "Style something colorful and ignore my usual palette."])("uses structured styling for an explicit conversational clothes request: %s", prompt => {
    const chatIntent = classifyAuraChatIntent(prompt);
    expect(chatIntent).toBe('GENERATE_OUTFIT');
    expect(shouldRouteToAuraStylingAgent({ enabled: true, prompt, attachmentCount: 0, chatIntent })).toBe(true);
  });

  it('restores earlier footwear when independently generated cards reuse an outfit ID', () => {
    const current = { ...outfit, items: [outfit.items[0], { ...outfit.items[1], itemId: 'new-shoes' }] };
    const batch = (value: AuraAgentOutfit) => ({ mode: 'refine_outfit', outfits: [value], intent: { mode: 'refine_outfit' }, message: '', suggestedActions: [] } as unknown as AuraAgentResponse);
    const old = batch(outfit), latest = batch(current);
    const result = resolveLocalOutfitAction('Actually bring the previous shoes back.', latest, current, [old, latest]);
    expect(result?.response?.outfits?.[0].items.map(item => item.itemId)).toEqual(['shirt-1', 'shoe-1']);
    expect(current.items[1].itemId).toBe('new-shoes');
    expect(result?.response?.message).toContain('other pieces stay the same');
    expect(getAgentDisplayMessage(result!.response)).toContain('Restored the previous shoes');
  });

  it('asks for an unresolved selection or undo instead of generating an invented replacement', () => {
    const batch = { outfits: [outfit] } as AuraAgentResponse;
    expect(resolveLocalOutfitAction('Pick option 9', batch, outfit, [batch])?.response).toBeNull();
    expect(resolveLocalOutfitAction('Bring the earlier boots back', batch, outfit, [batch])?.response).toBeNull();
  });
  it.each([
    "Keep the jacket", "Remove the sweater", "Make it warmer", "Something cleaner",
    "I'll be walking for 30 minutes", "The restaurant is indoors", "Don't use anything white",
  ])("keeps a contextual outfit edit on the structured route: %s", (prompt) => {
    const chatIntent = classifyAuraChatIntent(prompt, { hasPreviousLook: true });
    expect(shouldRouteToAuraStylingAgent({ enabled: true, prompt, attachmentCount: 0, chatIntent, hasPreviousOutfit: true })).toBe(true);
    expect(buildAuraAgentInitialRequest({ prompt, chatIntent, previousAgentOutfit: outfit }).mode).toBe("refine_outfit");
  });

  it.each(["I don't like it", "I don’t like it", "I dislike this"])("does not persist negative feedback as positive: %s", (prompt) => {
    const chatIntent = classifyAuraChatIntent(prompt, { hasPreviousLook: true });
    const request = buildAuraAgentInitialRequest({ prompt, chatIntent, previousAgentOutfit: outfit });
    expect(request.feedbackType).not.toBe("like");
  });

  it.each([
    "How much is my wardrobe worth?",
    "What is my most expensive item?",
    "Show my most expensive garment.",
    "How much have I spent this month?",
    "What are my most expensive clothes?",
    "Which clothes have the lowest cost per wear?",
    "Which purchases do I use the most?",
    "Which clothes should I wear more often?",
    "How many times have I worn my black jacket?",
    "How many times should I wear this to reach $5 per wear?",
    "Which brand have I spent the most on?",
    "What is my most expensive saved outfit?",
    "How much would this outfit cost me to complete?",
    "Which items have I bought but not recorded as worn?",
  ])("routes financial questions to deterministic tools before general chat: %s", (prompt) => {
    expect(shouldRouteToAuraStylingAgent({ enabled: true, prompt, attachmentCount: 0, chatIntent: "GENERAL_CHAT" })).toBe(true);
  });

  it.each([
    "It is 36°F outside. I’d like a dinner outfit with my Camel Wool Overcoat.",
    "dinner outfit with my camel wool overcoat",
    "I would like a dinner outfit with my overcoat.",
  ])("routes a fresh named-garment outfit request to generation: %s", (prompt) => {
    const chatIntent = classifyAuraChatIntent(prompt, { hasPreviousLook: false });
    expect(chatIntent).toBe("GENERATE_OUTFIT");
    expect(shouldRouteToAuraStylingAgent({ enabled: true, prompt, attachmentCount: 0, chatIntent })).toBe(true);
    expect(buildAuraAgentInitialRequest({ prompt, chatIntent })).toMatchObject({ mode: "generate_outfit", query: prompt });
  });

  it.each([
    "I’d like to know how to clean my Camel Wool Overcoat.",
    "Why does a dinner outfit with my Camel Wool Overcoat look polished?",
    "Does an outfit with my coat need a scarf?",
  ])("keeps informational garment questions in chat: %s", (prompt) => {
    expect(classifyAuraChatIntent(prompt, { hasPreviousLook: false })).toBe("GENERAL_CHAT");
  });

  it("starts a fresh presentation look and keeps the sneaker exclusion", () => {
    const prompt = "Tomorrow is a client presentation. Business casual, no sneakers.";
    const intent = classifyAuraStylingIntent(prompt, { hasPreviousOutfit: false });
    const chatIntent = classifyAuraChatIntent(prompt, { hasPreviousLook: false });
    const request = buildAuraAgentInitialRequest({ prompt, chatIntent });

    expect(intent.intent).toBe("generate_outfit");
    expect(intent.occasion).toBe("business_casual");
    expect(intent.excludedCategories).toContain("sneaker");
    expect(intent.requestedChanges).not.toContain("remove:footwear");
    expect(chatIntent).toBe("GENERATE_OUTFIT");
    expect(request).toMatchObject({ mode: "generate_outfit", query: prompt });
    expect(request.previousOutfit).toBeUndefined();
  });

  it('resolves a second option from the earlier batch after a single-card edit', () => {
    const second = { ...outfit, outfitId: 'second-option', title: 'Earlier second look' };
    const batch = { outfits: [outfit, second] } as AuraAgentResponse;
    const edit = { outfits: [{ ...second, outfitId: 'edited-second' }] } as AuraAgentResponse;
    expect(resolveReferencedOutfit('Make the earlier second one more formal', edit, edit.outfits![0], [batch])?.outfitId).toBe('second-option');
  });

  it('never substitutes the selected card for a nonexistent option', () => {
    const response = { outfits: [outfit] } as AuraAgentResponse;
    expect(resolveReferencedOutfit('Change option 9', response, outfit)).toBeNull();
  });

  it('restores exact earlier footwear IDs while keeping the current other pieces', () => {
    const current = { ...outfit, outfitId: 'edited', items: [outfit.items[0], { ...outfit.items[1], itemId: 'boots-2' }] };
    const prompt = 'Go back to the previous shoes';
    const restored = restorePreviousFootwear(prompt, current, [{ outfits: [outfit] } as AuraAgentResponse]);
    expect(restored?.items.map(item => item.itemId)).toEqual(['shirt-1', 'shoe-1']);
    expect(current.items[1].itemId).toBe('boots-2');
    const request = buildAuraAgentInitialRequest({prompt, chatIntent: classifyAuraChatIntent(prompt, {hasPreviousLook: true}), previousAgentOutfit: restored, selectedItemIds: auraAgentOutfitItemIds(restored)});
    expect(request.mode).toBe('refine_outfit');
    expect(request.selectedItemIds).toEqual(['shirt-1', 'shoe-1']);
  });

  it('does not invent footwear when history is missing, unrelated, or ambiguous', () => {
    const current = { ...outfit, outfitId: 'edited', items: [outfit.items[0], { ...outfit.items[1], itemId: 'boots-2' }] };
    const response = (outfits: AuraAgentOutfit[]) => ({outfits} as AuraAgentResponse);
    const undo = (history: AuraAgentResponse[]) => restorePreviousFootwear('Go back to the previous shoes', current, history);
    expect(undo([])).toBeNull();
    expect(undo([response([{...outfit, items: [{...outfit.items[0], itemId: 'other-shirt'}, outfit.items[1]]}])])).toBeNull();
    expect(undo([response([outfit, {...outfit, outfitId: 'another', items: [outfit.items[0], {...outfit.items[1], itemId: 'loafers-3'}]}])])).toBeNull();
    expect(restorePreviousFootwear('Change the shoes', current, [response([outfit])])).toBeNull();
  });

  it("edits the current look when asked to swap its sneakers for boots", () => {
    const prompt = "Swap the sneakers for boots.";
    const current = {
      ...outfit,
      items: [outfit.items[0], { ...outfit.items[1], itemId: "sneaker-1", name: "White sneakers" }],
    };
    const intent = classifyAuraStylingIntent(prompt, { hasPreviousOutfit: true });
    const chatIntent = classifyAuraChatIntent(prompt, { hasPreviousLook: true });
    const request = buildAuraAgentInitialRequest({ prompt, chatIntent, previousAgentOutfit: current });

    expect(intent.intent).toBe("replace_piece");
    expect(intent.requestedChanges).toContain("replace:footwear");
    expect(chatIntent).toBe("MODIFY_OUTFIT");
    expect(request).toMatchObject({
      mode: "refine_outfit", query: prompt, outfitId: current.outfitId,
      previousOutfit: { items: [{ itemId: "shirt-1" }, { itemId: "sneaker-1" }] },
    });
  });

  it.each([
    "I like the second one. Keep the pants, swap the shoes, and make it work for a cold walk.",
    "For option two replace the footwear but retain the trousers for a chilly stroll.",
  ])("sends the second card's exact IDs even when option one is selected: %s", (prompt) => {
    const card = (index: number): AuraAgentOutfit => ({
      ...outfit, outfitId: `outfit-${index}`, occasion: "dinner date",
      items: [
        {...outfit.items[0], role: "bottom", itemId: `Twin_Pants-${index}`, name: "Black pleated trousers"},
        {...outfit.items[1], itemId: `Shoes-${index}`},
      ],
    });
    const first = card(1);
    const response = { outfits: [first, card(2)] } as AuraAgentResponse;
    const chatIntent = classifyAuraChatIntent(prompt, { hasPreviousLook: true });
    expect(shouldRouteToAuraStylingAgent({enabled: true, prompt, attachmentCount: 0, chatIntent, hasPreviousOutfit: true})).toBe(true);
    const request = buildAuraAgentInitialRequest({
      prompt, chatIntent, previousAgentOutfit: resolveReferencedOutfit(prompt, response, first),
    });
    expect(request.mode).toBe("refine_outfit");
    expect(request.previousOutfit).toMatchObject({
      occasion: "dinner date",
      items: [{itemId: "Twin_Pants-2", role: "bottom"}, {itemId: "Shoes-2", role: "footwear"}],
    });
  });

  it("extracts requested outfit counts from natural language prompts", () => {
    expect(extractRequestedOutfitCount("give me 3 outfits for office")).toBe(3);
    expect(extractRequestedOutfitCount("Give me 3 outfits for a date")).toBe(3);
    expect(extractRequestedOutfitCount("give me 3 more")).toBe(3);
    expect(extractRequestedOutfitCount("give me a few more")).toBe(3);
    expect(extractRequestedOutfitCount("show me three looks")).toBe(3);
    expect(extractRequestedOutfitCount("give me two options")).toBe(2);
    expect(extractRequestedOutfitCount("a couple outfits for dinner")).toBe(2);
    expect(extractRequestedOutfitCount("a few outfits")).toBe(3);
    expect(extractRequestedOutfitCount("give me 8 outfits")).toBe(5);
    expect(extractRequestedOutfitCount("style me today")).toBeUndefined();
    expect(extractRequestedOutfitCount("office outfit with black shoes")).toBeUndefined();
  });

  it("routes styling and refinement prompts only when the feature flag is enabled", () => {
    expect(
      shouldRouteToAuraStylingAgent({
        enabled: false,
        prompt: "style me today",
        attachmentCount: 0,
        chatIntent: "GENERATE_OUTFIT",
      }),
    ).toBe(false);
    expect(
      shouldRouteToAuraStylingAgent({
        enabled: true,
        prompt: "style me today",
        attachmentCount: 0,
        chatIntent: "GENERATE_OUTFIT",
      }),
    ).toBe(true);
    expect(
      shouldRouteToAuraStylingAgent({
        enabled: true,
        prompt: "explain why this works",
        attachmentCount: 1,
        chatIntent: "GENERAL_CHAT",
        hasPreviousOutfit: true,
      }),
    ).toBe(false);
  });

  it("routes common styling prompts to the agent when the feature flag is enabled", () => {
    for (const prompt of [
      "Style me today",
      "give me outfit",
      "office outfit",
      "date outfit",
      "Give me 3 outfits for a date",
    ]) {
      expect(
        shouldRouteToAuraStylingAgent({
          enabled: true,
          prompt,
          attachmentCount: 0,
          chatIntent: "GENERATE_OUTFIT",
        }),
      ).toBe(true);
    }
  });

  it("builds a refine request with previous outfit context", () => {
    const action: AuraAgentSuggestedAction = {
      id: "refine-less-formal",
      label: "Make it less formal",
      type: "refine",
      payload: { mode: "refine_outfit", query: "make it less formal" },
    };
    const request = buildAuraAgentActionRequest({ action, outfit });
    expect(request).toMatchObject({
      mode: "refine_outfit",
      query: "make it less formal",
      outfitId: "outfit-1",
    });
    expect(request?.selectedItemIds).toBeUndefined();
    expect(request?.previousOutfit).toMatchObject({
      outfitId: "outfit-1",
      title: "Office neutrals",
    });
  });

  it("builds feedback requests for save and wear actions", () => {
    const request = buildAuraAgentActionRequest({
      action: {
        id: "agent-wear-feedback",
        label: "Wore This",
        type: "feedback",
        payload: { mode: "feedback", feedbackType: "wear" },
      },
      outfit,
    });
    expect(request).toMatchObject({
      mode: "feedback",
      feedbackType: "wear",
      outfitId: "outfit-1",
    });
  });

  it("tracks production action state keys and completed labels", () => {
    const saveAction: AuraAgentSuggestedAction = {
      id: "agent-save-preference",
      label: "Save Preference",
      type: "feedback",
      payload: { mode: "feedback", feedbackType: "save" },
    };
    const moreAction: AuraAgentSuggestedAction = {
      id: "agent-more-like-this",
      label: "More Like This",
      type: "feedback",
      payload: { mode: "feedback", feedbackType: "more_like_this" },
    };
    const dislikeAction: AuraAgentSuggestedAction = {
      id: "agent-not-my-vibe",
      label: "Not My Vibe",
      type: "feedback",
      payload: { mode: "feedback", feedbackType: "not_my_vibe" },
    };
    const planAction: AuraAgentSuggestedAction = {
      id: "agent-plan-outfit",
      label: "Plan this",
      type: "feedback",
      payload: { mode: "feedback", feedbackType: "manual_note", action: "plan_outfit" },
    };

    expect(auraAgentActionStateKey(saveAction)).toBe("saved");
    expect(auraAgentActionStateKey(moreAction)).toBe("moreLikeThis");
    expect(auraAgentActionStateKey(dislikeAction)).toBe("notMyVibe");
    expect(auraAgentActionStateKey(planAction)).toBe("planned");
    expect(decorateAuraAgentActionForState(saveAction, { saved: true })).toMatchObject({
      label: "Saved",
      disabled: true,
    });
    expect(decorateAuraAgentActionForState(moreAction, { moreLikeThis: true })).toMatchObject({
      label: "Preference saved",
      disabled: true,
    });
    expect(decorateAuraAgentActionForState(dislikeAction, { notMyVibe: true })).toMatchObject({
      label: "Noted",
      disabled: true,
    });
    expect(decorateAuraAgentActionForState(planAction, { planned: true })).toMatchObject({
      label: "Planned",
      disabled: true,
    });
  });

  it("builds selected-outfit requests for More Like This and Different Shoes", () => {
    const moreLikeThis = buildAuraAgentActionRequest({
      action: {
        id: "agent-more-like-this",
        label: "More Like This",
        type: "feedback",
        payload: { mode: "feedback", feedbackType: "more_like_this" },
      },
      outfit,
    });
    const differentShoes = buildAuraAgentActionRequest({
      action: {
        id: "agent-different-shoes",
        label: "Different shoes",
        type: "refine",
        payload: { mode: "refine_outfit", query: "Different shoes" },
      },
      outfit,
    });

    expect(moreLikeThis).toMatchObject({
      mode: "feedback",
      feedbackType: "more_like_this",
      outfitId: "outfit-1",
      selectedItemIds: ["shirt-1", "shoe-1"],
    });
    expect(differentShoes).toMatchObject({
      mode: "refine_outfit",
      query: "Different shoes",
      outfitId: "outfit-1",
    });
    expect(differentShoes?.selectedItemIds).toBeUndefined();
    expect(differentShoes?.previousOutfit).toMatchObject({ outfitId: "outfit-1" });
  });

  it("includes prior outfit context for explanation follow-ups", () => {
    const request = buildAuraAgentInitialRequest({
      prompt: "explain why this outfit works",
      chatIntent: "GENERAL_CHAT",
      previousAgentOutfit: outfit,
    });
    expect(request.mode).toBe("explain_outfit");
    expect(request.previousOutfit).toMatchObject({ outfitId: "outfit-1" });
  });

  it("passes requested outfit count through initial generation requests", () => {
    const request = buildAuraAgentInitialRequest({
      prompt: "Give me 3 outfits for a date",
      chatIntent: "GENERATE_OUTFIT",
    });

    expect(request).toMatchObject({
      mode: "generate_outfit",
      query: "Give me 3 outfits for a date",
      count: 3,
    });
  });

  it("defaults initial generation requests to one outfit when no count is requested", () => {
    const request = buildAuraAgentInitialRequest({
      prompt: "style me today",
      chatIntent: "GENERATE_OUTFIT",
    });

    expect(request.count).toBe(1);
  });
});

test('shopping routing preserves selected outfit references and relevant budget without catalog snapshots',()=>{
  process.env.EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED='true';
  const context={mode:'replace' as const,permitted:true,onlyShopping:false,cheapest:false,excludeBrands:[],keepRoles:[],targetRole:'footwear' as const,budget:{currency:'USD',categoryMinor:{footwear:8000}},query:'Find better shoes under $80'};
  expect(shouldRouteToAuraStylingAgent({enabled:true,prompt:'Something brown instead',attachmentCount:0,chatIntent:'GENERAL_CHAT',shoppingContext:context})).toBe(true);
  const request=buildAuraAgentInitialRequest({prompt:'Something brown instead',chatIntent:'GENERAL_CHAT',previousAgentOutfit:{...outfit,shoppingContext:context,items:[...outfit.items,{sourceType:'shopping',itemId:'',role:'footwear',name:'Catalog shoe',category:'footwear',colors:[],imageUrl:'https://cdn.trychannel3.com/photo',reason:'',productRef:{provider:'channel3',productId:'shoe',merchant:'shop.example',currency:'USD',country:'US'}}]}});
  expect(request.previousOutfit?.shoppingContext).toEqual(context);
  expect(JSON.stringify(request)).not.toMatch(/Catalog shoe|cdn.trychannel3/);
  delete process.env.EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED;
});

test.each(["What haven't I worn recently?", "What haven’t I worn recently?", "Which pieces have I not worn lately?"])("routes natural rediscovery questions without a model: %s", prompt => {
  expect(shouldRouteToAuraStylingAgent({enabled:true, prompt, attachmentCount:0, chatIntent:"GENERAL_CHAT"})).toBe(true);
});

describe("displayed batch identity", () => {
  const looks = ["White sneakers","Brown boots","Black Oxfords","Tan loafers"].map((name,i)=>({...outfit,
    outfitId:"local-"+i,items:[outfit.items[0],{...outfit.items[1],name,itemId:"shoe-"+i}]}));
  const batch = (n:number) => ({outfits:looks.slice(0,n)}) as AuraAgentResponse;
  it("uses the displayed middle for edits and never falls back on an even or missing batch",()=>{
    const query="The middle option is closest. Freshen up just its footwear; leave the rest exactly as shown.";
    for (const size of [2,3,4]) expect(resolveReferencedOutfit(query,batch(size),looks[0])?.items[1].itemId).toBe(size===3?"shoe-1":undefined);
    expect(resolveReferencedOutfit("Number three",batch(2),looks[0],[batch(4)])).toBeNull();
    expect(resolveReferencedOutfit("the last one",batch(4),looks[0])).toBe(looks[3]);
    expect(resolveReferencedOutfit("the one with white sneakers",batch(3),looks[2])).toBe(looks[0]);
    expect(resolveReferencedOutfit("the one with a brown jacket",batch(3),looks[2])).toBeNull();
    expect(resolveReferencedOutfit("I liked the second option from earlier",batch(1),looks[0],[batch(3)])).toBe(looks[1]);
  });
  it("keeps a rejection of another displayed pair separate from the requested edit base", () => {
    const prompt = "Those first shoes are getting repetitive. Use the third look as the base and choose different footwear, nothing else.";
    const displayed = batch(3);
    const context = {recentTurns: [], priorOutfitRefs: [], selectedItemIds: [], feedbackSignals: [], session: {updatedAt: 1}};
    const request = buildAuraAgentInitialRequest({
      prompt, chatIntent: "MODIFY_OUTFIT", previousAgentOutfit: resolveReferencedOutfit(prompt, displayed),
      conversationContext: context, displayedOutfits: displayed.outfits,
    });
    expect(request.conversationContext?.session?.rejectedItemIds).toEqual(["shoe-0"]);
    expect(request.previousOutfit?.items).toEqual(expect.arrayContaining([expect.objectContaining({itemId:"shoe-2"})]));
    expect(context.session).toEqual({updatedAt: 1});
  });
  it("clarifies when a referenced look or garment does not exist",()=>{
    for (const query of ["Go with the skirt version, then change only the top to feel a little less dressy.",
      "Go back to the red dress look.","Use the jacket from yesterday.","Change the skirt in the previous outfit.","Replace those boots."]) {
      const result=resolveLocalOutfitAction(query,batch(1),looks[0],[]);
      expect(result?.response).toBeNull();
      expect(result?.clarification).toBeTruthy();
    }
  });
});

it("routes an explicit dual-purpose styling brief without an outfit noun to the real agent", () => {
  const prompt = "I have work during the day and dinner afterwards. Give me something suitable for both.";
  expect(shouldRouteToAuraStylingAgent({enabled:true, prompt, attachmentCount:0, chatIntent:"GENERAL_CHAT"})).toBe(true);
});
