import { wardrobeFinancialIntent } from "../../shared/wardrobeFinancialIntent";
import { lookDescription, matchesDescription, missingReference } from "../../shared/auraReferences";
import { groundOutfitSurface } from "../../shared/auraGrounding";
import { isExplicitOutfitRequest, isContextualStylingFollowup, isNegativeOutfitFeedback, isPreviousFootwearRequest } from "../../shared/auraConversationIntent";
import { wishlistIntent } from "../../shared/wishlistIntent";
import { wardrobeAnalysisIntent } from "../../shared/wardrobeAnalysisIntent";
import { isShoppingItem, ownedOutfitItemIds, catalogDirective, parseStylistShoppingIntent, stripShoppingSnapshots, type StylistShoppingIntent } from '@/shared/stylistShopping';
import type { AuraChatIntent } from "@/src/lib/auraChatHelpers";
import type {
  AuraAgentFeedbackType,
  AuraAgentConversationContext,
  AuraAgentOutfit,
  AuraAgentOutfitActionState,
  AuraAgentRequest,
  AuraAgentResponse,
  AuraAgentSuggestedAction,
} from "@/src/types/auraAgent";
import type { AuraLook } from "@/src/types/aura";
import { extractRequestedOutfitCount } from "@/src/lib/auraAgentCount";

export { extractRequestedOutfitCount } from "@/src/lib/auraAgentCount";

const VALID_AGENT_MODES = new Set([
  "auto",
  "generate_outfit",
  "refine_outfit",
  "explain_outfit",
  "feedback",
  "unknown",
]);
const VALID_FEEDBACK_TYPES = new Set<AuraAgentFeedbackType>([
  "like",
  "dislike",
  "save",
  "wear",
  "not_my_vibe",
  "more_like_this",
  "less_like_this",
  "too_formal",
  "too_casual",
  "more_formal",
  "more_casual",
  "more_streetwear",
  "less_streetwear",
  "more_color",
  "less_color",
  "prefer_item",
  "avoid_item",
  "manual_note",
]);
const EXPLANATION_RE =
  /\b(?:explain|why|rationale|reason|break\s+down|what\s+makes)\b/i;
const FEEDBACK_RE =
  /\b(?:remember|feedback|liked|loved|disliked|hate|not\s+my\s+vibe|more\s+like\s+this|less\s+like\s+this|save\s+as\s+preference|wore\s+this|wear\s+this)\b/i;

export type AuraAgentActionStateKey =
  | "saved"
  | "worn"
  | "planned"
  | "moreLikeThis"
  | "notMyVibe";

type RouteInput = {
  enabled: boolean;
  prompt: string;
  attachmentCount: number;
  chatIntent: AuraChatIntent;
  hasPreviousOutfit?: boolean;
  shoppingContext?: StylistShoppingIntent;
};

export function shouldRouteToAuraStylingAgent({
  enabled,
  prompt,
  attachmentCount,
  chatIntent,
  hasPreviousOutfit,
  shoppingContext,
}: RouteInput) {
  const text = String(prompt ?? "").trim();
  if (!enabled || !text || attachmentCount > 0) return false;
  if (catalogDirective(text).denied || isExplicitOutfitRequest(text)) return true;
  if (wardrobeFinancialIntent(text) || wishlistIntent(text) || wardrobeAnalysisIntent(text)) return true;
  if (process.env.EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED === "true" &&
      (parseStylistShoppingIntent(text, shoppingContext).permitted || shoppingContext?.permitted)) return true;
  if (
    chatIntent === "GENERATE_OUTFIT" ||
    chatIntent === "GENERATE_MORE" ||
    chatIntent === "STYLE_EXISTING" ||
    chatIntent === "MODIFY_OUTFIT"
  ) {
    return true;
  }
  if (hasPreviousOutfit && (EXPLANATION_RE.test(text) || FEEDBACK_RE.test(text) || isContextualStylingFollowup(text))) return true;
  return false;
}

export function firstAuraAgentOutfit(response?: AuraAgentResponse | null) {
  return response?.outfits?.[0] ?? null;
}

export function findAuraAgentOutfitById(
  response: AuraAgentResponse | null | undefined,
  outfitId: string | null | undefined,
) {
  if (!outfitId) return null;
  return response?.outfits?.find((outfit) => outfit.outfitId === outfitId) ?? null;
}

