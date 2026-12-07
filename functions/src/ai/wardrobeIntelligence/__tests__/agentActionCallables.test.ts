jest.mock("../agentOwnership", () => ({assertOutfitItemsOwned:jest.fn().mockResolvedValue(undefined)}));
import * as consent from "../../../shared/aiConsent";
import * as styleMemory from "../styleMemory";
import {
  handleDislikeAuraAgentOutfit,
  handleLogAuraAgentOutfitWear,
  handlePlanAuraAgentOutfit,
  handleSaveAuraAgentOutfit,
} from "../agentActionCallables";

function outfitPayload() {
  return {
    outfitId: "outfit-1",
    title: "Polished Blue & Black",
    vibe: "clean",
    occasion: "office",
    formality: "smart_casual",
    explanation: "A light shirt, black trousers, and loafers feel polished.",
    stylingTips: ["Keep accessories simple."],
    missingItems: [],
    scoreBreakdown: { total: 1 },
    diagnostics: { debug: true },
    items: [
      {
        itemId: "shirt-1",
        role: "top",
        name: "Blue shirt",
        category: "shirt",
        colors: ["blue"],
        imageUrl: null,
        aiMetadata: { debug: true },
        embeddingVector: [0.1, 0.2],
      },
      {
        itemId: "pants-1",
        role: "bottom",
        name: "Black trousers",
        category: "trousers",
        colors: ["black"],
        imageUrl: null,
      },
      {
        itemId: "shoe-1",
        role: "footwear",
        name: "Black loafers",
        category: "shoes",
        colors: ["black"],
        imageUrl: "https://example.com/shoe.png",
      },
    ],
  };
}

