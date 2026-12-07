import {
  buildAgentResponse,
  buildExplanationFromOutfit,
  buildFeedbackResponse,
  buildStyleMemorySummary,
  sanitizeAgentResponse,
} from "../agentResponse";
import { classifyAuraStylingAgentIntent } from "../agentIntent";
import type { AuraStylingAgentState } from "../agentTypes";
import type { StyleMemoryContextResponse, StyleProfile } from "../styleMemoryTypes";
import type { ValidatedOutfit } from "../outfitTypes";

function profile(): StyleProfile {
  return {
    userId: "uid",
    summary: "Prefers polished outfits.",
    preferredColors: [],
    avoidedColors: [],
    preferredStyleTags: [],
    avoidedStyleTags: [],
    preferredFits: [],
    avoidedFits: [],
    preferredBrands: [],
    avoidedBrands: [],
    preferredCategories: [],
    avoidedCategories: [],
    preferredMaterials: [],
    avoidedMaterials: [],
    itemAffinities: [],
    avoidedItemIds: [],
    avoidedOutfitFingerprints: [],
    occasionProfiles: {},
    formalityBiasByOccasion: {},
    memoryCount: 2,
    positiveMemoryCount: 1,
    negativeMemoryCount: 1,
    profileVersion: 1,
  };
}

function styleMemory(): StyleMemoryContextResponse {
  const leakedMemory = {
    id: "pos",
    userId: "uid",
    fingerprint: "pos",
    type: "positive_preference",
    polarity: "positive",
    source: "outfit_feedback",
    text: "likes loafers",
    normalizedText: "likes loafers",
    strength: 3,
    confidence: 0.8,
    entities: {
      itemIds: [],
      colors: [],
      categories: [],
      styleTags: [],
      fits: [],
      brands: [],
      materials: [],
      subcategories: [],
    },
    reinforcementCount: 1,
    embeddingText: "likes loafers",
    embeddingHash: "hash",
    embeddingVector: [1, 2, 3],
    embeddingModel: "test",
    embeddingDimensions: 3,
    active: true,
  } as unknown as StyleMemoryContextResponse["positiveMemories"][number];
  return {
    query: "office outfit",
    memoryQueryText: "office outfit",
    positiveMemories: [leakedMemory],
    negativeMemories: [],
    profileSummary: "Prefers polished outfits.",
    profileSignals: profile(),
  };
}

function outfit(): ValidatedOutfit {
  return {
    outfitId: "outfit-1",
    title: "Clean Office Fit",
    vibe: "polished",
    occasion: "office",
    formality: "smart_casual",
    items: [{
      itemId: "shirt",
      role: "top",
      reason: "clean top",
      name: "White shirt",
      category: "top",
      colors: ["white"],
      imageUrl: null,
      aiMetadata: { category: "top", embeddingVector: [1, 2, 3] },
    }],
    explanation: "A clean office outfit.",
    stylingTips: [],
    missingItems: [],
    confidence: 0.91,
    scoreBreakdown: {
      categoryCompleteness: 1,
      occasionFit: 1,
      colorCoherence: 1,
      colorCoherenceReasons: [],
      formalityFit: 1,
      targetFormality: 3,
      targetFormalityRange: [2, 4],
      formalityFitReason: "matches",
      formalityBiasApplied: 0,
      formalityBiasReason: "none",
      itemEffectiveFormalities: [],
      retrievalStrength: 1,
      stylePreferenceFit: 1,
      styleMemoryReasons: [],
      memoryBoosts: [],
      memoryPenalties: [],
      diversityScore: 1,
      diversityPenalties: [],
      penalties: [],
      total: 1,
    },
  };
}

function state(): AuraStylingAgentState {
  const request = {
    query: "office outfit",
    includeDiagnostics: true,
  };
  return {
    uid: "uid",
    request,
    intent: classifyAuraStylingAgentIntent(request),
    styleMemory: styleMemory(),
    outfits: [outfit()],
    diagnostics: {
      graphRunId: "run",
      runner: "langgraph",
      langGraphEnabled: true,
      graphVersion: "phase-5-langgraph-v1",
      maxSteps: 10,
      mode: "generate_outfit",
      steps: [],
      nodesExecuted: [],
      nodeTimings: [],
      warnings: [],
      errors: [],
    },
  };
}

