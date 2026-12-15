import { groundOutfitText } from "../../../../shared/auraGrounding";
import OpenAI from "../../shared/consentedOpenAI";
import { HttpsError } from "firebase-functions/v2/https";
import { requireOpenAiApiKey } from "../../shared/env";
import { outfitGenerationConfig } from "./config";
import { MAX_OUTFIT_COUNT } from "./outfitContext";
import {
  buildOutfitGenerationDeveloperPrompt,
  buildOutfitGenerationUserPrompt,
  flattenOutfitCandidates,
  type BatchAlternatives,
} from "./outfitPrompt";
import { normalizeOutfitRoleAlias } from "./outfitRole";
import type {
  GeneratedOutfit,
  GeneratedOutfitPayload,
  NormalizedOutfitGenerationInput,
  OutfitGenerationContext,
  OutfitValidationResult,
  OutfitValidationWarning,
  ValidatedOutfit,
} from "./outfitTypes";
import {
  batchBottomChoices,
  closetDateCard,
  buildValidatedOutfitResponse,
  candidateMap,
  warmLayerItemIds,
  validateGeneratedOutfits,
} from "./outfitValidation";

type ResponsesCreateArgs = {
  model: string;
  input: unknown;
  text: unknown;
};

export type OutfitOpenAIClient = {
  responses: {
    create: (args: ResponsesCreateArgs) => Promise<{ output_text?: string | null }>;
  };
};

export type GenerateOutfitsOptions = {
  client?: OutfitOpenAIClient;
  repair?: boolean;
};

type InvalidOutfit = {
  outfit: GeneratedOutfit;
  outfitIndex: number;
  errors: string[];
};

function defaultClient(): OutfitOpenAIClient {
  return new OpenAI({ apiKey: requireOpenAiApiKey() }) as OutfitOpenAIClient;
}

function text(value: unknown, fallback = ""): string {
  return String(value ?? fallback).trim();
}

function arrayOfStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => text(entry)).filter(Boolean);
}

function formality(value: unknown): "casual" | "smart_casual" | "formal" {
  const raw = text(value).toLowerCase().replace(/\s+/g, "_");
  if (raw === "casual" || raw === "formal") return raw;
  return "smart_casual";
}

function generatedOutfitFromUnknown(value: unknown): GeneratedOutfit | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const items = Array.isArray(record.items)
    ? record.items.flatMap((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
      const item = entry as Record<string, unknown>;
      const role = normalizeOutfitRoleAlias(item.role);
      if (role === "unknown") return [];
      const itemId = text(item.itemId);
      if (!itemId) return [];
      return [{
        itemId,
        role: role as GeneratedOutfit["items"][number]["role"],
        reason: text(item.reason, "Selected from closet context."),
      }];
    })
    : [];
  return {
    title: text(record.title, "Closet Outfit"),
    vibe: text(record.vibe, "closet-based"),
    occasion: text(record.occasion, "outfit"),
    formality: formality(record.formality),
    items,
    explanation: text(record.explanation),
    stylingTips: arrayOfStrings(record.stylingTips).slice(0, 5),
    missingItems: arrayOfStrings(record.missingItems).slice(0, 5),
    confidence: Number(record.confidence),
  };
}

export function parseGeneratedOutfitPayload(value: unknown): GeneratedOutfitPayload {
  const payload = typeof value === "string" ? JSON.parse(value) as unknown : value;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { outfits: [] };
  }
  const stylistMessage = text((payload as Record<string, unknown>).stylistMessage).replace(/\s+/g, " ");
  const outfits = Array.isArray((payload as Record<string, unknown>).outfits)
    ? ((payload as Record<string, unknown>).outfits as unknown[]).flatMap((entry) => {
      const outfit = generatedOutfitFromUnknown(entry);
      return outfit ? [outfit] : [];
    })
    : [];
  return { outfits, ...(stylistMessage ? { stylistMessage } : {}) };
}

