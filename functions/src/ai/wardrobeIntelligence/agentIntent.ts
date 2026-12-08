import { compoundOccasion } from "../../../../shared/auraOccasions";
import { parseFootwearSwap } from "./footwearSwap";
import { isContextualStylingFollowup, requestsTransitionLook, isNegativeOutfitFeedback, outfitExclusionClauses } from "../../../../shared/auraConversationIntent";
import { normalizeOutfitRoleAlias } from "./outfitRole";
import { isWorkOccasion } from "./outfitSignals";
import type { WardrobeRetrievalFormality } from "./retrievalTypes";
import type { OutfitRole } from "./outfitTypes";
import type { FeedbackType } from "./styleMemoryTypes";
import type {
  AuraStylingAgentIntent,
  AuraStylingAgentMode,
  AuraStylingAgentRequest,
  AuraStylingAgentRequestMode,
} from "./agentTypes";

const VALID_MODES = new Set<AuraStylingAgentMode>([
  "generate_outfit",
  "refine_outfit",
  "explain_outfit",
  "feedback",
  "unknown",
]);

const VALID_FEEDBACK_TYPES = new Set<FeedbackType>([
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
const COUNT_WORDS: Record<string, number> = {
  one: 1,
  single: 1,
  two: 2,
  couple: 2,
  three: 3,
  few: 3,
  four: 4,
  five: 5,
};
const COUNT_TARGET_RE = "(?:outfits?|looks?|options?|fits?|directions?|alternatives?)";
const BETWEEN_WORDS_RE = "(?:\\s+[a-z]+){0,3}";
const NUMBER_COUNT_RE = new RegExp(`\\b(\\d{1,2})${BETWEEN_WORDS_RE}\\s+${COUNT_TARGET_RE}\\b`, "i");
const WORD_COUNT_RE = new RegExp(
  `\\b(?:a\\s+)?(${Object.keys(COUNT_WORDS).join("|")})${BETWEEN_WORDS_RE}\\s+${COUNT_TARGET_RE}\\b`,
  "i",
);
const MORE_COUNT_RE = new RegExp(
  `\\b(?:a\\s+)?(\\d{1,2}|${Object.keys(COUNT_WORDS).join("|")})\\s+more\\b`,
  "i",
);

const COLOR_WORDS = [
  "black",
  "white",
  "blue",
  "navy",
  "gray",
  "grey",
  "brown",
  "tan",
  "beige",
  "cream",
  "green",
  "red",
  "orange",
  "yellow",
  "pink",
  "purple",
];

const ROLE_WORDS: Record<OutfitRole, RegExp> = {
  top: /\b(top|shirt|tee|t-shirt|polo|blouse|sweater|hoodie)\b/,
  bottom: /\b(bottom|pants|trousers|jeans|shorts|skirt)\b/,
  footwear: /\b(shoe|shoes|sneaker|sneakers|loafer|loafers|boot|boots|footwear)\b/,
  outerwear: /\b(jacket|coat|outerwear|blazer|overshirt|layer)\b/,
  accessory: /\b(accessory|watch|belt|bag|cap|hat|jewelry)\b/,
  one_piece: /\b(dress|jumpsuit|one piece|one-piece|one_piece)\b/,
};
const AVOID_TERM_PATTERNS: Record<string, RegExp> = {
  sandals: /\b(sandal|sandals|slides?)\b/,
  hoodies: /\b(hoodie|hoodies|hooded sweatshirt)\b/,
  "graphic tees": /\b(graphic tee|graphic t shirt|graphic tshirt)\b/,
  "tank tops": /\b(tank|tank top|sleeveless|vest top)\b/,
  sneakers: /\b(sneaker|sneakers|trainers?)\b/,
  loafers: /\b(loafer|loafers)\b/,
  shorts: /\b(short|shorts)\b/,
};

function cleanText(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function normalizedText(value: unknown): string {
  return cleanText(value)
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clampRequestedOutfitCount(count: number): number {
  return Math.max(1, Math.min(5, Math.round(count)));
}

export function extractRequestedOutfitCount(query: string): number | undefined {
  const text = normalizedText(String(query ?? "").replace(/[^a-z0-9\s_-]/gi, " "));
  if (!text) return undefined;
  const separate = text.match(/\bone (?:[\w-]+ ){1,3}(?:idea|look|outfit)\b/g);
  if (separate && separate.length > 1) return Math.min(5, separate.length);
  const numeric = text.match(NUMBER_COUNT_RE);
  if (numeric?.[1]) {
    const count = Number.parseInt(numeric[1], 10);
    return Number.isFinite(count) ? clampRequestedOutfitCount(count) : undefined;
  }
  const word = text.match(WORD_COUNT_RE)?.[1];
  if (word) return clampRequestedOutfitCount(COUNT_WORDS[word] ?? 1);
  const more = text.match(MORE_COUNT_RE)?.[1];
  if (!more) return undefined;
  const count = Number.parseInt(more, 10);
  return Number.isFinite(count) ? clampRequestedOutfitCount(count) : clampRequestedOutfitCount(COUNT_WORDS[more] ?? 1);
}

export function resolveRequestedOutfitCount(request: AuraStylingAgentRequest): number | undefined {
  const explicit = Number(request.count);
  if (Number.isFinite(explicit) && explicit > 0) return clampRequestedOutfitCount(explicit);
  return extractRequestedOutfitCount(cleanText(request.query));
}

function unique(values: string[], limit = 12): string[] {
  return [...new Set(values.map(normalizedText).filter(Boolean))].slice(0, limit);
}

function uniqueExact(values: string[], limit = 12): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const text = cleanText(value);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= limit) break;
  }
  return out;
}

function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(cleanText).filter(Boolean);
  if (typeof value === "string") return value.split(",").map(cleanText).filter(Boolean);
  return [];
}

