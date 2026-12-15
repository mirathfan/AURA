import { relevantMissingItems, occasionBottoms } from "../outfitValidation";
import { HttpsError } from "firebase-functions/v2/https";
import {
  handleGenerateOutfitRecommendations,
  handlePreviewOutfitGenerationContext,
} from "../outfitCallables";
import {
  buildOutfitRetrievalPlan,
  normalizeOutfitGenerationInput,
} from "../outfitContext";
import {
  boundOutfitRequest,
  generateValidatedOutfitsFromContext,
  type OutfitOpenAIClient,
} from "../outfitGeneration";
import type {
  OutfitCandidate,
  OutfitCandidateBuckets,
  OutfitGenerationContext,
  OutfitRole,
} from "../outfitTypes";

function candidate(itemId: string, role: OutfitRole, name: string): OutfitCandidate {
  return {
    itemId,
    name,
    role,
    canonicalRole: role,
    allowedRole: role,
    sourceRole: role,
    sourceCategory: role === "footwear" ? "footwear" : role,
    sourceAiMetadataCategory: role === "footwear" ? "shoes" : role,
    category: role === "footwear" ? "footwear" : role,
    colors: name.toLowerCase().includes("black") ? ["black"] : ["white"],
    score: 0.9,
    vectorScore: 0.9,
    finalScore: 0.9,
    reason: "test candidate",
    imageUrl: null,
    aiMetadata: {
      category: role === "footwear" ? "shoes" : role,
      formality: role === "footwear" ? 4 : 3,
      styleTags: ["smart casual"],
      occasionTags: ["office"],
    },
    embeddingTextPreview: null,
    status: "AVAILABLE",
  };
}

function context(): OutfitGenerationContext {
  const candidates: OutfitCandidateBuckets = {
    top: [candidate("shirt", "top", "White Oxford shirt")],
    bottom: [candidate("trousers", "bottom", "Black straight trousers")],
    footwear: [candidate("loafers", "footwear", "DRESS PENNY LOAFERS")],
    outerwear: [],
    accessory: [],
    one_piece: [],
  };
  const plan = buildOutfitRetrievalPlan(normalizeOutfitGenerationInput({
    query: "office outfit with black shoes",
    occasion: "office",
    formality: "smart_casual",
  }));
  return {
    retrievalPlan: plan,
    candidates,
    diagnostics: {
      candidateLimitPerCategory: 8,
      rawLimitPerCategory: 24,
      missingRequiredRoles: [],
      candidateCounts: {
        top: 1,
        bottom: 1,
        footwear: 1,
        outerwear: 0,
        accessory: 0,
        one_piece: 0,
      },
      categoryQueries: plan.categoryQueries,
    },
  };
}

function emptyProfileSignals() {
  return {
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
    formalityBiasByOccasion: {},
  };
}

function openAiClient(outputs: string[]): OutfitOpenAIClient & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    responses: {
      create: async (args) => {
        calls.push(args);
        return { output_text: outputs[Math.min(calls.length - 1, outputs.length - 1)] };
      },
    },
  };
}

function validPayload() {
  return JSON.stringify({
    outfits: [
      {
        title: "Clean Office Fit",
        vibe: "polished",
        occasion: "office",
        formality: "smart_casual",
        items: [
          { itemId: "shirt", role: "top", reason: "office-safe shirt" },
          { itemId: "trousers", role: "bottom", reason: "smart trousers" },
          { itemId: "loafers", role: "footwear", reason: "black shoes" },
        ],
        explanation: "A clean outfit.",
        stylingTips: ["Tuck the shirt"],
        missingItems: [],
        confidence: 0.91,
      },
    ],
  });
}

function invalidPayload() {
  return JSON.stringify({
    outfits: [
      {
        title: "Bad",
        vibe: "bad",
        occasion: "office",
        formality: "smart_casual",
        items: [
          { itemId: "fake", role: "top", reason: "not real" },
          { itemId: "trousers", role: "bottom", reason: "" },
          { itemId: "loafers", role: "footwear", reason: "" },
        ],
        explanation: "",
        stylingTips: [],
        missingItems: [],
        confidence: 0.5,
      },
    ],
  });
}