const MAX_STYLIST_MESSAGE_LENGTH = 280;

// The model's reply is only shown when it still describes the outfit the user
// will see first. Anything doubtful falls back to the neutral template.
export function resolveStylistMessage(args: {
  message: string | undefined;
  firstGenerated: GeneratedOutfit | undefined;
  firstReturned: { items: { itemId: string }[] } | undefined;
  candidateItemIds: string[];
}): string | undefined {
  const message = text(args.message).replace(/\s+/g, " ");
  if (!message || message.length > MAX_STYLIST_MESSAGE_LENGTH) return undefined;
  if (!args.firstGenerated || !args.firstReturned) return undefined;
  const generatedIds = args.firstGenerated.items.map((item) => item.itemId).sort().join("|");
  const returnedIds = args.firstReturned.items.map((item) => item.itemId).sort().join("|");
  if (!generatedIds || generatedIds !== returnedIds) return undefined;
  if (args.candidateItemIds.some((itemId) => itemId.length >= 6 && message.includes(itemId))) return undefined;
  if (/[{}[\]<>]|https?:\/\//i.test(message)) return undefined;
  return message;
}

function outfitSchema(maxOutfits: number) {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      stylistMessage: { type: "string" },
      outfits: {
        type: "array",
        minItems: 1,
        maxItems: maxOutfits,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            title: { type: "string" },
            vibe: { type: "string" },
            occasion: { type: "string" },
            formality: { type: "string", enum: ["casual", "smart_casual", "formal"] },
            items: {
              type: "array",
              minItems: 2,
              maxItems: 6,
              items: {
                type: "object",
                additionalProperties: false,
                properties: {
                  itemId: { type: "string" },
                  role: { type: "string", enum: ["top", "bottom", "footwear", "outerwear", "accessory", "one_piece"] },
                  reason: { type: "string" },
                },
                required: ["itemId", "role", "reason"],
              },
            },
            explanation: { type: "string" },
            stylingTips: {
              type: "array",
              maxItems: 5,
              items: { type: "string" },
            },
            missingItems: {
              type: "array",
              maxItems: 5,
              items: { type: "string" },
            },
            confidence: { type: "number", minimum: 0, maximum: 1 },
          },
          required: [
            "title",
            "vibe",
            "occasion",
            "formality",
            "items",
            "explanation",
            "stylingTips",
            "missingItems",
            "confidence",
          ],
        },
      },
    },
    required: ["stylistMessage", "outfits"],
  };
}

// The model can still name the requested laundry coat even when it correctly omits
// its ID. Build the substitute and its visible prose from the eligible closet rows.
function resolveColdLaundryOutfits(
  payload: GeneratedOutfitPayload,
  input: NormalizedOutfitGenerationInput,
  context: OutfitGenerationContext,
): GeneratedOutfitPayload {
  if (!context.diagnostics.laundryNotices?.needsWarmReplacement) return payload;
  const byId = candidateMap(context);
  const warmIds = warmLayerItemIds(input, context) ?? [];
  const outfits = payload.outfits.map((outfit) => {
    const present = outfit.items.find((item) => warmIds.includes(item.itemId));
    const layer = byId.get(present?.itemId ?? warmIds[0]);
    let items = outfit.items;
    if (layer && !present) {
      // Replace a lighter coat or top in the same slot; all other slots are retained.
      items = [...items.filter((item) => item.role !== layer.role), {
        itemId: layer.itemId, role: layer.role, reason: "Provides warmth for the cold.",
      }];
    }
    const explanation = layer
      ? `I chose the ${layer.name} as the warm layer for this look.`
      : "I couldn’t find a suitable warm replacement layer in your ready closet.";
    return {
      ...outfit,
      items,
      title: layer ? `Layered with the ${layer.name}` : "Available closet pieces",
      explanation,
      stylingTips: [],
      missingItems: layer ? [] : ["A suitable warm layer for the cold"],
    };
  });
  return { outfits, stylistMessage: outfits[0]?.explanation };
}