describe("agent action callables", () => {
  it("restores a removed outfit instead of reporting an invisible duplicate", async () => {
    const persistSavedOutfit = jest.fn(async () => false);
    const result = await handleSaveAuraAgentOutfit("uid", { outfit: outfitPayload() }, {
      persistSavedOutfit,
      recordFeedback: async () => undefined,
    });
    expect(result).toMatchObject({ saved: true, alreadySaved: false });
    expect(persistSavedOutfit).toHaveBeenCalledWith("uid", result.savedOutfitId, expect.objectContaining({
      active: true,
      deletedAt: expect.anything(),
      savedAtMs: expect.any(Number),
    }), expect.stringMatching(/^saved_/), expect.objectContaining({ type: "saved" }));
  });
  it("requires auth for save actions", async () => {
    await expect(handleSaveAuraAgentOutfit(undefined, {
      outfit: outfitPayload(),
    })).rejects.toThrow("Please sign in first.");
  });

  it("saves a lightweight outfit record and records save memory once", async () => {
    const savedWrites: Record<string, unknown>[] = [];
    const outfitEventWrites: Record<string, unknown>[] = [];
    const feedbackWrites: unknown[] = [];
    const result = await handleSaveAuraAgentOutfit("uid", {
      outfit: outfitPayload(),
      query: "Give me 3 outfits for office",
      sourceMessageId: "message-1",
      agentRunId: "run-1",
    }, {
      now: () => new Date("2026-06-01T12:00:00.000Z"),
      persistSavedOutfit: async (_uid, _id, payload, _eventId, event) => {
        savedWrites.push(payload);
        outfitEventWrites.push(event);
        return false;
      },
      recordFeedback: async (_uid, input) => {
        feedbackWrites.push(input);
      },
    });

    expect(result).toMatchObject({
      saved: true,
      alreadySaved: false,
      savedOutfitId: expect.stringMatching(/^aura_agent_/),
    });
    expect(savedWrites).toHaveLength(1);
    expect(outfitEventWrites).toHaveLength(1);
    expect(feedbackWrites).toHaveLength(1);
    expect(JSON.stringify(savedWrites[0])).not.toContain("scoreBreakdown");
    expect(JSON.stringify(savedWrites[0])).not.toContain("embeddingVector");
    expect(JSON.stringify(savedWrites[0])).not.toContain("aiMetadata");
    expect(savedWrites[0]).toMatchObject({
      source: "aura_agent",
      sourceQuery: "Give me 3 outfits for office",
      itemIds: ["shirt-1", "pants-1", "shoe-1"],
      savedAtMs: Date.parse("2026-06-01T12:00:00.000Z"),
    });
  });

  it("dedupes saved outfits by fingerprint without duplicate memory", async () => {
    const result = await handleSaveAuraAgentOutfit("uid", {
      outfit: outfitPayload(),
    }, {
      persistSavedOutfit: async () => true,
      recordFeedback: async () => {
        throw new Error("should not record duplicate feedback");
      },
    });

    expect(result).toMatchObject({
      saved: true,
      alreadySaved: true,
    });
  });

  it("rejects a failed commit and resolves a retried save with exactly one outfit", async () => {
    const saved = new Map<string, Record<string, unknown>>();
    const persist = jest.fn(async (_uid: string, id: string, payload: Record<string, unknown>) => {
      if (saved.has(id)) return true;
      saved.set(id, payload);
      return false;
    }).mockRejectedValueOnce(new Error("write rejected"));
    const feedback = jest.fn(async () => undefined);
    const save = () => handleSaveAuraAgentOutfit("uid", { outfit: outfitPayload() }, {
      persistSavedOutfit: persist, recordFeedback: feedback,
    });
    await expect(save()).rejects.toThrow("write rejected");
    expect(saved.size).toBe(0);
    expect(feedback).not.toHaveBeenCalled();
    const result = await save();
    expect(result).toMatchObject({ saved: true, alreadySaved: false });
    await expect(save()).resolves.toMatchObject({ savedOutfitId: result.savedOutfitId, alreadySaved: true });
    expect([...saved.values()].map((row) => row.itemIds)).toEqual([["shirt-1", "pants-1", "shoe-1"]]);
    expect(feedback).toHaveBeenCalledTimes(1);
  });

  it("returns the committed save when optional feedback is unavailable", async () => {
    await expect(handleSaveAuraAgentOutfit("uid", { outfit: outfitPayload() }, {
      persistSavedOutfit: async () => false,
      recordFeedback: async () => { throw new Error("unavailable"); },
    })).resolves.toMatchObject({ saved: true, alreadySaved: false });
  });

  it("commits one atomic wear boundary and records optional wear memory", async () => {
    const persistWear = jest.fn(async (_uid, input) => ({ id: "canonical-wear", alreadyLogged: false, active: true, dateKey: input.dateKey, itemIds: input.itemIds }));
    const recordFeedback = jest.fn(async () => undefined);
    const result = await handleLogAuraAgentOutfitWear("uid", { outfit: outfitPayload(), query: "office outfit", dateKey: "2026-05-31" }, { persistWear, recordFeedback });
    expect(result).toMatchObject({ logged: true, alreadyLogged: false, wearEventId: "canonical-wear", dateKey: "2026-05-31" });
    expect(persistWear).toHaveBeenCalledWith("uid", expect.objectContaining({ source: "aura_agent", dateKey: "2026-05-31", timezone: "UTC", itemIds: ["shirt-1", "pants-1", "shoe-1"] }), expect.any(Number));
    expect(recordFeedback).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(persistWear.mock.calls)).not.toContain("imageUrl");
  });

  it("plans a calendar-visible outfit with deterministic weather warnings", async () => {
    const outfitEventWrites: Record<string, unknown>[] = [];
    const dailyWrites: Record<string, unknown>[] = [];
    const result = await handlePlanAuraAgentOutfit("uid", {
      outfit: {
        ...outfitPayload(),
        items: [
          ...outfitPayload().items,
          {
            itemId: "suede-shoe",
            role: "footwear",
            name: "Brown suede loafers",
            category: "shoes",
            colors: ["brown"],
            imageUrl: null,
          },
        ],
      },
      query: "Save this for Friday",
      dateKey: "2026-06-05",
      weatherContext: {
        dateKey: "2026-06-05",
        condition: "Rain",
        precipitationChance: 80,
        temperatureLow: 4,
      },
    }, {
      getOutfitEvent: async () => null,
      setOutfitEvent: async (_uid, _id, payload) => {
        outfitEventWrites.push(payload);
      },
      setDailyOutfit: async (_uid, _dateKey, payload) => {
        dailyWrites.push(payload);
      },
    });

    expect(result).toMatchObject({
      planned: true,
      alreadyPlanned: false,
      dateKey: "2026-06-05",
      weatherWarnings: expect.arrayContaining([
        expect.objectContaining({ severity: "warning" }),
      ]),
    });
    expect(outfitEventWrites[0]).toMatchObject({
      type: "planned",
      status: "planned",
      dateKey: "2026-06-05",
      weatherWarnings: expect.any(Array),
    });
    expect(dailyWrites[0]).toMatchObject({
      dateKey: "2026-06-05",
      planned: true,
      plannedOutfit: expect.objectContaining({
        source: "aura_agent",
        title: "Polished Blue & Black",
        weatherWarnings: expect.any(Array),
      }),
    });
  });

  it("dedupes planned events by fingerprint and date", async () => {
    const result = await handlePlanAuraAgentOutfit("uid", {
      outfit: outfitPayload(),
      dateKey: "2026-06-05",
    }, {
      getOutfitEvent: async () => ({ id: "existing" }),
      setDailyOutfit: async () => {
        throw new Error("should not write duplicate daily plan");
      },
      setOutfitEvent: async () => {
        throw new Error("should not create duplicate planned event");
      },
    });

    expect(result).toMatchObject({
      planned: true,
      alreadyPlanned: true,
      dateKey: "2026-06-05",
    });
  });

  it("saves disliked outfits and visible outfit feedback with negative memory", async () => {
    const dislikedWrites: Record<string, unknown>[] = [];
    const feedbackLooks: Record<string, unknown>[] = [];
    const memoryWrites: unknown[] = [];
    const result = await handleDislikeAuraAgentOutfit("uid", {
      outfit: outfitPayload(),
      query: "not my vibe",
    }, {
      getDislikedOutfit: async () => null,
      setDislikedOutfit: async (_uid, _id, payload) => {
        dislikedWrites.push(payload);
      },
      setOutfitFeedback: async (_uid, _id, payload) => {
        feedbackLooks.push(payload);
      },
      setOutfitEvent: async () => undefined,
      recordFeedback: async (_uid, input) => {
        memoryWrites.push(input);
      },
    });

    expect(result).toMatchObject({
      disliked: true,
      alreadyDisliked: false,
    });
    expect(dislikedWrites[0]).toMatchObject({
      type: "disliked",
      active: true,
      itemIds: ["shirt-1", "pants-1", "shoe-1"],
    });
    expect(feedbackLooks[0]).toMatchObject({
      feedbackType: "outfit_disliked",
      itemIds: ["shirt-1", "pants-1", "shoe-1"],
    });
    expect(memoryWrites[0]).toMatchObject({
      feedbackType: "not_my_vibe",
      selectedItemIds: ["shirt-1", "pants-1", "shoe-1"],
    });
  });
});