function normalizedMode(value: unknown): AuraStylingAgentRequestMode {
  const mode = cleanText(value).toLowerCase() as AuraStylingAgentRequestMode;
  if (mode === "auto") return "auto";
  return VALID_MODES.has(mode as AuraStylingAgentMode) ? mode : "auto";
}

function normalizedFormality(value: unknown, text: string): WardrobeRetrievalFormality {
  const explicit = normalizedText(value);
  if (explicit === "smart casual") return "smart_casual";
  if (explicit === "casual" || explicit === "smart_casual" || explicit === "formal" || explicit === "any") {
    return explicit;
  }
  if (/\b(black tie|wedding|gala|formal)\b/.test(text)) return "formal";
  if (isWorkOccasion(text) || /\b(date|dinner|night out)\b/.test(text)) {
    return "smart_casual";
  }
  if (/\b(casual|streetwear|street|summer|beach|vacation|resort|relaxed)\b/.test(text)) return "casual";
  return "any";
}

function inferOccasion(request: AuraStylingAgentRequest, text: string): string | undefined {
  const explicit = cleanText(request.occasion);
  const combined = compoundOccasion(explicit) ?? compoundOccasion(text);
  if (combined || explicit) return combined || explicit;
  if (/\binterview\b/i.test(text)) return "interview";
  if (isWorkOccasion(text)) return "office";
  if (/\b(date|date night|dinner|night out|restaurant)\b/.test(text)) return "dinner";
  // Aesthetic is independent of occasion; "more streetwear" preserves dinner.
  if (/\b(summer|beach|vacation|resort|pool)\b/.test(text)) return "vacation";
  if (/\b(wedding|gala)\b/.test(text)) return "formal event";
  return undefined;
}

function inferWeather(request: AuraStylingAgentRequest, text: string): string | undefined {
  const explicit = cleanText(request.weather);
  if (explicit) return explicit;
  if (/\b(rain|rainy|storm|wet|drizzle)\b/.test(text)) return "rain";
  if (/\b(cold|winter|chilly|freezing|snow)\b/.test(text)) return "cold";
  if (/\b(summer|hot|warm weather|beach|vacation|resort|pool)\b/.test(text)) return "hot";
  return undefined;
}

function inferColors(request: AuraStylingAgentRequest, text: string): string[] {
  const exclusions = outfitExclusionClauses(text);
  return unique([
    ...stringArray(request.preferredColors),
    ...stringArray(request.requiredColors),
    ...COLOR_WORDS.filter((color) => new RegExp(`\\b${color}\\b`).test(text) &&
      !exclusions.some(clause => new RegExp(`\\b${color}\\b`).test(clause))),
  ], 10).map((color) => color === "grey" ? "gray" : color);
}