export function referencedOutfitIndex(text: string) {
  const normalized = String(text ?? "").toLowerCase();
  const number = /\bnumber\s+(one|two|three|four|five|\d+)\b/.exec(normalized);
  if (number) return (/^\d+$/.test(number[1]) ? Number(number[1]) - 1 : ["one","two","three","four","five"].indexOf(number[1]));
  const numeric = normalized.match(/\b(?:outfit|look|option|fit)\s*(\d{1,2})\b/);
  if (numeric) return Number(numeric[1]) - 1;
  if (/\b(?:first|1st)\s+(?:one|outfit|look|option|fit)\b|\b(?:outfit|look|option|fit)\s+(?:one|first|1st)\b/.test(normalized)) {
    return 0;
  }
  if (/\b(?:second|2nd)\s+(?:one|outfit|look|option|fit)\b|\b(?:outfit|look|option|fit)\s+(?:two|second|2nd)\b/.test(normalized)) {
    return 1;
  }
  if (/\b(?:third|3rd)\s+(?:one|outfit|look|option|fit)\b|\b(?:outfit|look|option|fit)\s+(?:three|third|3rd)\b/.test(normalized)) {
    return 2;
  }
  if (/\b(?:fourth|4th)\s+(?:one|outfit|look|option|fit)\b|\b(?:outfit|look|option|fit)\s+four\b/.test(normalized)) return 3;
  if (/\b(?:fifth|5th)\s+(?:one|outfit|look|option|fit)\b|\b(?:outfit|look|option|fit)\s+five\b/.test(normalized)) return 4;
  return null;
}

/** Selecting a displayed option does not need another model generation. */
export function isOutfitSelectionPrompt(prompt: string): boolean {
  const text = String(prompt ?? "").toLowerCase();
  const positional = /\b(?:middle|last|other) (?:one|option|look|outfit)\b/.test(text);
  const descriptive = !!lookDescription(text) && referencedOutfitIndex(text) == null;
  return (referencedOutfitIndex(text) != null || positional || descriptive) &&
    (positional || descriptive || /^\s*(?:option|number|look|outfit) \w+[.!]?$/.test(text) || /\b(?:like|liked|love|prefer|choose|select|pick|use|go with|take|again)\b/.test(text) || /^\s*(?:the )?(?:first|second|third|fourth|fifth) (?:one|look|option)[.!]?\s*$/.test(text)) &&
    !isNegativeOutfitFeedback(text) &&
    // A choice plus a garment constraint still needs the normal edit path.
    (descriptive || !/\bwith\b/.test(text.replace(/\bgo\s+with\b/g, ""))) &&
    !/\b(?:but|except|keep|swap|change|replace|freshen|edit|make|add|remove|without|save|wearing|wore|plan|tomorrow|rate|why|compare|different|leave)\b/.test(text);
}

export function resolveReferencedOutfit(
  text: string,
  response?: AuraAgentResponse | null,
  selectedOutfit?: AuraAgentOutfit | null,
  history: AuraAgentResponse[] = [],
) {
  const index = referencedOutfitIndex(text);
  const batches = [...new Set([...history, ...(response ? [response] : [])])].filter(batch => batch.outfits?.length);
  const earlier = /\b(?:earlier|original|previous)\b/i.test(text);
  const options = batches.at(earlier ? -2 : -1)?.outfits ?? [];
  const signature = (look: AuraAgentOutfit) => JSON.stringify(look.items.map(i => [i.role, i.itemId, i.productRef?.productId]).sort());
  const current = selectedOutfit && [...batches].reverse().flatMap(b => b.outfits ?? []).find(look =>
    look.outfitId === selectedOutfit.outfitId && signature(look) === signature(selectedOutfit));
  if (index != null) return options[index] ?? null;
  if (/\bmiddle (?:one|option|look|outfit)\b/i.test(text)) return options.length >= 3 && options.length % 2 ? options[Math.floor(options.length / 2)] : null;
  if (/\blast (?:one|option|look|outfit)\b/i.test(text)) return options.at(-1) ?? null;
  const description = lookDescription(text);
  if (description) {
    const matching = options.filter(look => matchesDescription(look.items, description));
    return matching.length === 1 ? matching[0] : null;
  }
  if (/\bother (?:one|outfit|look|option)\b/i.test(text)) {
    const choices = [...batches].reverse().find(b => (b.outfits?.length ?? 0) > 1)?.outfits ?? [];
    const remaining = current ? choices.filter(look => signature(look) !== signature(current)) : [];
    return remaining.length === 1 ? remaining[0] : null;
  }
  if (selectedOutfit && !current) return null;
  return current ?? (options.length === 1 ? options[0] : null);
}