describe("generateValidatedOutfitsFromContext", () => {
  it("offers a different suitable bottom within a batch of dinner looks, including visually identical closet records", async () => {
    const ctx = context();
    const twin = { ...ctx.candidates.bottom[0], itemId: "trousers-copy" };
    const denim = candidate("denim", "bottom", "Dark Indigo Straight Jeans");
    const cargos = candidate("cargos", "bottom", "Black Wide Cargos");
    cargos.aiMetadata.formality = 1;
    ctx.candidates.bottom.push(twin, cargos, denim);
    ctx.diagnostics.candidateCounts.bottom = 4;
    const base = JSON.parse(validPayload()).outfits[0];
    const drafts = ["trousers", "trousers-copy", "denim"].map(itemId => ({
      ...base, title: itemId, occasion: "dinner",
      items: base.items.map((item: {role: string; itemId: string}) => item.role === "bottom" ? { ...item, itemId } : item),
    }));
    const client = openAiClient([JSON.stringify({ outfits: drafts })]);
    const input = normalizeOutfitGenerationInput({query: "two dinner looks", occasion: "dinner", count: 2});
    const response = await generateValidatedOutfitsFromContext(input, ctx, {client});
    const call = client.calls[0] as {input: {content: {text: string}[]}[]; text: {format: {schema: {properties: {outfits: {maxItems: number}}}}}};
    const prompt = JSON.parse(call.input[1].content[0].text);
    expect(client.calls).toHaveLength(1);
    expect(prompt.requestedOutfitCount).toBe(2);
    expect(prompt.batchAlternatives.bottomItemIds).toEqual(["trousers", "denim"]);
    expect(call.text.format.schema.properties.outfits.maxItems).toBe(3);
    expect(response.outfits).toHaveLength(2);
    expect(response.outfits.map(outfit => outfit.items.find(item => item.role === "bottom")?.name))
      .toEqual(["Black straight trousers", "Dark Indigo Straight Jeans"]);
  });

  it("gives the only dinner-suitable bottom the same repeat allowance when casual joggers are available", async () => {
    const ctx = context();
    const joggers = candidate("joggers", "bottom", "Cotton sweatpants");
    ctx.candidates.bottom.push(joggers);
    ctx.candidates.top.push(candidate("knit", "top", "Gray knit polo"));
    ctx.candidates.footwear.push(candidate("derbies", "footwear", "Black leather derbies"));
    ctx.diagnostics.candidateCounts = { ...ctx.diagnostics.candidateCounts, bottom: 2, top: 2, footwear: 2 };
    const first = { ...JSON.parse(validPayload()).outfits[0], occasion: "dinner" };
    const second = { ...first, items: [
      { role: "top", itemId: "knit", reason: "knitwear" },
      { role: "bottom", itemId: "trousers", reason: "tailoring" },
      { role: "footwear", itemId: "derbies", reason: "polished footwear" },
    ] };
    const client = openAiClient([JSON.stringify({ outfits: [first, second] })]);
    const result = await generateValidatedOutfitsFromContext(
      normalizeOutfitGenerationInput({ query: "two dinner looks", occasion: "dinner", count: 2 }), ctx, { client },
    );
    expect(result.outfits[1].scoreBreakdown.diversityScore).toBe(0.97);
  });

  it("drops an invalid surplus draft without buying a repair when the batch is full", async () => {
    const ctx = context();
    ctx.candidates.bottom.push(candidate("jeans", "bottom", "Dark Indigo Jeans"));
    const first = JSON.parse(validPayload()).outfits[0];
    const second = {...first, items: first.items.map((item: {role: string}) =>
      item.role === "bottom" ? {...item, itemId: "jeans"} : item)};
    const invalid = JSON.parse(invalidPayload()).outfits[0];
    const client = openAiClient([JSON.stringify({outfits: [first, second, invalid]})]);
    const result = await generateValidatedOutfitsFromContext(
      normalizeOutfitGenerationInput({query: "two office looks", occasion: "office", count: 2}), ctx, {client, repair: true},
    );
    expect(client.calls).toHaveLength(1);
    expect(result.outfits).toHaveLength(2);
    expect(result.repaired).toBe(false);
    expect(result.validationWarnings).toContainEqual(expect.objectContaining({action: "dropped"}));
  });

  it.each(["locked", "only suitable bottom", "excluded denim", "single look"])(
    "does not request extra batch drafts for %s", async scenario => {
      const ctx = context();
      const second = candidate("other", "bottom", scenario === "only suitable bottom" ? "Cotton joggers" : "Dark Indigo Jeans");
      if (scenario === "only suitable bottom") second.aiMetadata.formality = 1;
      ctx.candidates.bottom.push(second);
      const count = scenario === "single look" ? 1 : 3;
      const dinner = JSON.parse(validPayload());
      dinner.outfits[0].occasion = "dinner";
      const client = openAiClient([JSON.stringify(dinner)]);
      const input = normalizeOutfitGenerationInput({
        query: "dinner", occasion: "dinner", count, requiredItemIds: scenario === "locked" ? ["trousers"] : [],
        avoidItemIds: scenario === "excluded denim" ? ["other"] : [],
      });
      await generateValidatedOutfitsFromContext(input, ctx, {client});
      const call = client.calls[0] as {input: {content: {text: string}[]}[]; text: {format: {schema: {properties: {outfits: {maxItems: number}}}}}};
      expect(JSON.parse(call.input[1].content[0].text).batchAlternatives).toBeUndefined();
      expect(call.text.format.schema.properties.outfits.maxItems).toBe(count);
    },
  );

  it("calls OpenAI once for valid structured output", async () => {
    const client = openAiClient([validPayload()]);
    const result = await generateValidatedOutfitsFromContext(
      normalizeOutfitGenerationInput({ query: "office outfit with black shoes" }),
      context(),
      { client },
    );

    expect(client.calls).toHaveLength(1);
    expect(result.outfits).toHaveLength(1);
    expect(result.repaired).toBe(false);
  });

  it("repairs once when the first generated output is invalid", async () => {
    const client = openAiClient([invalidPayload(), validPayload()]);
    const result = await generateValidatedOutfitsFromContext(
      normalizeOutfitGenerationInput({ query: "office outfit with black shoes" }),
      context(),
      { client },
    );

    expect(client.calls).toHaveLength(2);
    expect(result.repaired).toBe(true);
    expect(result.validationWarnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: "repaired" }),
    ]));
    expect(result.outfits[0].items.map((item) => item.itemId)).toEqual(["shirt", "trousers", "loafers"]);
  });

  it("keeps valid outfits and drops invalid outfits without failing the callable", async () => {
    const mixedPayload = JSON.stringify({
      outfits: [
        JSON.parse(validPayload()).outfits[0],
        {
          title: "Bad",
          vibe: "bad",
          occasion: "office",
          formality: "smart_casual",
          items: [
            { itemId: "fake", role: "top", reason: "not real" },
            { itemId: "trousers", role: "bottom", reason: "" },
            { itemId: "loafers", role: "footwear", reason: "" },
          ],
          explanation: "",
          stylingTips: [],
          missingItems: [],
          confidence: 0.5,
        },
      ],
    });
    const client = openAiClient([mixedPayload]);
    const result = await generateValidatedOutfitsFromContext(
      normalizeOutfitGenerationInput({ query: "office outfit with black shoes" }),
      context(),
      { client, repair: false },
    );

    expect(client.calls).toHaveLength(1);
    expect(result.repaired).toBe(false);
    expect(result.outfits).toHaveLength(1);
    expect(result.validationWarnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: "dropped" }),
    ]));
    expect(result.outfits[0].items.map((item) => item.itemId)).toEqual(["shirt", "trousers", "loafers"]);
  });

  it("throws only when zero generated outfits remain valid", async () => {
    const client = openAiClient([invalidPayload()]);

    await expect(generateValidatedOutfitsFromContext(
      normalizeOutfitGenerationInput({ query: "office outfit with black shoes" }),
      context(),
      { client, repair: false },
    )).rejects.toThrow(HttpsError);
  });
});

