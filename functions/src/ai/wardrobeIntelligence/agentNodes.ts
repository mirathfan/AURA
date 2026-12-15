import { reduceAuraSessionContext, sessionFromConversation } from "../../../../shared/auraConversationState";
import { HttpsError } from "firebase-functions/v2/https";
import { overridesUsualStylePreferences } from "../../../../shared/auraConversationIntent";
import { loadAuraUserProfile } from "../../shared/loadAuraUserProfile";
import { pickOutfitUserPreferences, type OutfitUserPreferences } from "./outfitSignals";
import { classifyAuraStylingAgentIntent, resolveRequestedOutfitCount } from "./agentIntent";
import {
  buildAgentResponse,
  buildExplanationResponse,
  buildFallbackAgentResponse,
  buildFeedbackResponse,
} from "./agentResponse";
import {
  normalizeOutfitGenerationInput,
  retrieveOutfitGenerationContext,
  type RetrieveOutfitContextDeps,
} from "./outfitContext";
import { normalizeOutfitRoleAlias } from "./outfitRole";
import { unavailableRefinementConstraints } from "./outfitValidation";
import { logger } from "../../shared/logger";
import { generateValidatedOutfitsWithRetry } from "./outfitGeneration";
import { safeRecordAuraMetricEvent } from "./metrics";
import {
  outfitStyleMemoryContextFromResponse,
  recordStyleMemoryFeedback,
  retrieveStyleMemoryContextForUser,
  type RecordStyleMemoryDeps,
  type RetrieveStyleMemoryDeps,
} from "./styleMemory";
import type {
  NormalizedOutfitGenerationInput,
  OutfitGenerationContext,
  OutfitValidationWarning,
  ValidatedOutfit,
} from "./outfitTypes";
import type { StyleMemoryContextResponse } from "./styleMemoryTypes";
import type {
  AuraAgentErrorLike,
  AuraStylingAgentState,
} from "./agentTypes";

export type AuraAgentDeps = RetrieveOutfitContextDeps & RetrieveStyleMemoryDeps & RecordStyleMemoryDeps & {
  financial?: import("./agentFinancial").FinancialAgentDeps;
  wishlist?: import("./agentWishlist").WishlistAgentDeps;
  wardrobeAnalysis?: import("./agentWardrobeAnalysis").WardrobeAnalysisDeps;
  shopping?: import("./agentShopping").StylistShoppingDeps;
  retrieveStyleMemory?: (
    uid: string,
    input: NormalizedOutfitGenerationInput,
    state: AuraStylingAgentState
  ) => Promise<StyleMemoryContextResponse | null>;
  retrieveOutfitContext?: (
    uid: string,
    input: NormalizedOutfitGenerationInput,
    state: AuraStylingAgentState
  ) => Promise<OutfitGenerationContext>;
  generateOutfits?: (args: {
    input: NormalizedOutfitGenerationInput;
    context: OutfitGenerationContext;
    state: AuraStylingAgentState;
  }) => Promise<{
    outfits: ValidatedOutfit[];
    validationErrors: string[];
    validationWarnings: OutfitValidationWarning[];
    repaired: boolean;
    stylistMessage?: string;
  }>;
  loadUserPreferences?: (uid: string) => Promise<OutfitUserPreferences | null>;
  recordFeedback?: (
    uid: string,
    input: {
      query?: string;
      occasion?: string;
      formality?: string;
      outfit?: Record<string, unknown>;
      outfitId?: string;
      feedbackType: NonNullable<AuraStylingAgentState["intent"]>["constraints"]["feedbackType"];
      selectedItemIds?: string[];
      note?: string;
    },
    state: AuraStylingAgentState
  ) => Promise<unknown>;
};

type AgentNode = (
  state: AuraStylingAgentState,
  deps: AuraAgentDeps
) => Promise<AuraStylingAgentState> | AuraStylingAgentState;