// The caller already verified that every unaffected item ID matches. Restore the
// historical card order while retaining the current metadata for those items.
function restoreRoleItems(current: AuraAgentOutfit, previous: AuraAgentOutfit, matchesRole: (item: AuraAgentOutfit['items'][number]) => boolean) {
  const unchanged = new Map(current.items.filter(item => !matchesRole(item)).map(item => [item.itemId, item]));
  return previous.items.map(item => matchesRole(item) ? item : unchanged.get(item.itemId) ?? item);
}

/** Resolve an undo only from an earlier owned card with the same other pieces. */
export function restorePreviousFootwear(
  prompt: string,
  current: AuraAgentOutfit | null | undefined,
  history: AuraAgentResponse[],
): AuraAgentOutfit | null {
  if (!isPreviousFootwearRequest(prompt) || !current || current.items.some(isShoppingItem)) return null;
  const isShoe = (item: AuraAgentOutfit['items'][number]) => ['footwear', 'shoes', 'shoe'].includes(item.role ?? item.allowedRole ?? item.category);
  const otherIds = (outfit: AuraAgentOutfit) => outfit.items.filter(item => !isShoe(item)).map(item => item.itemId).sort().join('|');
  const shoeIds = (outfit: AuraAgentOutfit) => outfit.items.filter(isShoe).map(item => item.itemId).sort().join('|');
  for (const response of [...history].reverse()) {
    // Generated IDs are local to a response (often "outfit-1"). Composition,
    // not the repeated ID, distinguishes an earlier version of the same look.
    const matches = (response.outfits ?? []).filter(outfit =>
      !outfit.items.some(isShoppingItem) && otherIds(outfit) === otherIds(current) &&
      shoeIds(outfit) && shoeIds(outfit) !== shoeIds(current));
    if (matches.length > 1) return null; // Several earlier choices need explicit selection.
    if (matches.length === 1) return { ...current, items: restoreRoleItems(current, matches[0], isShoe) };
  }
  return null;
}