describe("outfit callable handlers", () => {
  it("rejects unauthenticated preview requests", async () => {
    await expect(handlePreviewOutfitGenerationContext(undefined, { query: "office outfit" }, {
      retrieveContext: async () => context(),
    })).rejects.toThrow(HttpsError);
  });

  it("rejects empty queries", async () => {
    await expect(handleGenerateOutfitRecommendations("uid", { query: " " }, {
      retrieveContext: async () => context(),
    })).rejects.toThrow(HttpsError);
  });

  it("caps count at 5", () => {
    expect(normalizeOutfitGenerationInput({ query: "office outfit", count: 99 }).count).toBe(5);
  });

  it("previewOutfitGenerationContext does not call OpenAI", async () => {
    const response = await handlePreviewOutfitGenerationContext("uid", { query: "office outfit" }, {
      retrieveContext: async () => context(),
    });

    expect(response.candidates.footwear[0].itemId).toBe("loafers");
  });

  it("generateOutfitRecommendations delegates generation after retrieval", async () => {
    const response = await handleGenerateOutfitRecommendations("uid", {
      query: "office outfit with black shoes",
      includeDiagnostics: true,
      useStyleMemory: false,
    }, {
      retrieveContext: async () => context(),
      generateValidatedOutfits: async () => ({
        outfits: [
          {
            outfitId: "outfit-1",
            title: "Clean Office Fit",
            vibe: "polished",
            occasion: "office",
            formality: "smart_casual",
            items: [],
            explanation: "",
            stylingTips: [],
            missingItems: [],
            confidence: 0.9,
            scoreBreakdown: {
              categoryCompleteness: 1,
              occasionFit: 1,
              colorCoherence: 1,
              colorCoherenceReasons: [],
              formalityFit: 1,
              targetFormality: 3,
              targetFormalityRange: [2.5, 3.5],
              formalityFitReason: "items fit target formality range",
              formalityBiasApplied: 0,
              formalityBiasReason: "no style memory formality bias applied",
              itemEffectiveFormalities: [],
              retrievalStrength: 1,
              stylePreferenceFit: 0.75,
              styleMemoryReasons: [],
              memoryBoosts: [],
              memoryPenalties: [],
              diversityScore: 1,
              diversityPenalties: [],
              penalties: [],
              total: 1,
            },
          },
        ],
        validationErrors: [],
        validationWarnings: [],
        repaired: false,
      }),
    });

    expect(response.outfits).toHaveLength(1);
    const diagnostics = response.diagnostics as {
      context?: { candidateCounts?: { footwear?: number } };
    } | undefined;
    expect(diagnostics?.context?.candidateCounts?.footwear).toBe(1);
  });

  it("retrieves style memory by default for outfit generation", async () => {
    let sawStyleMemory = false;
    const response = await handleGenerateOutfitRecommendations("uid", {
      query: "office outfit with black shoes",
      includeDiagnostics: true,
    }, {
      retrieveContext: async () => context(),
      retrieveStyleMemory: async () => ({
        profileSummary: "Prefers black loafers.",
        profileSignals: {
          ...emptyProfileSignals(),
          preferredColors: [{ value: "black", weight: 4 }],
        },
        positiveMemories: [{ id: "m1", text: "Likes black loafers.", strength: 4, confidence: 0.9, type: "positive_preference" }],
        negativeMemories: [],
      }),
      generateValidatedOutfits: async ({ context: generationContext }) => {
        sawStyleMemory = Boolean(generationContext.styleMemory);
        return {
          outfits: [],
          validationErrors: [],
          validationWarnings: [],
          repaired: false,
        };
      },
    });

    expect(sawStyleMemory).toBe(true);
    expect(response.diagnostics?.styleMemory).toBeTruthy();
  });

  it("skips style memory retrieval when useStyleMemory is false", async () => {
    let calledMemory = false;
    await handleGenerateOutfitRecommendations("uid", {
      query: "office outfit with black shoes",
      useStyleMemory: false,
    }, {
      retrieveContext: async () => context(),
      retrieveStyleMemory: async () => {
        calledMemory = true;
        return null;
      },
      generateValidatedOutfits: async () => ({
        outfits: [],
        validationErrors: [],
        validationWarnings: [],
        repaired: false,
      }),
    });

    expect(calledMemory).toBe(false);
  });
});