describe("agent response helpers", () => {
  it("builds an outfit response with message, actions, and outfits", () => {
    const response = buildAgentResponse(state());

    expect(response.message).toContain("Clean Office Fit");
    expect(response.suggestedActions.map((action) => action.id)).toContain("explain");
    expect(response.outfits).toHaveLength(1);
  });

  it("summarizes style memory and strips vectors from the response", () => {
    const response = buildAgentResponse(state());
    const serialized = JSON.stringify(response);

    expect(response.styleMemorySummary?.positiveMemoryCount).toBe(1);
    expect(serialized).not.toContain("embeddingVector");
  });

  it("builds explanations from previous outfit rationales and scores", () => {
    const explanation = buildExplanationFromOutfit(outfit());

    expect(explanation.title).toBe("Clean Office Fit");
    expect(explanation.itemRationales[0]).toMatchObject({
      itemId: "shirt",
      role: "top",
      reason: "clean top",
    });
    expect(explanation.scoreBreakdown?.total).toBe(1);
  });

  it("builds feedback responses", () => {
    const nextState = {
      ...state(),
      intent: classifyAuraStylingAgentIntent({
        mode: "feedback",
        query: "not my vibe",
        feedbackType: "not_my_vibe",
      }),
      feedbackResult: { written: 1 },
    };
    const response = buildFeedbackResponse(nextState);

    expect(response.feedback?.recorded).toBe(true);
    expect(response.feedback?.feedbackType).toBe("not_my_vibe");
  });

  it("sanitizes nested vector-like fields", () => {
    const result = sanitizeAgentResponse({
      ok: true,
      embeddingVector: [1, 2, 3],
      _values: [9],
      queryVector: [8],
      nested: {
        rawVector: [4, 5],
        vector: [6, 7],
        keep: "value",
      },
    });

    expect(result).toEqual({
      ok: true,
      nested: {
        keep: "value",
      },
    });
    expect(JSON.stringify(result)).not.toContain("queryVector");
  });

  it("returns warning-only memory summaries when retrieval is unavailable", () => {
    const summary = buildStyleMemorySummary(null, ["Style memory unavailable"]);

    expect(summary?.positiveMemoryCount).toBe(0);
    expect(summary?.warnings).toEqual(["Style memory unavailable"]);
  });
});

describe("final shoe edit introduction", () => {
  function edit() {
    const s = state();
    const shirt = outfit().items[0];
    const boots = {...shirt, itemId:"boot", name:"Brown ankle boots", colors:["brown"], role:"footwear" as const, category:"footwear"};
    s.request = {query:"Change only the shoes", previousOutfit:{items:[shirt,{...boots,itemId:"old",name:"Tan loafers"}]}};
    s.intent = classifyAuraStylingAgentIntent(s.request);
    const outfits = [{...outfit(), items:[{...shirt}, boots]}];
    s.stylistMessage = "The shirt stays. The tan loafers were replaced by boots that are waterproof.";
    return {...s, outfits};
  }
  it("names the actual replacement when the original description was filtered", () => {
    const response = buildAgentResponse(edit());
    expect(response.message).toContain("Brown ankle boots");
    expect(response.message).toContain("The shirt stays.");
    expect(response.message).not.toMatch(/waterproof|loafers/i);
    expect(response.messageSource).toBe("stylist");
  });
  it("keeps a shorter grounded name without repeating the shoe or a metadata suffix", () => {
    const s = edit();
    s.outfits[0].items[1].name = "Brown Leather Chelsea Boots — Sole Specification Unknown";
    s.stylistMessage = "Swap in the brown leather boots.";
    expect(buildAgentResponse(s).message).toBe(s.stylistMessage);
    s.stylistMessage = "The shirt stays.";
    expect(buildAgentResponse(s).message).toBe("The shirt stays. I switched to Brown Leather Chelsea Boots.");
  });
  it("avoids inferring a shoe-only change after a second garment changes", () => {
    const s = edit();
    s.outfits[0].items[0].itemId = "new-shirt";
    s.stylistMessage = "Try this combination.";
    expect(buildAgentResponse(s).message).toBe(s.stylistMessage);
  });
  it("does not repeat the name or claim an unchanged shoe was swapped", () => {
    const s = edit();
    s.stylistMessage = "Try the brown ankle boots.";
    expect(buildAgentResponse(s).message).toBe(s.stylistMessage);
    s.stylistMessage = "The shirt stays.";
    s.outfits[0].items[1].itemId = "old";
    expect(buildAgentResponse(s).message).toBe(s.stylistMessage);
  });
});