export function resolveLocalOutfitAction(
  prompt: string,
  response: AuraAgentResponse | null | undefined,
  selectedOutfit: AuraAgentOutfit | null | undefined,
  history: AuraAgentResponse[],
): { response: AuraAgentResponse | null; clarification: string } | null {
  const text = prompt.toLowerCase();
  const selection = isOutfitSelectionPrompt(prompt);
  const role = /\b(?:shoes?|footwear|boots?|sneakers?|loafers?)\b/.test(text) ? 'footwear'
    : /\b(?:pants|trousers|jeans|bottom)\b/.test(text) ? 'bottom'
      : /\b(?:jacket|coat|outerwear)\b/.test(text) ? 'outerwear'
        : /\b(?:top|shirt|tee|sweater)\b/.test(text) ? 'top' : undefined;
  const restoration = isPreviousFootwearRequest(prompt) || (!!role && /\b(?:previous|earlier|original)\b/.test(text) && /\b(?:use|bring|restore|back|return|revert|from earlier)\b/.test(text));
  const undo = /^\s*(?:actually[, ]+)?(?:undo(?: that)?|go back|revert(?: that)?|forget that|(?:use )?(?:the )?previous outfit)[.!]?\s*$/.test(text);
  const keepOnly = /^\s*(?:please )?keep (?:everything|all (?:the )?other (?:pieces|items)) else[.!]?\s*$/.test(text);
  const other = !selection && /^\s*(?:(?:use|choose|select|i like) )?(?:the )?other one[.!]?\s*$/.test(text);
  const color = /^\s*(?:(?:use|choose|select|i like|i meant) )?(?:the )?(brown|black|blue|white|green|red) one[.!]?\s*$/.exec(text)?.[1];
  // Read independent role references in the same displayed batch. Ambiguous
  // sources or missing slots must not be delegated to a fresh generation.
  const parts = [...text.matchAll(/\b(top|shirt|bottom|trousers|pants|shoes|footwear|jacket|coat) from (?:the )?((?:number |option |look )?(?:one|two|three|four|five|first|second|third|fourth|fifth|\d+))\b/g)];
  if (parts.length > 1) {
    const choices = response?.outfits ?? [];
    const slot = (s: string) => /shoes|footwear/.test(s) ? 'footwear' : /bottom|trousers|pants/.test(s) ? 'bottom' : /jacket|coat/.test(s) ? 'outerwear' : 'top';
    const unchanged = /\b(first|second|third|fourth|fifth) (top|shirt|bottom|trousers|pants|shoes|footwear|jacket|coat)\b/.exec(text);
    const base = unchanged ? choices[referencedOutfitIndex(unchanged[1]+" look") ?? -1] : undefined;
    const invalid = {response:null, clarification:"Which look should I start with, and which piece should I change?"};
    if (!response || !base || base.items.some(isShoppingItem) || !base.items.some(i => i.role === slot(unchanged![2]))) return invalid;
    const used = new Set([slot(unchanged![2])]);
    const items = [...base.items];
    for (const [,name, choice] of parts) {
      const index = referencedOutfitIndex(choice) ?? referencedOutfitIndex("option "+choice);
      const role = slot(name);
      const matches = choices[index ?? -1]?.items.filter(i => i.role === role && !isShoppingItem(i));
      if (used.has(role) || matches?.length !== 1 || items.filter(i=>i.role===role).length!==1) return invalid;
      used.add(role);
      items[items.findIndex(i=>i.role === role)] = matches[0];
    }
    const message = "Combined " + items.map(i=>i.name).join(", ") + ".";
    const look = groundOutfitSurface({...base,items,title:"Combined look",explanation:message,stylingTips:[]});
    return {clarification:"",response:{...response,mode:"refine_outfit",requestedCount:1,message,messageSource:"action",outfits:[look]}};
  }
  const combine = /\bcombine\b/.test(text) && /\bfirst\b/.test(text) && /\bsecond\b/.test(text) && !!role;
  const reference = resolveReferencedOutfit(prompt, response, selectedOutfit, history);
  const explicit = referencedOutfitIndex(prompt) !== null || !!lookDescription(text) || /\b(?:middle|last|other) (?:one|option|outfit|look)\b/.test(text);
  if (!combine && !restoration && !undo && ((explicit && !reference) || missingReference(prompt, reference?.items ?? []))) {
    return {response: null, clarification: "I can’t identify that look in this chat. Which outfit or piece should I use?"};
  }
  if (!selection && !restoration && !undo && !other && !color && !combine && !keepOnly) return null;
  const current = reference;
  let outfit = selection || keepOnly ? current : null;
  const batches = [...history, ...(response && !history.includes(response) ? [response] : [])];
  const signature = (look: AuraAgentOutfit, except?: string) => look.items.filter(item => item.role !== except).map(item => item.itemId).sort().join('|');
  if (restoration && current && role) {
    const ordered = /\boriginal\b/.test(text) ? batches : [...batches].reverse();
    for (const batch of ordered) {
      const matches = batch.outfits?.filter(look => !look.items.some(isShoppingItem) && signature(look, role) === signature(current, role) && signature(look) !== signature(current)) ?? [];
      const versions = [...new Map(matches.map(look => [signature(look), look])).values()];
      if (versions.length > 1) break;
      if (versions.length === 1) { outfit = {...current, items: restoreRoleItems(current, versions[0], item => item.role === role)}; break; }
    }
  }
  if (undo && current) {
    for (const batch of [...batches].reverse()) {
      const alternatives = batch.outfits?.filter(look => signature(look) !== signature(current)) ?? [];
      if (alternatives.length > 1) break;
      if (alternatives.length === 1) { outfit = alternatives[0]; break; }
    }
  }
  const choices = [...batches].reverse().find(batch => (batch.outfits?.length ?? 0) > 1)?.outfits ?? response?.outfits ?? [];
  if (other || color) {
    const matches = choices.filter(look => color ? look.items.some(item => item.colors?.includes(color)) : current && signature(look) !== signature(current));
    if (matches.length === 1) outfit = matches[0];
  }
  if (combine && choices.length >= 2 && role && !choices.slice(0,2).some(look => look.items.some(isShoppingItem))) {
    const replacement = choices[0].items.filter(item => item.role === role);
    if (replacement.length === 1) outfit = {...choices[1], items: [...choices[1].items.filter(item => item.role !== role), ...replacement]};
  }
  const source = [...history, ...(response ? [response] : [])].reverse()
    .find(batch => batch.outfits?.includes(current!)) ?? response;
  const clarification = selection || other || color || combine ? "Which outfit would you like to use? Please choose an available option." :
    `Which previous ${role === 'footwear' ? 'shoes' : role || 'outfit'} do you mean? I couldn't find one exact earlier choice for this outfit.`;
  if (!outfit || !source) return { response: null, clarification };
  if (outfit.items.some(isShoppingItem) && !selection) return {response: null, clarification};
  const changed = current ? outfit.items.filter(item => !current.items.some(prior => prior.itemId === item.itemId)) : [];
  const actionText = selection || other || color ? `Selected ${outfit.title}.`
    : keepOnly ? `Kept ${outfit.title} unchanged.`
      : undo ? `Restored ${outfit.title}.`
      : `${restoration ? `Restored the previous ${role === 'footwear' ? 'shoes' : role}` : 'Used'}: ${changed.map(item => item.name).join(' and ') || 'the earlier pieces'}; the other pieces stay the same.`;
  if (!selection && !other && !color) outfit = groundOutfitSurface({...outfit, explanation: actionText}, {candidates: batches.flatMap(batch => batch.outfits?.flatMap(look => look.items) ?? [])});
  return { clarification, response: {
    ...source,
    selectedCardId: outfit.outfitId,
    mode: "refine_outfit",
    intent: { ...source.intent, mode: "refine_outfit", query: prompt, normalizedQuery: prompt.toLowerCase() },
    message: actionText,
    messageSource: "action",
    requestedCount: 1,
    outfits: [outfit],
  } };
}