function cleanText(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function previousOutfitField(state: AuraStylingAgentState, field: string): string {
  const previous = state.request.previousOutfit;
  if (!previous || typeof previous !== "object" || Array.isArray(previous)) return "";
  return cleanText((previous as Record<string, unknown>)[field]);
}

function selectedOutfitRef(state: AuraStylingAgentState) {
  const context = state.request.conversationContext;
  if (!context?.selectedOutfitId) return undefined;
  // Generated IDs such as "outfit-2" can repeat in another assistant turn.
  const matching = context.priorOutfitRefs.filter((ref) => ref.outfitId === context.selectedOutfitId).reverse();
  const items = state.request.previousOutfit?.items;
  if (Array.isArray(items)) {
    const ids = new Set(items.map((item) => cleanText(item?.itemId)).filter(Boolean));
    const exact = matching.find((ref) => ref.itemIds.length === ids.size && ref.itemIds.every((id) => ids.has(id)));
    if (exact) return exact;
  }
  return matching[0];
}

function selectedOutfitContext(state: AuraStylingAgentState): string {
  const context = state.request.conversationContext;
  if (!context) return "";
  const selectedRef = selectedOutfitRef(state);
  const refs = [
    selectedRef ? `Selected outfit: ${[
      selectedRef.index ? `outfit ${selectedRef.index}` : "",
      selectedRef.title,
      selectedRef.occasion ? `occasion ${selectedRef.occasion}` : "",
      selectedRef.formality ? `formality ${selectedRef.formality}` : "",
      selectedRef.vibe ? `vibe ${selectedRef.vibe}` : "",
      selectedRef.itemIds.length ? `itemIds ${selectedRef.itemIds.join(", ")}` : "",

    ].filter(Boolean).join("; ")}` : "",
    context.priorOutfitRefs.length
      ? `Recent outfit cards: ${context.priorOutfitRefs
        .slice(-4)
        .map((entry) => [
          entry.index ? `outfit ${entry.index}` : entry.outfitId,
          entry.title,
          entry.itemIds.length ? `items ${entry.itemIds.join(", ")}` : "",
        ].filter(Boolean).join(" - "))
        .filter(Boolean)
        .join(" | ")}`
      : "",
    context.feedbackSignals.length ? `Recent feedback: ${context.feedbackSignals.slice(-6).join(" | ")}` : "",
  ].filter(Boolean);
  return refs.join(" ");
}

function selectedOutfitField(state: AuraStylingAgentState, field: "occasion" | "formality" | "vibe"): string {
  return cleanText(selectedOutfitRef(state)?.[field]);
}

function recentTurnContext(state: AuraStylingAgentState): string {
  const turns = state.request.conversationContext?.recentTurns ?? [];
  if (!turns.length) return "";
  return turns
    .filter(turn => turn.role === "user")
    .slice(-3)
    .map((turn) => `${turn.role}: ${cleanText(turn.text).slice(0, 600)}`)
    .join(" | ");
}

function nonAnyFormality(value: unknown): string {
  const text = cleanText(value);
  return text && text !== "any" ? text : "";
}

function errorMessage(error: unknown): string {
  const candidate = error as AuraAgentErrorLike;
  return typeof candidate?.message === "string" ? candidate.message : String(error);
}

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as { code?: unknown };
  return typeof candidate.code === "string" ? candidate.code : undefined;
}

function styleMemoryIndexWarning(error: unknown): string | null {
  const code = errorCode(error);
  const message = errorMessage(error);
  const details = error && typeof error === "object"
    ? JSON.stringify((error as { details?: unknown }).details ?? {})
    : "{}";
  const combined = `${message} ${details}`;
  if (code === "failed-precondition" && /\b(index|vector|embedding)\b/i.test(combined)) {
    return "Style memory unavailable: its index is not ready.";
  }
  if (/\b(style memory|memory).*\b(index|vector)\b/i.test(combined)) {
    return "Style memory unavailable: its index is not ready.";
  }
  return null;
}

function assertMinimumContext(context: OutfitGenerationContext) {
  if (context.diagnostics.missingRequiredRoles.length) {
    throw new HttpsError("failed-precondition", "Not enough ready closet items to generate a complete outfit.", {
      missingRequiredRoles: context.diagnostics.missingRequiredRoles,
      candidateCounts: context.diagnostics.candidateCounts,
    });
  }
}