function inferRequiredCategories(request: AuraStylingAgentRequest, text: string): OutfitRole[] {
  const requested = stringArray(request.requiredCategories).flatMap((entry) => {
    const normalized = normalizedText(entry);
    if (normalized === "shoes" || normalized === "shoe") return ["footwear" as OutfitRole];
    return (Object.keys(ROLE_WORDS) as OutfitRole[]).includes(normalized as OutfitRole)
      ? [normalized as OutfitRole]
      : [];
  });
  const fromText = (Object.entries(ROLE_WORDS) as [OutfitRole, RegExp][])
    .filter(([, pattern]) => pattern.test(text))
    .map(([role]) => role);
  return [...new Set([...requested, ...fromText])];
}

function styleHints(text: string): string[] {
  const hints: string[] = [];
  if (/\b(streetwear|street|sneaker|hoodie|cargo|graphic)\b/.test(text)) hints.push("streetwear");
  if (isWorkOccasion(text)) hints.push("polished", "professional");
  if (/\b(date|dinner|night out)\b/.test(text)) hints.push("elevated", "date night");
  if (/\b(minimal|clean|neutral)\b/.test(text)) hints.push("minimal", "clean");
  if (/\b(summer|beach|hot|warm weather)\b/.test(text)) hints.push("warm weather", "breathable");
  if (/\b(not too formal|less formal|more casual|dress down)\b/.test(text)) hints.push("more casual", "not too formal");
  if (/\b(more formal|dressier|sharper|polished)\b/.test(text)) hints.push("more formal", "polished");
  return [...new Set(hints)];
}

function inferFeedbackType(request: AuraStylingAgentRequest, text: string): FeedbackType | undefined {
  if (request.feedbackType && VALID_FEEDBACK_TYPES.has(request.feedbackType)) return request.feedbackType;
  if (isNegativeOutfitFeedback(text)) return "not_my_vibe";
  if (/\b(not my vibe|dislike|hate)\b/.test(text)) return "not_my_vibe";
  if (/\b(save|saved)\b/.test(text)) return "save";
  if (/\b(wore|wearing|wear this)\b/.test(text)) return "wear";
  if (/\b(more like this|more of this)\b/.test(text)) return "more_like_this";
  if (/\b(less like this|fewer like this)\b/.test(text)) return "less_like_this";
  if (/\b(too formal)\b/.test(text)) return "too_formal";
  if (/\b(too casual)\b/.test(text)) return "too_casual";
  if (/\b(more streetwear)\b/.test(text)) return "more_streetwear";
  if (/\b(less streetwear)\b/.test(text)) return "less_streetwear";
  if (/\b(more color|more colorful)\b/.test(text)) return "more_color";
  if (/\b(less color|less colorful|more neutral)\b/.test(text)) return "less_color";
  if (/\b(like|love)\b/.test(text)) return "like";
  return undefined;
}

function previousItems(previousOutfit: unknown): Record<string, unknown>[] {
  if (!previousOutfit || typeof previousOutfit !== "object" || Array.isArray(previousOutfit)) return [];
  const items = (previousOutfit as Record<string, unknown>).items;
  return Array.isArray(items)
    ? items.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item))
    : [];
}

// An instruction only governs roles in its own clause. In particular a later
// "swap" must not undo the preceding "keep", even without a comma between them.
const KEEP_VERBS = "do not (?:change|swap|replace)|don['’]?t (?:change|swap|replace)|keep|retain|preserve|stick with|same";
const EXCLUDE_VERBS = "stop recommending|don['’]?t use|do not use|not those|not these|not with|avoid|without|no|remove|leave out|ditch";
const SWAP_VERBS = "freshen up|swap(?: out)?|switch(?: out)?|replace|change|trade|different";
const EDIT_VERBS = new RegExp(`\\b(${KEEP_VERBS}|${EXCLUDE_VERBS}|${SWAP_VERBS})\\b`, "g");
const KEEP_ACTION = new RegExp(`^(?:${KEEP_VERBS})$`);
const EXCLUDE_ACTION = new RegExp(`^(?:${EXCLUDE_VERBS})$`);