test("bounds the full UTF-8 envelope without dropping hard references or a repair",()=>{
  const part={text:""};
  const body={schema:"s".repeat(4000),input:[part]};
  const brief={userQuery:"Keep this layer. 雨",requestedOutfitCount:2,weatherNow:"cold",
    hardConstraints:{requiredItemIds:["locked"],preservedRoleItemIds:{top:["pinned"]},warmLayerItemIds:["warm"]},
    candidatesByRole:{top:[...Array.from({length:90},(_,i)=>({itemId:String(i),name:"雨".repeat(180),reason:"duplicate"})),
      ...["locked","pinned","warm"].map(itemId=>({itemId}))]}};
  const repair="\n\nRepair instruction:\nPreserve locks";
  part.text=JSON.stringify(brief)+repair;
  expect(Buffer.byteLength(JSON.stringify(body))).toBeGreaterThan(35904);
  boundOutfitRequest(body,part);
  expect(Buffer.byteLength(JSON.stringify(body))).toBeLessThanOrEqual(35400);
  expect(part.text.endsWith(repair)).toBe(true);
  const bounded=JSON.parse(part.text.slice(0,-repair.length));
  expect(bounded.userQuery).toBe(brief.userQuery);
  expect(bounded.candidatesByRole.top.map((i:{itemId:string})=>i.itemId)).toEqual(expect.arrayContaining(["0","1","locked","pinned","warm"]));
  body.schema="S".repeat(36000);
  expect(()=>boundOutfitRequest(body,part)).toThrow(/too large/);
});