/** Count the entire wire shape, leaving space for the pinned model, consent
 * wrapper and transport options. Avoid clipping the brief or the JSON schema. */
export function boundOutfitRequest(body: unknown, part: {text: string}) {
  const fits = () => Buffer.byteLength(JSON.stringify(body), "utf8") <= 35_400;
  if (fits()) return;
  const [json, ...repair] = part.text.split("\n\nRepair instruction:\n");
  const data = JSON.parse(json);
  const update = () => {
    part.text = [JSON.stringify(data), ...repair].join("\n\nRepair instruction:\n");
    return fits();
  };
  delete data.outputSchema; // Already supplied as Responses text.format.schema.
  type Row = {itemId: string; [key: string]: unknown};
  const roles = Object.values(data.candidatesByRole) as Row[][];
  for (const item of roles.flat()) {
    delete item.reason;
    for (const [key,value] of Object.entries(item)) {
      if (value == null || (Array.isArray(value) && !value.length)) delete item[key];
    }
  }
  if (update()) return;
  const locks = data.hardConstraints;
  const pinned = new Set([...(locks.requiredItemIds ?? []), ...Object.values(locks.preservedRoleItemIds ?? {}).flat(),
    ...(locks.warmLayerItemIds ?? []), ...(data.batchAlternatives?.bottomItemIds ?? [])]);
  // Retain the highest ranked choices per role and all explicitly bound IDs.
  for (;;) {
    const pool = roles.slice().sort((a,b) => b.length-a.length)
      .find(list => list.some((item,i) => i >= Math.max(1,data.requestedOutfitCount) && !pinned.has(item.itemId)));
    if (!pool) throw new HttpsError("resource-exhausted", "This request is too large. Please narrow the selection.");
    let i = pool.length - 1;
    while (pinned.has(pool[i].itemId)) i--;
    pool.splice(i,1);
    if (update()) return;
  }
}

async function requestOutfitJson(args: {
  client: OutfitOpenAIClient;
  input: NormalizedOutfitGenerationInput;
  context: OutfitGenerationContext;
  repairInstruction?: string;
  batch?: BatchAlternatives;
}): Promise<GeneratedOutfitPayload> {
  const config = outfitGenerationConfig();
  const body = {
    model: config.model,
    ...(config.internalLunaLow || config.liveLunaLow ? {
      reasoning: { effort: "low" },
      service_tier: "default",
      store: false,
      max_output_tokens: args.input.count >= 3 ? 4096 : 3072,
    } : {}),
    input: [
      {
        role: "developer",
        content: buildOutfitGenerationDeveloperPrompt(),
      },
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text:
              buildOutfitGenerationUserPrompt(args.input, args.context, args.batch) +
              (args.repairInstruction ? `\n\nRepair instruction:\n${args.repairInstruction}` : ""),
          },
        ],
      },
    ],
    text: {
      format: {
        type: "json_schema",
        name: "aura_outfit_recommendations",
        schema: outfitSchema(args.batch?.draftCount ?? args.input.count),
      },
    },
  };
  const part = body.input[1].content;
  if (!Array.isArray(part)) throw new Error("Missing styling brief");
  boundOutfitRequest(body, part[0]);
  const response = await args.client.responses.create(body);
  return resolveColdLaundryOutfits(parseGeneratedOutfitPayload(String(response.output_text || "{}")), args.input, args.context);
}

function rewriteOutfitPrefix(value: string, outfitIndex: number): string {
  return value.replace(/^outfit 1:/, `outfit ${outfitIndex + 1}:`);
}