function refinementEdits(request: AuraStylingAgentRequest, text: string) {
  const items = previousItems(request.previousOutfit);
  const keep = new Set<string>();
  const avoid = new Set<string>();
  const avoidTerms = stringArray((request as { avoidTerms?: unknown }).avoidTerms);
  const clauses = text.replace(/\b(?:no need to|don['’]?t|do not) (?:keep|retain|preserve)\b/g, "release").replace(/\bkeep (?:everything|all)(?: else)? except (?:the )?/g, "change only the ").split(EDIT_VERBS);
  const footwearSwap = parseFootwearSwap(text);
  if (footwearSwap) {
    for (const item of items) {
      const role = normalizeOutfitRoleAlias(item.role ?? item.allowedRole ?? item.category);
      const id = cleanText(item.itemId);
      if (role === "footwear") avoid.add(id);
      else if (footwearSwap.onlyChange && role !== "unknown") keep.add(id);
    }
  }
  let hasRoleInstruction = Boolean(footwearSwap);
  const changedRoles = new Set<OutfitRole>();
  for (let index = 1; index < clauses.length; index += 2) {
    const action = clauses[index];
    const object = clauses[index + 1].split(/[.!?;]|\b(?:but|with|for|to|instead of)\b/)[0];
    const roles = (Object.entries(ROLE_WORDS) as [OutfitRole, RegExp][])
      .filter(([, pattern]) => pattern.test(object)).map(([role]) => role);
    if (roles.length) hasRoleInstruction = true;
    const selected = KEEP_ACTION.test(action) ? keep : avoid;
    const scopedColor = EXCLUDE_ACTION.test(action) && COLOR_WORDS.find(color => new RegExp(`\\b${color}\\b`).test(object));
    if (selected === avoid) roles.forEach(role => changedRoles.add(role));
    for (const item of items) {
      const role = normalizeOutfitRoleAlias(item.role ?? item.allowedRole ?? item.category);
      const itemText = `${item.name || ""} ${stringArray(item.colors).join(" ")}`.toLowerCase();
      if (role !== "unknown" && roles.includes(role) && (!scopedColor || new RegExp(`\\b${scopedColor}\\b`).test(itemText))) selected.add(cleanText(item.itemId));
    }
    if (EXCLUDE_ACTION.test(action)) {
      for (const [term, pattern] of Object.entries(AVOID_TERM_PATTERNS)) {
        if (pattern.test(object) && !scopedColor) avoidTerms.push(term);
      }
    }
  }
  for (const clause of outfitExclusionClauses(text)) {
    for (const color of COLOR_WORDS.filter(color => new RegExp(`\\b${color}\\b`).test(clause))) {
      const roleWord = clause.match(new RegExp(`\\b${color}\\s+(?:\\w+\\s+)?(sneakers?|shoes?|boots?|loafers?|shirts?|tops?|trousers|pants|jeans|jackets?|coats?)\\b`))?.[1];
      avoidTerms.push(roleWord ? `${color} ${roleWord}` : color);
    }
  }
  if (changedRoles.size && !/\b(?:start over|new outfit|completely different|redo everything)\b/.test(text)) {
    for (const item of items) {
      const role = normalizeOutfitRoleAlias(item.role ?? item.allowedRole ?? item.category);
      if (role !== "unknown" && !changedRoles.has(role)) keep.add(cleanText(item.itemId));
    }
  }
  if (!hasRoleInstruction && !/\b(?:no need to keep|normal palette|usual palette)\b/.test(text) && /\b(different|try another|try again|not that|not this|not those|not these|swap|change|don'?t use that|do not use that)\b/.test(text)) {
    for (const item of items) avoid.add(cleanText(item.itemId));
  }
  return { keep: [...keep], avoid: [...avoid], avoidTerms: unique(avoidTerms, 12) };
}

function hasConversationReference(request: AuraStylingAgentRequest): boolean {
  return Boolean(
    request.previousOutfit ||
    request.outfitId ||
    request.conversationContext?.selectedOutfitId ||
    request.conversationContext?.priorOutfitRefs?.length ||
    request.conversationContext?.recentTurns?.length,
  );
}

function classifyMode(request: AuraStylingAgentRequest, text: string): {
  mode: AuraStylingAgentMode;
  confidence: number;
  reason: string;
} {
  const explicit = normalizedMode(request.mode);
  if (explicit !== "auto" && explicit !== "unknown") {
    return { mode: explicit, confidence: 1, reason: "explicit mode" };
  }
  if (!text) return { mode: "unknown", confidence: 0.2, reason: "empty query" };
  const hasReference = hasConversationReference(request);
  if (inferFeedbackType(request, text) && /\b(feedback|remember|record|liked|disliked|not my vibe|save|wore)\b/.test(text)) {
    return { mode: "feedback", confidence: 0.86, reason: "feedback language" };
  }
  if (/\b(why|explain|rationale|break down|breakdown|score)\b/.test(text)) {
    return { mode: "explain_outfit", confidence: 0.86, reason: "explanation language" };
  }
  if (hasReference && isContextualStylingFollowup(text)) {
    return { mode: "refine_outfit", confidence: 0.9, reason: "contextual styling instruction" };
  }
  if (/\b(refine|less formal|more casual|more formal|too formal|too casual|not too formal|more streetwear|less streetwear|more color|less color|different|try another|try again|replace|switch|retain|preserve|swap|change|not those|not these|more like|like that|like this|second one|first one|third one)\b/.test(text)) {
    return { mode: "refine_outfit", confidence: 0.9, reason: "refinement language" };
  }
  if (hasReference && /\b(more|another|again|this|that|those|same|similar)\b/.test(text)) {
    return { mode: "refine_outfit", confidence: 0.82, reason: "conversation reference follow-up" };
  }
  if (stringArray(request.selectedItemIds).length && /\b(use|include|pair|match|combine|build)\b/.test(text)) {
    return {
      mode: hasReference ? "refine_outfit" : "generate_outfit",
      confidence: 0.88,
      reason: "styling request anchored to selected closet items",
    };
  }
  if (compoundOccasion(text) && requestsTransitionLook(text)) {
    return { mode: "generate_outfit", confidence: 0.88, reason: "explicit styling request across occasions" };
  }
  if (isWorkOccasion(text) || /\b(outfits?|wear|looks?|style|fits?|dress me)\b/.test(text)) {
    return { mode: "generate_outfit", confidence: 0.88, reason: "outfit generation language" };
  }
  return { mode: "unknown", confidence: 0.35, reason: "no supported styling intent matched" };
}

export function classifyAuraStylingAgentIntent(request: AuraStylingAgentRequest): AuraStylingAgentIntent {
  const query = cleanText(request.query);
  const text = normalizedText(query);
  const mode = classifyMode(request, text);
  const session = request.conversationContext?.session;
  const formality = normalizedFormality(request.formality || session?.formality, text);
  const occasion = inferOccasion(request, text) || session?.currentOccasion || (mode.mode === "refine_outfit" ? cleanText(request.previousOutfit?.occasion) : "");
  const weather = inferWeather(request, text) || session?.weather?.condition || (session?.weather?.tempF !== undefined && session.weather.tempF < 45 ? "cold" : undefined);
  const colors = inferColors(request, text);
  const requiredCategories = inferRequiredCategories(request, text);
  const requiredColors = unique(stringArray(request.requiredColors), 10);
  const hasCategoryColorConstraint = requiredCategories.some((role) => ROLE_WORDS[role].test(text));
  const allRequiredColors = requiredColors.length ? requiredColors : hasCategoryColorConstraint ? colors : [];
  const feedbackType = inferFeedbackType(request, text);
  const edits = refinementEdits(request, text);
  const refining = mode.mode === "refine_outfit";
  const avoidTerms = unique([...edits.avoidTerms, ...(session?.rejectedTerms ?? [])], 16);
  const avoidItemIds = refining || avoidTerms.length ? uniqueExact([...edits.avoid, ...(session?.rejectedItemIds ?? [])], 20) : [];
  return {
    mode: mode.mode,
    query,
    normalizedQuery: text,
    confidence: mode.confidence,
    reason: mode.reason,
    constraints: {
      ...(occasion ? { occasion } : {}),
      ...(weather ? { weather } : {}),
      formality,
      preferredColors: colors,
      requiredColors: unique(allRequiredColors, 10),
      requiredCategories,
      styleHints: styleHints(text),
      avoidItemIds,
      avoidCategories: [],
      avoidTerms,
      ...(mode.mode === "refine_outfit" ? { refinementInstruction: query } : {}),
      ...(feedbackType ? { feedbackType } : {}),
      selectedItemIds: uniqueExact([...stringArray(request.selectedItemIds), ...(refining ? edits.keep : [])], 20),
    },
  };
}