function agentOutfitQuery(state: AuraStylingAgentState): string {
  const intent = state.intent;
  const requestQuery = cleanText(state.request.query);
  const base = requestQuery || intent?.query || "closet outfit";
  const previousOccasion = previousOutfitField(state, "occasion") || selectedOutfitField(state, "occasion");
  const nextOccasion = intent?.constraints.occasion;
  if (nextOccasion && previousOccasion && nextOccasion.toLowerCase() !== previousOccasion.toLowerCase() &&
      /\b(new (?:occasion|brief)|start over|instead for)\b/i.test(base)) {
    // A fresh brief for another occasion should not inherit the previous day's weather or pieces.
    return base;
  }
  const context = [
    state.request.conversationContext?.session ? `Active brief: ${JSON.stringify((({currentOccasion,weather,eventDay,activity,walkingMinutes,environment,preferredFit,vibeForThisSession,formality,colorConstraints,rejectedTerms,oneTurnOverride,wardrobeScope}) => ({currentOccasion,weather,eventDay,activity,walkingMinutes,environment,preferredFit,vibeForThisSession,formality,colorConstraints,rejectedTerms,oneTurnOverride,wardrobeScope}))(state.request.conversationContext.session))}` : "",
    selectedOutfitContext(state),
    recentTurnContext(state),
  ].filter(Boolean).join(" ");
  const contextSuffix = context ? ` Recent chat/card context: ${context}` : "";
  if (intent?.mode !== "refine_outfit") return `${base}.${contextSuffix}`.trim();
  const avoid = intent.constraints.avoidItemIds.length
    ? ` Exclude these item IDs from the edited look: ${intent.constraints.avoidItemIds.join(", ")}.`
    : "";
  return `${base}.${avoid}${contextSuffix}`;
}

function outfitInputFromState(state: AuraStylingAgentState): NormalizedOutfitGenerationInput {
  if (!state.intent) throw new Error("Cannot build outfit input before intent classification.");
  const previousItems = Array.isArray(state.request.previousOutfit?.items) ? state.request.previousOutfit.items : [];
  const editedRoles = new Set(previousItems.filter(item => state.intent!.constraints.avoidItemIds.includes(String(item.itemId))).map(item => normalizeOutfitRoleAlias(item.role)));
  const exactEdit = editedRoles.size > 0 && /\b(?:only|just|nothing else)\b|\bkeep (?:everything|all)(?: else)?\b/i.test(state.request.query ?? "");
  const preservedRoleItemIds = exactEdit ? Object.fromEntries(["top","bottom","footwear","outerwear","accessory","one_piece"].filter(role => !editedRoles.has(role as import("./outfitTypes").OutfitRole)).map(role => [role, previousItems.filter(item => normalizeOutfitRoleAlias(item.role) === role).map(item => String(item.itemId))])) : undefined;
  return normalizeOutfitGenerationInput({
    preservedRoleItemIds,
    query: agentOutfitQuery(state),
    userText: cleanText(state.request.query),
    count: resolveRequestedOutfitCount(state.request),
    occasion: state.request.occasion ||
      state.intent.constraints.occasion ||
      previousOutfitField(state, "occasion") ||
      selectedOutfitField(state, "occasion"),
    weather: state.request.weather || state.intent.constraints.weather,
    weatherContext: state.request.conversationContext?.session?.weather?.tempF !== undefined
      ? {...state.request.weatherContext, ...state.request.conversationContext.session.weather}
      : state.request.weatherContext,
    recentItemIds: state.request.conversationContext?.session?.recentItemIds,
    localDate: state.request.localDate,
    formality: nonAnyFormality(state.request.formality) ||
      nonAnyFormality(state.intent.constraints.formality) ||
      nonAnyFormality(previousOutfitField(state, "formality")) ||
      nonAnyFormality(selectedOutfitField(state, "formality")) ||
      state.intent.constraints.formality,
    preferredColors: state.intent.constraints.preferredColors,
    requiredColors: state.intent.constraints.requiredColors,
    requiredCategories: state.intent.constraints.requiredCategories,
    requiredItemIds: state.intent.constraints.selectedItemIds,
    avoidItemIds: state.intent.constraints.avoidItemIds,
    avoidTerms: state.intent.constraints.avoidTerms,
    includeDiagnostics: state.request.includeDiagnostics === true,
    useStyleMemory: state.request.useStyleMemory !== false && !overridesUsualStylePreferences(cleanText(state.request.query)),
  });
}