function validateOutfitAtIndex(
  outfit: GeneratedOutfit,
  outfitIndex: number,
  context: OutfitGenerationContext,
  input: NormalizedOutfitGenerationInput,
): OutfitValidationResult {
  const result = validateGeneratedOutfits([outfit], context, input);
  return {
    ...result,
    errors: result.errors.map((error) => rewriteOutfitPrefix(error, outfitIndex)),
    warnings: result.warnings.map((warning) => rewriteOutfitPrefix(warning, outfitIndex)),
    validationWarnings: result.validationWarnings.map((warning) => ({
      ...warning,
      outfitIndex,
      issue: rewriteOutfitPrefix(warning.issue, outfitIndex),
    })),
  };
}

function outfitSignature(outfit: GeneratedOutfit): string {
  return outfit.items
    .map((item) => `${item.itemId}:${item.role}`)
    .sort()
    .join("|");
}

function dropWarning(outfitIndex: number, errors: string[]): OutfitValidationWarning {
  return {
    outfitIndex,
    issue: errors.join(" | ") || "Generated outfit failed validation.",
    action: "dropped",
  };
}

export async function generateOutfitsFromContext(
  input: NormalizedOutfitGenerationInput,
  context: OutfitGenerationContext,
  options: GenerateOutfitsOptions = {},
): Promise<GeneratedOutfitPayload> {
  const client = options.client ?? defaultClient();
  return requestOutfitJson({ client, input, context });
}