export function auraAgentOutfitItemIds(outfit?: AuraAgentOutfit | null) {
  return ownedOutfitItemIds(outfit?.items ?? []);
}

export function buildAgentPreviousOutfit(outfit: AuraAgentOutfit): Record<string, unknown> {
  return {
    outfitId: outfit.outfitId,
    title: outfit.title,
    vibe: outfit.vibe,
    occasion: outfit.occasion,
    formality: outfit.formality,
    shoppingContext: outfit.shoppingContext,
    ownedBaseline: outfit.ownedBaseline ? buildAgentPreviousOutfit(outfit.ownedBaseline as AuraAgentOutfit) : undefined,
    items: outfit.items.map((item) => isShoppingItem(item) ? stripShoppingSnapshots(item) : ({
      itemId: item.itemId,
      name: item.name,
      role: item.role,
      allowedRole: item.allowedRole,
      category: item.category,
      subcategory: item.subcategory,
      colors: item.colors,
      imageUrl: item.imageUrl,
      reason: item.reason,
    })),
    explanation: outfit.explanation,
    stylingTips: outfit.stylingTips,
    missingItems: outfit.missingItems,
  };
}

export function buildAgentPreviousOutfitFromAuraLook(look: AuraLook): Record<string, unknown> {
  return {
    outfitId: look.id ?? undefined,
    title: look.lookTitle,
    vibe: look.vibe,
    occasion: look.occasion ?? undefined,
    items: (look.pieces ?? []).map((piece) => ({
      itemId: piece.itemId ?? undefined,
      name: piece.itemName,
      role: piece.role === "shoes" ? "footwear" : piece.role,
      category: piece.role === "shoes" ? "footwear" : piece.role,
      imageUrl: piece.imageUrl ?? undefined,
      reason: look.shortExplanation || look.stylingNote || "",
    })),
    explanation: look.shortExplanation,
    stylingTips: look.stylingNote ? [look.stylingNote] : [],
    missingItems: look.addToComplete ?? [],
  };
}

function cleanText(value: unknown, fallback = "") {
  return String(value ?? fallback).trim() || fallback;
}

function isAuraAgentMode(value: unknown): value is NonNullable<AuraAgentRequest["mode"]> {
  return VALID_AGENT_MODES.has(cleanText(value).toLowerCase());
}

function isAuraAgentFeedbackType(value: unknown): value is AuraAgentFeedbackType {
  return VALID_FEEDBACK_TYPES.has(cleanText(value).toLowerCase() as AuraAgentFeedbackType);
}