// Stated preferences improve the outfit but are never required to produce one.
async function safeLoadUserPreferences(uid: string, deps: AuraAgentDeps): Promise<OutfitUserPreferences | null> {
  try {
    if (deps.loadUserPreferences) return await deps.loadUserPreferences(uid);
    return pickOutfitUserPreferences(await loadAuraUserProfile(uid));
  } catch {
    return null;
  }
}

export const classifyIntentNode: AgentNode = (state) => {
  const context = state.request.conversationContext;
  const session = reduceAuraSessionContext(context?.session ?? sessionFromConversation(context?.recentTurns ?? []), state.request.query ?? "");
  const request = {...state.request, conversationContext: {
    recentTurns: context?.recentTurns ?? [], priorOutfitRefs: context?.priorOutfitRefs ?? [],
    selectedItemIds: context?.selectedItemIds ?? [], feedbackSignals: context?.feedbackSignals ?? [], ...context, session,
  }};
  return {...state, request, intent: classifyAuraStylingAgentIntent(request)};
};

export const resolveRefinementContextNode: AgentNode = (state) => {
  if (!state.request.previousOutfit) {
    return {
      ...state,
      diagnostics: {
        ...state.diagnostics,
        warnings: [
          ...state.diagnostics.warnings,
          "Refinement requested without a previous outfit; falling back to a fresh generation.",
        ],
      },
    };
  }
  return state;
};

export const retrieveStyleMemoryNode: AgentNode = async (state, deps) => {
  const input = outfitInputFromState(state);
  if (!input.useStyleMemory) {
    return {
      ...state,
      input,
      styleMemory: null,
    };
  }
  try {
    const styleMemory = deps.retrieveStyleMemory
      ? await deps.retrieveStyleMemory(state.uid, input, state)
      : await retrieveStyleMemoryContextForUser(state.uid, {
        query: input.query,
        occasion: input.occasion,
        formality: input.formality,
        limit: 8,
        respectInputOccasion: true,
      }, deps);
    await safeRecordAuraMetricEvent(state.uid, {
      type: "style_memory_retrieved",
      retrievedCount: (styleMemory?.positiveMemories.length ?? 0) + (styleMemory?.negativeMemories.length ?? 0),
    });
    return {
      ...state,
      input,
      styleMemory,
    };
  } catch (error) {
    const warning = styleMemoryIndexWarning(error);
    if (!warning) throw error;
    return {
      ...state,
      input,
      styleMemory: null,
      diagnostics: {
        ...state.diagnostics,
        warnings: [...state.diagnostics.warnings, warning],
      },
    };
  }
};

export const retrieveOutfitContextNode: AgentNode = async (state, deps) => {
  const input = state.input ?? outfitInputFromState(state);
  const [context, userPreferences] = await Promise.all([
    deps.retrieveOutfitContext
      ? deps.retrieveOutfitContext(state.uid, input, state)
      : retrieveOutfitGenerationContext(state.uid, input, deps),
    safeLoadUserPreferences(state.uid, deps),
  ]);
  const contextWithMemory: OutfitGenerationContext = {
    ...context,
    ...(state.styleMemory ? { styleMemory: outfitStyleMemoryContextFromResponse(state.styleMemory) } : {}),
    ...(userPreferences ? { userPreferences } : {}),
    ...(overridesUsualStylePreferences(cleanText(state.request.query)) ? { styleMemory: undefined,
      userPreferences: userPreferences?.wardrobeMode ? { wardrobeMode: userPreferences.wardrobeMode } : undefined } : {}),
  };
  const instruction = cleanText(state.request.query);
  if (/\b(?:back to|return to|use|stick to) (?:my )?(?:normal|usual|regular) (?:palette|colou?rs?)\b/i.test(instruction)) {
    input.avoidTerms = [...new Set([...input.avoidTerms, ...(userPreferences?.avoidedColors ?? [])])];
  }
  const sessionFit = state.request.conversationContext?.session?.preferredFit;
  if (sessionFit) contextWithMemory.userPreferences = {...contextWithMemory.userPreferences, preferredFit: sessionFit, fitPreferences: {tops: sessionFit, bottomsLeg: sessionFit}};
  if (state.intent?.mode === "refine_outfit") {
    const previous = state.request.previousOutfit?.items;
    const replacingFootwear = Array.isArray(previous) && previous.some((item) =>
      item && normalizeOutfitRoleAlias(item.role ?? item.allowedRole ?? item.category) === "footwear" &&
      input.avoidItemIds.includes(cleanText(item.itemId)));
    const missing = unavailableRefinementConstraints(input, contextWithMemory, replacingFootwear);
    if (missing.length) {
      throw new HttpsError("failed-precondition", "Requested edit is unavailable.", { unavailableRefinements: missing });
    }
  }
  assertMinimumContext(contextWithMemory);
  return {
    ...state,
    input,
    context: contextWithMemory,
    diagnostics: {
      ...state.diagnostics,
      retrievalPlan: contextWithMemory.retrievalPlan,
      contextDiagnostics: contextWithMemory.diagnostics,
    },
  };
};