export async function generateValidatedOutfitsFromContext(
  input: NormalizedOutfitGenerationInput,
  context: OutfitGenerationContext,
  options: GenerateOutfitsOptions = {},
): Promise<{
  outfits: ValidatedOutfit[];
  validationErrors: string[];
  validationWarnings: OutfitValidationWarning[];
  repaired: boolean;
  stylistMessage?: string;
}> {
  const config = outfitGenerationConfig();
  const client = options.client ?? defaultClient();
  const bottoms = batchBottomChoices(input, context);
  // Rank a small surplus in the same provider call. With exactly N drafts
  // the diversity score could only reorder the N outfits already selected.
  const batch = bottoms.length ? { draftCount: Math.min(input.count + 1, MAX_OUTFIT_COUNT), bottomItemIds: bottoms } : undefined;
  const first = await requestOutfitJson({ client, input, context, batch });
  const validOutfits: GeneratedOutfit[] = [];
  const seenValidOutfits = new Set<string>();
  const invalidOutfits: InvalidOutfit[] = [];
  const payloadErrors = first.outfits.length
    ? []
    : validateGeneratedOutfits(first.outfits, context, input).errors;
  const validationErrors: string[] = [];
  const validationWarnings: OutfitValidationWarning[] = [];
  const repairedOutfitIndexes = new Set<number>();
  let repaired = false;

  first.outfits.forEach((outfit, outfitIndex) => {
    const validation = validateOutfitAtIndex(outfit, outfitIndex, context, input);
    validationWarnings.push(...validation.validationWarnings);
    if (validation.valid && validation.normalizedOutfits[0]) {
      const normalized = validation.normalizedOutfits[0];
      const signature = outfitSignature(normalized);
      if (!seenValidOutfits.has(signature)) {
        seenValidOutfits.add(signature);
        validOutfits.push(normalized);
      }
      return;
    }
    invalidOutfits.push({ outfit, outfitIndex, errors: validation.errors });
  });

  const filledBatch = batch && validOutfits.length >= input.count;
  if (!filledBatch && (invalidOutfits.length || payloadErrors.length) && (options.repair ?? config.enableRepair)) {
    repaired = true;
    const repairPayload = await requestOutfitJson({
      client,
      input,
      context,
      repairInstruction: [
        "Repair only the invalid outfit JSON entries once.",
        "Validation errors:",
        ...payloadErrors,
        ...invalidOutfits.flatMap((entry) => entry.errors),
        "Use only provided candidate itemIds.",
        "Use each item with its exact allowedRole.",
        ...(input.requiredItemIds.length
          ? [`Every repaired outfit must include requiredItemIds: ${input.requiredItemIds.join(", ")}.`]
          : []),
        ...(input.avoidItemIds.length
          ? [`Do not use avoidItemIds: ${input.avoidItemIds.join(", ")}.`]
          : []),
        ...(input.avoidTerms.length
          ? [`Do not use items matching avoidTerms: ${input.avoidTerms.join(", ")}.`]
          : []),
        `Return up to ${invalidOutfits.length} replacement outfit(s), not the already valid outfits.`,
        "Return valid JSON in the same schema.",
      ].join("\n"),
    });
    repairPayload.outfits.forEach((outfit, repairIndex) => {
      const original = invalidOutfits[Math.min(repairIndex, invalidOutfits.length - 1)];
      const outfitIndex = original?.outfitIndex ?? first.outfits.length + repairIndex;
      if (original) repairedOutfitIndexes.add(original.outfitIndex);
      const validation = validateOutfitAtIndex(outfit, outfitIndex, context, input);
      validationWarnings.push(...validation.validationWarnings);
      if (validation.valid && validation.normalizedOutfits[0]) {
        const normalized = validation.normalizedOutfits[0];
        const signature = outfitSignature(normalized);
        if (!seenValidOutfits.has(signature)) {
          seenValidOutfits.add(signature);
          validOutfits.push(normalized);
        }
        validationWarnings.push({
          outfitIndex,
          issue: "Invalid generated outfit was repaired successfully.",
          action: "repaired",
        });
        return;
      }
      validationErrors.push(...validation.errors);
      validationWarnings.push(dropWarning(outfitIndex, validation.errors));
    });
  }

  invalidOutfits.forEach((entry) => {
    if (!repaired || !repairedOutfitIndexes.has(entry.outfitIndex)) {
      validationErrors.push(...entry.errors);
      validationWarnings.push(dropWarning(entry.outfitIndex, entry.errors));
    }
  });
  if ((!repaired || !validOutfits.length) && payloadErrors.length) {
    validationErrors.push(...payloadErrors);
    validationWarnings.push(dropWarning(0, payloadErrors));
  }

  if (!validOutfits.length) {
    const card = closetDateCard(input, context);
    if (card) {
      validOutfits.push(card);
      repaired = true;
    }
  }
  if (!validOutfits.length) {
    throw new HttpsError("failed-precondition", OUTFIT_VALIDATION_FAILURE_MESSAGE, {
      validationErrors,
      validationWarnings,
    });
  }

  const outfits = buildValidatedOutfitResponse(validOutfits, context, input).slice(0, input.count);
  const stylistMessage = repaired || invalidOutfits.length
    ? undefined
    : resolveStylistMessage({
      message: first.stylistMessage,
      firstGenerated: validOutfits[0],
      firstReturned: outfits[0],
      candidateItemIds: flattenOutfitCandidates(context).map((candidate) => candidate.itemId),
    });
  return {
    outfits,
    validationErrors,
    validationWarnings,
    repaired,
    ...(context.diagnostics.laundryNotices?.needsWarmReplacement
      ? { stylistMessage: outfits[0].explanation }
      : stylistMessage ? { stylistMessage: groundOutfitText(stylistMessage, outfits[0].items, {candidates: flattenOutfitCandidates(context), query: input.query, occasion: input.occasion}) || outfits[0].explanation } : {}),
  };
}

export const OUTFIT_VALIDATION_FAILURE_MESSAGE = "Generated outfits failed validation.";

const VALIDATION_REASON_PATTERNS: [string, RegExp][] = [
  ["no_outfits", /no outfits were generated/i],
  ["incomplete_outfit", /must include top \+ bottom \+ footwear/i],
  ["unknown_item", /hallucinated itemId/i],
  ["duplicate_item", /duplicate itemId/i],
  ["avoided_item", /explicitly avoided itemId/i],
  ["avoided_term", /matched avoided term/i],
  ["wrong_role", /allowedRole is/i],
  ["office_weak_top", /office outfit uses weak top/i],
  ["office_weak_footwear", /office outfit uses weak footwear/i],
  ["missing_required_item", /missing required selected itemId/i],
  ["call_budget_exhausted", /model call budget exhausted/i],
];