function feedbackTypeFromAction(action: AuraAgentSuggestedAction): AuraAgentFeedbackType | undefined {
  const payloadFeedbackType = action.payload?.feedbackType;
  if (isAuraAgentFeedbackType(payloadFeedbackType)) return payloadFeedbackType;
  const normalized = `${action.id} ${action.label}`.toLowerCase();
  if (isNegativeOutfitFeedback(normalized)) return "not_my_vibe";
  if (/\bwear|wore|worn\b/.test(normalized)) return "wear";
  if (/\bsave|saved|preference\b/.test(normalized)) return "save";
  if (/\bmore\s+like\b/.test(normalized)) return "more_like_this";
  if (/\bless\s+like\b/.test(normalized)) return "less_like_this";
  if (/\bnot\s+my\s+vibe\b/.test(normalized)) return "not_my_vibe";
  if (/\blike|love\b/.test(normalized)) return "like";
  if (/\bdislike|hate\b/.test(normalized)) return "dislike";
  return undefined;
}

export function auraAgentFeedbackTypeFromAction(
  action: AuraAgentSuggestedAction,
): AuraAgentFeedbackType | undefined {
  return feedbackTypeFromAction(action);
}

export function auraAgentActionStateKey(
  action: AuraAgentSuggestedAction,
): AuraAgentActionStateKey | null {
  const feedbackType = feedbackTypeFromAction(action);
  if (action.payload?.action === "plan_outfit") return "planned";
  if (feedbackType === "save") return "saved";
  if (feedbackType === "wear") return "worn";
  if (feedbackType === "more_like_this") return "moreLikeThis";
  if (feedbackType === "not_my_vibe" || feedbackType === "dislike") return "notMyVibe";
  return null;
}

export function auraAgentActionSuccessPatch(
  action: AuraAgentSuggestedAction,
  extra: Partial<AuraAgentOutfitActionState> = {},
): Partial<AuraAgentOutfitActionState> {
  const key = auraAgentActionStateKey(action);
  if (!key) return { updatedAt: Date.now(), ...extra };
  return { [key]: true, updatedAt: Date.now(), ...extra };
}

export function decorateAuraAgentActionForState(
  action: AuraAgentSuggestedAction,
  state?: AuraAgentOutfitActionState | null,
): AuraAgentSuggestedAction {
  if (!state) return action;
  const key = auraAgentActionStateKey(action);
  if (key === "saved" && state.saved) return { ...action, label: "Saved", disabled: true };
  if (key === "worn" && state.worn) return { ...action, label: "Worn", disabled: true };
  if (key === "planned" && state.planned) return { ...action, label: "Planned", disabled: true };
  if (key === "moreLikeThis" && state.moreLikeThis) {
    return { ...action, label: "Preference saved", disabled: true };
  }
  if (key === "notMyVibe" && state.notMyVibe) return { ...action, label: "Noted", disabled: true };
  return action;
}

export function buildAuraAgentActionRequest({
  action,
  outfit,
  fallbackQuery,
}: {
  action: AuraAgentSuggestedAction;
  outfit?: AuraAgentOutfit | null;
  fallbackQuery?: string | null;
}): AuraAgentRequest | null {
  if (action.type === "debug" && !__DEV__) return null;
  const payload = action.payload ?? {};
  const payloadMode = payload.mode;
  const mode = isAuraAgentMode(payloadMode)
    ? payloadMode
    : action.type === "refine"
      ? "refine_outfit"
      : action.type === "explain"
        ? "explain_outfit"
        : action.type === "feedback"
          ? "feedback"
          : action.type === "generate"
            ? "generate_outfit"
            : "auto";
  const query = cleanText(payload.query, cleanText(fallbackQuery, action.label));
  const previousOutfit = outfit ? buildAgentPreviousOutfit(outfit) : undefined;
  const feedbackType = mode === "feedback" ? feedbackTypeFromAction(action) : undefined;
  const feedbackSelectedItemIds = mode === "feedback" ? auraAgentOutfitItemIds(outfit) : [];

  if (mode === "feedback" && (!previousOutfit || !feedbackType)) return null;
  if ((mode === "refine_outfit" || mode === "explain_outfit") && !previousOutfit) return null;

  return {
    mode,
    query,
    previousOutfit,
    outfitId: outfit?.outfitId,
    feedbackType,
    ...(feedbackSelectedItemIds.length ? { selectedItemIds: feedbackSelectedItemIds } : {}),
    useStyleMemory: true,
  };
}