describe("internal Luna rehearsal", () => {
  const base = process.env;
  beforeEach(() => {
    process.env = {...base, FUNCTIONS_EMULATOR: "true", GCLOUD_PROJECT: "demo-aura-beta",
      AURA_INTERNAL_STYLIST: "luna-low"};
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.FIREBASE_CONFIG;
    delete process.env.AURA_OUTFIT_GENERATION_MODEL;
  });
  afterEach(() => { process.env = base; });
  const input = normalizeOutfitGenerationInput({query: "office outfit", occasion: "office", count: 1});

  it("pins the first and repair request to the same bounded non-storing configuration", async () => {
    const client = openAiClient([invalidPayload(), validPayload()]);
    const result = await generateValidatedOutfitsFromContext(input, context(), {client, repair:true});
    expect(result.repaired).toBe(true);
    expect(client.calls).toHaveLength(2);
    for (const request of client.calls) {
      expect(request).toMatchObject({model:"gpt-6-luna", reasoning:{effort:"low"}, store:false,
        service_tier:"default", max_output_tokens:3072,
        text:{format:{type:"json_schema",name:"aura_outfit_recommendations"}}});
    }
  });

  it("applies the larger reviewed cap to three requested looks", async () => {
    const client = openAiClient([validPayload()]);
    await generateValidatedOutfitsFromContext({...input, count: 3}, context(), {client});
    expect(client.calls[0]).toMatchObject({max_output_tokens: 4096});
  });

  it.each([
    {FUNCTIONS_EMULATOR:"false"}, {GCLOUD_PROJECT:"other"}, {GOOGLE_CLOUD_PROJECT:"other"},
    {FIREBASE_CONFIG:JSON.stringify({projectId:"other"})}, {FIREBASE_CONFIG:"broken"}, {AURA_INTERNAL_STYLIST:"auto"},
  ])("refuses unsafe or unknown opt-in settings %j", async values => {
    Object.assign(process.env, values);
    const client = openAiClient([validPayload()]);
    await expect(generateValidatedOutfitsFromContext(input, context(), {client})).rejects.toThrow(/internal stylist/i);
    expect(client.calls).toHaveLength(0);
  });

  it("leaves ordinary defaults and explicit existing model overrides intact", async () => {
    delete process.env.AURA_INTERNAL_STYLIST;
    const client = openAiClient([validPayload()]);
    await generateValidatedOutfitsFromContext(input, context(), {client});
    process.env.AURA_OUTFIT_GENERATION_MODEL = "existing-override";
    await generateValidatedOutfitsFromContext(input, context(), {client});
    expect(client.calls[0]).toMatchObject({model:"gpt-5.4-mini"});
    expect(client.calls[1]).toMatchObject({model:"existing-override"});
    for (const request of client.calls) expect(request).not.toHaveProperty("reasoning");
  });
});