// Rule names and counts only: safe to log, with no item, query or wardrobe text.
export function summarizeValidationFailure(errors: unknown): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const entry of Array.isArray(errors) ? errors : []) {
    const text = String(entry ?? "");
    const reason = VALIDATION_REASON_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? "other";
    counts[reason] = (counts[reason] ?? 0) + 1;
  }
  return counts;
}

export function isOutfitValidationFailure(error: unknown): error is HttpsError {
  return error instanceof HttpsError &&
    error.code === "failed-precondition" &&
    error.message === OUTFIT_VALIDATION_FAILURE_MESSAGE;
}

// One request never makes more than this many outfit model calls in total,
// counting every first attempt, repair pass and retry.
export const OUTFIT_MAX_MODEL_CALLS_PER_REQUEST = 4;
// A new attempt is not started this long after the first one began, so a slow
// provider cannot push the request past the app's own timeout.
export const OUTFIT_RETRY_DEADLINE_MS = 18_000;

// A rejected outfit is usually a one-off: the same request often passes on the
// next try. Retry on the server so the user does not see a failure for it.
// The retry reuses the same input and context, so every user constraint
// (selected items, avoided items, colours, occasion) applies again unchanged.
// Generation only reads; nothing is saved or recorded here, so a retry cannot
// repeat a user-visible action.
export async function generateValidatedOutfitsWithRetry(
  input: NormalizedOutfitGenerationInput,
  context: OutfitGenerationContext,
  options: GenerateOutfitsOptions & {
    maxAttempts?: number;
    maxModelCalls?: number;
    retryDeadlineMs?: number;
    now?: () => number;
    onValidationFailure?: (info: {
      attempt: number;
      maxAttempts: number;
      modelCalls: number;
      willRetry: boolean;
      reasons: Record<string, number>;
    }) => void;
  } = {},
): ReturnType<typeof generateValidatedOutfitsFromContext> {
  const {
    maxAttempts: requestedAttempts,
    maxModelCalls: requestedCalls,
    retryDeadlineMs,
    now = Date.now,
    onValidationFailure,
    ...generationOptions
  } = options;
  const maxAttempts = Math.min(3, Math.max(1, requestedAttempts ?? 2));
  const maxModelCalls = Math.min(OUTFIT_MAX_MODEL_CALLS_PER_REQUEST, Math.max(1, requestedCalls ?? OUTFIT_MAX_MODEL_CALLS_PER_REQUEST));
  const deadlineMs = Math.max(0, retryDeadlineMs ?? OUTFIT_RETRY_DEADLINE_MS);
  const startedAt = now();
  const inner = generationOptions.client ?? defaultClient();
  let modelCalls = 0;
  const client: OutfitOpenAIClient = {
    responses: {
      create: (args) => {
        if (modelCalls >= maxModelCalls) {
          throw new HttpsError("failed-precondition", OUTFIT_VALIDATION_FAILURE_MESSAGE, {
            validationErrors: ["Outfit model call budget exhausted."],
          });
        }
        modelCalls += 1;
        return inner.responses.create(args);
      },
    },
  };
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await generateValidatedOutfitsFromContext(input, context, { ...generationOptions, client });
    } catch (error) {
      if (!isOutfitValidationFailure(error)) throw error;
      const details = error.details as { validationErrors?: unknown } | undefined;
      const willRetry = attempt < maxAttempts &&
        modelCalls < maxModelCalls &&
        now() - startedAt < deadlineMs;
      onValidationFailure?.({
        attempt,
        maxAttempts,
        modelCalls,
        willRetry,
        reasons: summarizeValidationFailure(details?.validationErrors),
      });
      if (!willRetry) throw error;
    }
  }
}