it("still saves an outfit when server consent is revoked, without embedding feedback", async () => {
  const guard = jest.spyOn(consent, "assertAiConsent").mockRejectedValue(consent.consentRequired());
  const feedback = jest.spyOn(styleMemory, "recordStyleMemoryFeedback");
  const save = jest.fn(async () => false);
  try {
    await expect(handleSaveAuraAgentOutfit("uid", { outfit: outfitPayload() }, {
      persistSavedOutfit: save,
    })).resolves.toMatchObject({ saved: true });
    expect(save).toHaveBeenCalledTimes(1);
    expect(feedback).not.toHaveBeenCalled();
  } finally { guard.mockRestore(); feedback.mockRestore(); }
});

const shoppingIdea = () => ({...outfitPayload(), items:[...outfitPayload().items.slice(0,2), {
  sourceType:"shopping", itemId:"FAKE-CLOSET-ID", role:"footwear", name:"Provider catalog title", category:"footwear", colors:["brown"], imageUrl:"https://cdn.trychannel3.com/restricted.jpg",
  productRef:{provider:"channel3",productId:"fixture-shoe",merchant:"shop.example",currency:"USD",country:"US"}, product:{price:45,currency:"USD"},
}]});
it("saves mixed ideas with references, owned IDs only and no catalog snapshot",async()=>{
  const persistSavedOutfit=jest.fn(async()=>false);
  await handleSaveAuraAgentOutfit("uid",{outfit:shoppingIdea()},{persistSavedOutfit,recordFeedback:async()=>undefined});
  const saved=(persistSavedOutfit.mock.calls as unknown[][])[0][2] as Record<string,unknown>;
  expect(saved).toMatchObject({purchaseState:"idea",itemIds:["shirt-1","pants-1"],items:expect.arrayContaining([expect.objectContaining({itemId:"",sourceType:"shopping",imageUrl:null,productRef:{provider:"channel3",productId:"fixture-shoe",merchant:"shop.example",currency:"USD",country:"US"}})])});
  expect(JSON.stringify(saved)).not.toMatch(/restricted.jpg|Provider catalog title|FAKE-CLOSET-ID|"price":45/);
});
it("rejects wear and planning of unowned ideas before writes",async()=>{
  const persistWear=jest.fn();const getOutfitEvent=jest.fn();
  await expect(handleLogAuraAgentOutfitWear("uid",{outfit:shoppingIdea()},{persistWear})).rejects.toThrow(/own|purchase/i);
  await expect(handlePlanAuraAgentOutfit("uid",{outfit:shoppingIdea(),dateKey:"2026-12-06"},{getOutfitEvent})).rejects.toThrow(/own|purchase/i);
  expect(persistWear).not.toHaveBeenCalled();expect(getOutfitEvent).not.toHaveBeenCalled();
});
