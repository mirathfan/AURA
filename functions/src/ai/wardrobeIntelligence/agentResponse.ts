import { groundOutfitSurface, groundOutfitText, outfitEvidenceLimit } from "../../../../shared/auraGrounding";
import type {
  AuraAgentExplanation,
  AuraAgentFeedbackResult,
  AuraAgentStyleMemorySummary,
  AuraStylingAgentResponse,
  AuraStylingAgentState,
} from "./agentTypes";
import { normalizeOutfitRoleAlias } from "./outfitRole";
import type { OutfitLaundryNotices, ValidatedOutfitItem } from "./outfitTypes";
import { warmLayerItemIds } from "./outfitValidation";
import type { StyleMemoryContextResponse } from "./styleMemoryTypes";

const CLIENT_VECTOR_KEYS = new Set([
  "embeddingVector",
  "embeddingRaw",
  "_values",
  "vector",
  "rawVector",
  "queryVector",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown, fallback = ""): string {
  const result = String(value ?? fallback).trim();
  return result || fallback;
}

function objectArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is Record<string, unknown> => isRecord(entry))
    : [];
}

function fieldRecord(value: unknown): Record<string, unknown> | undefined {
  return isRecord(value) ? value : undefined;
}

export function sanitizeAgentResponse<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeAgentResponse(entry)) as T;
  }
  if (!isRecord(value)) return value;
  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (CLIENT_VECTOR_KEYS.has(key)) continue;
    output[key] = sanitizeAgentResponse(entry);
  }
  return output as T;
}

export function buildStyleMemorySummary(
  styleMemory: StyleMemoryContextResponse | null | undefined,
  warnings: string[] = [],
): AuraAgentStyleMemorySummary | undefined {
  if (!styleMemory) {
    return warnings.length
      ? {
        profileSummary: "",
        positiveMemoryCount: 0,
        negativeMemoryCount: 0,
        warnings,
      }
      : undefined;
  }
  return {
    profileSummary: styleMemory.profileSummary,
    positiveMemoryCount: styleMemory.positiveMemories.length,
    negativeMemoryCount: styleMemory.negativeMemories.length,
    warnings,
  };
}

export function buildExplanationFromOutfit(previousOutfit: unknown): AuraAgentExplanation {
  const outfit = fieldRecord(previousOutfit);
  const items = objectArray(outfit?.items);
  return {
    ...(text(outfit?.outfitId) ? { outfitId: text(outfit?.outfitId) } : {}),
    ...(text(outfit?.title) ? { title: text(outfit?.title) } : {}),
    itemRationales: items.map((item) => ({
      itemId: text(item.itemId),
      name: text(item.name, "Closet item"),
      role: text(item.role ?? item.allowedRole ?? item.category, "item"),
      reason: text(item.reason, "Selected because it fits the outfit request and closet context."),
    })),
    ...(isRecord(outfit?.scoreBreakdown) ? { scoreBreakdown: sanitizeAgentResponse(outfit?.scoreBreakdown) } : {}),
  };
}