// A user can reject a piece from one displayed look while editing another.
// Keep that exclusion on the outgoing turn only, outside durable preferences.
function rejectedDisplayedPieces(prompt: string, looks: AuraAgentOutfit[]) {
  const ordinal = ["first", "second", "third", "fourth", "fifth"];
  const ids = new Set<string>();
  for (const clause of prompt.toLowerCase().split(/[.!?;,]|\b(?:but|and then)\b/)) {
    if (!/\b(?:repetitive|tired of|avoid|skip|don['’]t (?:like|use|want)|dislike|stop using|sick of)\b/.test(clause) ||
        /\b(?:not|aren['’]t|isn['’]t) (?:too )?repetitive\b/.test(clause)) continue;
    const position = /\b(first|second|third|fourth|fifth|last)\b/.exec(clause)?.[1];
    if (!position) continue;
    const look = position === "last" ? looks.at(-1) : looks[ordinal.indexOf(position)];
    const role = /\b(?:shoes|footwear|boots|sneakers|loafers|flats)\b/.test(clause) ? "footwear"
      : /\b(?:trousers|pants|jeans|skirt|bottom)\b/.test(clause) ? "bottom"
        : /\b(?:coat|jacket|outerwear)\b/.test(clause) ? "outerwear"
          : /\b(?:shirt|tee|top|sweater)\b/.test(clause) ? "top" : null;
    if (!role) continue;
    const matches = look?.items.filter(item => !isShoppingItem(item) &&
      (item.role === role || (role === "footwear" && /^(?:shoe|shoes)$/.test(item.role ?? ""))));
    if (matches?.length === 1) ids.add(matches[0].itemId);
  }
  return [...ids];
}

export function buildAuraAgentInitialRequest({
  prompt,
  chatIntent,
  previousAgentOutfit,
  previousAuraLook,
  selectedItemIds,
  conversationContext,
  displayedOutfits,
  previousShoppingContext,
}: {
  prompt: string;
  chatIntent: AuraChatIntent;
  previousAgentOutfit?: AuraAgentOutfit | null;
  previousAuraLook?: AuraLook | null;
  selectedItemIds?: string[];
  conversationContext?: AuraAgentConversationContext;
  displayedOutfits?: AuraAgentOutfit[];
  previousShoppingContext?: StylistShoppingIntent;
}): AuraAgentRequest {
  const previousOutfitData = previousAgentOutfit
    ? buildAgentPreviousOutfit(previousAgentOutfit)
    : previousAuraLook
      ? buildAgentPreviousOutfitFromAuraLook(previousAuraLook)
      : previousShoppingContext
        ? { shoppingContext: previousShoppingContext, items: [] }
        : undefined;
  const previousOutfit = previousOutfitData && previousShoppingContext
    ? {...previousOutfitData, shoppingContext: previousShoppingContext}
    : previousOutfitData;
  const text = String(prompt ?? "").trim();
  const requestedCount = extractRequestedOutfitCount(text);
  const rejected = rejectedDisplayedPieces(text, displayedOutfits ?? []);
  if (conversationContext && rejected.length) {
    const session = conversationContext.session ?? {updatedAt: 0};
    conversationContext = {...conversationContext, session: {...session,
      rejectedItemIds: [...new Set([...rejected, ...(session.rejectedItemIds ?? [])])].slice(0, 12),
    }};
  }
  const mode =
    EXPLANATION_RE.test(text) && previousOutfit
      ? "explain_outfit"
      : FEEDBACK_RE.test(text) && previousOutfit
        ? "feedback"
        : chatIntent === "STYLE_EXISTING" || chatIntent === "MODIFY_OUTFIT" || chatIntent === "GENERATE_MORE" ||
          (previousOutfit && isContextualStylingFollowup(text))
          ? "refine_outfit"
          : "generate_outfit";

  return {
    mode,
    query: text,
    count: requestedCount ?? (chatIntent === "GENERATE_MORE" ? 3 : 1),
    previousOutfit,
    outfitId:
      previousAgentOutfit?.outfitId ??
      (previousAuraLook?.id ? String(previousAuraLook.id) : undefined),
    feedbackType: mode === "feedback" ? feedbackTypeFromAction({
      id: "prompt-feedback",
      label: text,
      type: "feedback",
    }) ?? "like" : undefined,
    selectedItemIds,
    conversationContext,
    useStyleMemory: true,
  };
}