export const generateOutfitsNode: AgentNode = async (state, deps) => {
  if (!state.input || !state.context) {
    throw new Error("Cannot generate outfits before retrieval context is available.");
  }
  const generated = deps.generateOutfits
    ? await deps.generateOutfits({ input: state.input, context: state.context, state })
    : await generateValidatedOutfitsWithRetry(state.input, state.context, {
      // An exact edit already receives one schema repair. Regenerating the
      // identical locked brief again adds latency without more valid choices.
      ...(state.input.preservedRoleItemIds ? {maxAttempts: 1} : {}),
      onValidationFailure: (info) => logger.warn("[AURA_STYLING_AGENT] outfit validation failed", info),
    });
  return {
    ...state,
    outfits: generated.outfits,
    validationErrors: generated.validationErrors,
    validationWarnings: generated.validationWarnings,
    repaired: generated.repaired,
    stylistMessage: generated.stylistMessage,
    diagnostics: {
      ...state.diagnostics,
      validationErrors: generated.validationErrors,
      validationWarnings: generated.validationWarnings,
      repaired: generated.repaired,
    },
  };
};

export const buildAgentResponseNode: AgentNode = (state) => ({
  ...state,
  response: buildAgentResponse(state),
});

export const buildExplanationResponseNode: AgentNode = (state) => ({
  ...state,
  response: buildExplanationResponse(state),
});

export const recordFeedbackNode: AgentNode = async (state, deps) => {
  const feedbackType = state.intent?.constraints.feedbackType;
  if (!feedbackType) {
    throw new HttpsError("invalid-argument", "A feedbackType is required for feedback mode.");
  }
  if (!state.request.previousOutfit) {
    throw new HttpsError("invalid-argument", "previousOutfit is required for feedback mode.");
  }
  const input = {
    query: cleanText(state.request.query) || state.intent?.constraints.occasion || "outfit feedback",
    occasion: state.request.occasion || state.intent?.constraints.occasion,
    formality: state.request.formality,
    outfit: state.request.previousOutfit,
    outfitId: state.request.outfitId || cleanText(state.request.previousOutfit.outfitId),
    feedbackType,
    selectedItemIds: state.intent?.constraints.selectedItemIds,
    note: state.request.note,
  };
  const result = deps.recordFeedback
    ? await deps.recordFeedback(state.uid, input, state)
    : await recordStyleMemoryFeedback(state.uid, input, deps);
  await safeRecordAuraMetricEvent(state.uid, {
    type: "style_feedback_recorded",
    feedbackType,
  });
  return {
    ...state,
    feedbackResult: result,
  };
};

export const updateStyleProfileNode: AgentNode = (state) => state;

export const buildFeedbackResponseNode: AgentNode = (state) => ({
  ...state,
  response: buildFeedbackResponse(state),
});

export const fallbackResponseNode: AgentNode = (state) => ({
  ...state,
  response: buildFallbackAgentResponse(state),
});