export function buildFeedbackResult(state: AuraStylingAgentState): AuraAgentFeedbackResult {
  return {
    feedbackType: state.intent?.constraints.feedbackType,
    recorded: Boolean(state.feedbackResult),
    message: state.feedbackResult
      ? "Feedback was recorded into style memory."
      : "Feedback could not be recorded.",
  };
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// A plain sentence the user must see whenever something they asked for is in
// the laundry. Written here, not by the model, so it is always accurate.
export function laundryNoticeText(notices: OutfitLaundryNotices | undefined | null): string {
  if (!notices) return "";
  const parts: string[] = [];
  if (notices.namedInLaundry.length) {
    const many = notices.namedInLaundry.length > 1;
    parts.push(
      `Your ${joinNames(notices.namedInLaundry)} ${many ? "are" : "is"} in the laundry, so I left ${many ? "them" : "it"} out. ` +
      `Tell me if ${many ? "they're" : "it's"} clean and I'll use ${many ? "them" : "it"}.`,
    );
  }
  if (notices.selectedInLaundry.length) {
    const many = notices.selectedInLaundry.length > 1;
    parts.push(
      `Heads up: your ${joinNames(notices.selectedInLaundry)} ${many ? "are" : "is"} marked as in the laundry. ` +
      `I used ${many ? "them" : "it"} because you picked ${many ? "them" : "it"}.`,
    );
  }
  return parts.join(" ");
}

function laundryNotice(state: AuraStylingAgentState): string {
  return laundryNoticeText(state.context?.diagnostics.laundryNotices);
}

// Describe the validated card even if the generator omitted its coat or a repair changed it.
function coldWalkEditMessage(state: AuraStylingAgentState): string | undefined {
  const outfit = state.outfits?.[0];
  if (state.intent?.mode !== "refine_outfit" || !outfit || !state.input || !state.context) return undefined;
  const warmIds = warmLayerItemIds(state.input, state.context);
  const layer = outfit.items.find((item) => warmIds?.includes(item.itemId));
  if (!layer) return undefined;

  const otherPieces = outfit.items.filter((item) => item.itemId !== layer.itemId).map((item) => item.name.split(/\\s+[—–]\\s+/)[0]);
  const lead = (state.outfits?.length ?? 0) > 1 ? "For the first look, wear" : "Wear";
  return `${lead} your ${joinNames(otherPieces)} with the ${layer.name} for warmth.`;
}

function buildMessage(state: AuraStylingAgentState, base = buildBaseMessage(state)): string {
  const mode = state.intent?.mode ?? "unknown";
  const notice = mode === "generate_outfit" || mode === "refine_outfit" ? laundryNotice(state) : "";
  return notice ? `${base} ${notice}` : base;
}

function buildBaseMessage(state: AuraStylingAgentState): string {
  const mode = state.intent?.mode ?? "unknown";
  if (mode === "unknown") {
    return "I could not map that to a supported styling action yet.";
  }
  if (mode === "explain_outfit") {
    const title = text((state.request.previousOutfit as Record<string, unknown> | undefined)?.title, "that outfit");
    return `Here is why ${title} works.`;
  }
  if (mode === "feedback") {
    return state.feedbackResult ? "Got it. I saved that as style memory." : "I need an outfit before I can record feedback.";
  }
  const count = state.outfits?.length ?? 0;
  if (!count) return "I could not generate an outfit from the current closet context.";
  if (state.stylistMessage) return state.stylistMessage;
  const lead = state.outfits?.[0]?.title ?? "your first outfit";
  return count === 1
    ? `I found one closet-based option: ${lead}.`
    : `I found ${count} closet-based options. First up: ${lead}.`;
}

function suggestedActions(state: AuraStylingAgentState) {
  const mode = state.intent?.mode ?? "unknown";
  if (mode === "generate_outfit" || mode === "refine_outfit") {
    return [
      {
        id: "refine-less-formal",
        label: "Make it less formal",
        type: "refine" as const,
        payload: { mode: "refine_outfit", query: "make it less formal" },
      },
      {
        id: "explain",
        label: "Explain this outfit",
        type: "explain" as const,
        payload: { mode: "explain_outfit" },
      },
      {
        id: "more-like-this",
        label: "More like this",
        type: "feedback" as const,
        payload: { mode: "feedback", feedbackType: "more_like_this" },
      },
    ];
  }
  if (mode === "explain_outfit") {
    return [
      {
        id: "refine",
        label: "Refine this outfit",
        type: "refine" as const,
        payload: { mode: "refine_outfit" },
      },
      {
        id: "save-feedback",
        label: "Save as preference",
        type: "feedback" as const,
        payload: { mode: "feedback", feedbackType: "save" },
      },
    ];
  }
  if (mode === "feedback") {
    return [
      {
        id: "generate-updated",
        label: "Generate with updated memory",
        type: "generate" as const,
        payload: { mode: "generate_outfit" },
      },
    ];
  }
  return [
    {
      id: "generate-outfit",
      label: "Try an outfit request",
      type: "generate" as const,
      payload: { mode: "generate_outfit" },
    },
  ];
}

// A mixed sentence about the old and new shoes may be removed during grounding.
// Only reconstruct the change when the two cards prove an exact one-pair swap.
function replacementShoe(previous: Record<string, unknown>[], current: ValidatedOutfitItem[]): string {
  const isShoe = (item: {role?: unknown}) => normalizeOutfitRoleAlias(item.role) === "footwear";
  const before = previous.filter(isShoe);
  const after = current.filter(isShoe);
  if (before.length !== 1 || after.length !== 1 || !text(before[0].itemId) ||
      !after[0].itemId || before[0].itemId === after[0].itemId) return "";
  const rest = (items: {role?: unknown; itemId?: unknown}[]) =>
    items.filter(item => !isShoe(item)).map(item => text(item.itemId)).sort();
  const left = rest(previous);
  const right = rest(current);
  if (!left.length || left.length !== right.length || left.some((id, i) => !id || id !== right[i])) return "";
  return text(after[0].name).split(/\s+[—–]\s+/)[0];
}

function alreadyNamedShoe(message: string, shoe: string): boolean {
  if (message.toLowerCase().includes(shoe.toLowerCase())) return true;
  // "Brown leather boots" can describe "Brown Leather Chelsea Boots".
  const words: string[] = shoe.toLowerCase().match(/[a-z]+/g) ?? [];
  const kind = words.at(-1);
  if (!kind || !/^(?:boots|flats|loafers|sneakers|heels|sandals|oxfords|shoes)$/.test(kind)) return false;
  return message.toLowerCase().split(/[.!?,;]/).some(clause => {
    const terms: string[] = clause.match(/[a-z]+/g) ?? [];
    const at = terms.indexOf(kind);
    return at > 0 && terms.slice(Math.max(0, at - 3), at).some(term => words.slice(0, -1).includes(term));
  });
}

export function buildAgentResponse(state: AuraStylingAgentState): AuraStylingAgentResponse {
  if (!state.intent) {
    throw new Error("Cannot build agent response before intent classification.");
  }
  const memoryWarnings = state.diagnostics.warnings.filter((warning) => /style memory/i.test(warning));
  const intent = state.intent;
  const evidenceCandidates = state.context ? Object.values(state.context.candidates).flat() : [];
  const brief = `${state.request.query ?? state.input?.query ?? ""} ${state.request.conversationContext?.session?.currentOccasion ?? ""} ${state.request.conversationContext?.session?.weather?.condition ?? ""} ${state.input?.weather ?? ""}`;
  const evidence = {candidates: evidenceCandidates, query: [brief,state.input?.query?.split(". Recent chat/card context:")[0]].filter(Boolean).join(" "),
    previousItems: objectArray(state.request.previousOutfit?.items), occasion: state.input?.occasion ?? intent.constraints.occasion,
    requiredIds: state.input?.requiredItemIds,
    hasEditBase: intent.mode === "refine_outfit" && Array.isArray(state.request.previousOutfit?.items) && state.request.previousOutfit.items.length > 0};
  state = {...state, outfits: state.outfits?.map(outfit => groundOutfitSurface(outfit, evidence))};
  const coldFallback = coldWalkEditMessage(state);
  const first = state.outfits?.[0];
  const groundedEdit = coldFallback && first && state.stylistMessage
    ? groundOutfitText(state.stylistMessage, first.items, evidence) : "";
  // Preserve the weather correction when a generator omits the actual warm layer.
  const warmIds = coldFallback && state.input && state.context ? warmLayerItemIds(state.input, state.context) : null;
  const warmLayer = first?.items.find(i=>warmIds?.includes(i.itemId));
  const editMessage = groundedEdit && warmLayer && warmLayer.name.toLowerCase().split(/\s+/).slice(-1).some(n=>groundedEdit.toLowerCase().includes(n))
    ? groundedEdit : coldFallback;
  const response: AuraStylingAgentResponse = {
    mode: intent.mode,
    intent,
    message: buildMessage(state, editMessage),
    // Preserve grounded edit and laundry details when the app formats the chat reply.
    messageSource: (editMessage || state.stylistMessage || laundryNotice(state)) && state.outfits?.length ? "stylist" : "template",
    suggestedActions: suggestedActions(state),
    ...(state.input?.count ? {requestedCount: state.input.count} : {}),
    ...(state.outfits ? { outfits: state.outfits } : {}),
    ...(buildStyleMemorySummary(state.styleMemory, memoryWarnings)
      ? { styleMemorySummary: buildStyleMemorySummary(state.styleMemory, memoryWarnings) }
      : {}),
    ...(state.request.includeDiagnostics ? { diagnostics: state.diagnostics } : {}),
  };
  if (response.outfits?.[0]) {
    const items = response.outfits[0].items;
    response.message = groundOutfitText(response.message, items, evidence) || response.outfits[0].explanation;
    if (evidence.hasEditBase && response.outfits.length === 1) {
      const shoe = replacementShoe(evidence.previousItems, items);
      if (shoe && !alreadyNamedShoe(response.message, shoe)) {
        const note = `I switched to ${shoe}.`;
        if (groundOutfitText(note, items, evidence) === note) {
          response.message = [response.message, note].filter(Boolean).join(" ");
          response.messageSource = "stylist";
        }
      }
    }
    // Keep the caution once in chat and keep rendered cards from repeating it.
    const warnings = new Set<string>();
    for (const outfit of response.outfits) {
      const caution = outfitEvidenceLimit(outfit.items, brief);
      if (!caution) continue;
      warnings.add(caution);
      outfit.explanation = outfit.explanation.replace(caution, "").trim();
    }
    for (const warning of warnings) {
      if (!response.message.includes(warning)) response.message += " " + warning;
    }
  }
  return sanitizeAgentResponse(response);
}

export function buildExplanationResponse(state: AuraStylingAgentState): AuraStylingAgentResponse {
  if (!state.intent) {
    throw new Error("Cannot build explanation response before intent classification.");
  }
  const response: AuraStylingAgentResponse = {
    mode: "explain_outfit",
    intent: state.intent,
    message: buildMessage(state),
    suggestedActions: suggestedActions(state),
    explanation: buildExplanationFromOutfit(state.request.previousOutfit),
    ...(state.request.includeDiagnostics ? { diagnostics: state.diagnostics } : {}),
  };
  return sanitizeAgentResponse(response);
}

export function buildFeedbackResponse(state: AuraStylingAgentState): AuraStylingAgentResponse {
  if (!state.intent) {
    throw new Error("Cannot build feedback response before intent classification.");
  }
  const response: AuraStylingAgentResponse = {
    mode: "feedback",
    intent: state.intent,
    message: buildMessage(state),
    suggestedActions: suggestedActions(state),
    feedback: buildFeedbackResult(state),
    ...(state.request.includeDiagnostics ? { diagnostics: state.diagnostics } : {}),
  };
  return sanitizeAgentResponse(response);
}

export function buildFallbackAgentResponse(state: AuraStylingAgentState): AuraStylingAgentResponse {
  if (!state.intent) {
    throw new Error("Cannot build fallback response before intent classification.");
  }
  const response: AuraStylingAgentResponse = {
    mode: "unknown",
    intent: state.intent,
    message: buildMessage(state),
    suggestedActions: suggestedActions(state),
    ...(state.request.includeDiagnostics ? { diagnostics: state.diagnostics } : {}),
  };
  return sanitizeAgentResponse(response);
}