it("prefers date trousers and respects intentional streetwear and required pieces", () => {
  const ctx = context();
  ctx.candidates.bottom.push(candidate("graphic", "bottom", "Black graphic wide-leg trousers"));
  const input = normalizeOutfitGenerationInput({ query: "Give me an outfit for a date night" });
  expect(occasionBottoms(input, ctx).map(c => c.itemId)).toEqual(["trousers"]);
  expect(occasionBottoms({ ...input, requiredItemIds: ["graphic"] }, ctx)).toHaveLength(2);
  expect(occasionBottoms(normalizeOutfitGenerationInput({ query: "streetwear date night" }), ctx)).toHaveLength(2);
  expect(occasionBottoms({ ...input, avoidItemIds: ["trousers"] }, ctx)).toHaveLength(2);
});
it("keeps actual closet gaps separate from irrelevant snow advice", () => {
  const input = { ...normalizeOutfitGenerationInput({ query: "a date night" }), weatherContext: {condition: "snow"} };
  const gaps = ["A documented snow-protective outer layer", "Footwear with documented snow grip", "A belt"];
  expect(relevantMissingItems(gaps, input)).toEqual(["A belt"]);
  expect(relevantMissingItems(gaps, {...input, userText:"walking outside in snow"})).toEqual(gaps);
  expect(relevantMissingItems(gaps, {...input, userText:"indoors, no snow"})).toEqual(["A belt"]);
});

it.each(["Give me an outfit for a date", "Give me an outfit for a date night", "An indoor date"])(
  "returns a card for %s even with freezing ambient weather and no heavy coat", async query => {
    const input = normalizeOutfitGenerationInput({ query, occasion: "date", weatherContext: { tempF: 25, condition: "Snow" } });
    const ctx = context();
    ctx.retrievalPlan = buildOutfitRetrievalPlan(input);
    const payload = JSON.parse(validPayload());
    Object.assign(payload.outfits[0], { title: "Dinner Date", occasion: "date",
      missingItems: ["A warm layer for the cold conditions", "Snow boots"] });
    const client = openAiClient([JSON.stringify(payload)]);
    const result = await generateValidatedOutfitsFromContext(input, ctx, { client });
    expect(result.outfits[0].items.map(i => i.itemId)).toEqual(["shirt", "trousers", "loafers"]);
    expect(result.outfits[0].missingItems).toEqual([]);
    expect(client.calls).toHaveLength(1);
  });

it("repairs a rejected date draft with eligible closet pieces and never reuses an invented ID", async () => {
  const input = normalizeOutfitGenerationInput({ query: "Give me an outfit for a date", weatherContext: {tempF: 32} });
  const ctx = context();
  ctx.retrievalPlan = buildOutfitRetrievalPlan(input);
  ctx.candidates.bottom.unshift(candidate("sweats", "bottom", "Graphic wide-leg trousers"));
  const result = await generateValidatedOutfitsFromContext(input, ctx, { client: openAiClient([invalidPayload()]), repair: false });
  expect(result.outfits[0].items.map(i => i.itemId)).toEqual(["shirt","trousers","loafers"]);
});
