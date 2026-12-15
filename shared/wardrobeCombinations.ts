import { scoreGeneratedOutfit, validateGeneratedOutfits } from "../functions/src/ai/wardrobeIntelligence/outfitValidation";
import { pickOutfitUserPreferences } from "../functions/src/ai/wardrobeIntelligence/outfitSignals";
import type { GeneratedOutfit, NormalizedOutfitGenerationInput, OutfitCandidate, OutfitCandidateBuckets, OutfitGenerationContext, OutfitRole } from "../functions/src/ai/wardrobeIntelligence/outfitTypes";
import type { WardrobeAnalysisContext, WardrobeCombinationAnalysis, WardrobeEvidenceItem } from "./wardrobeAnalysisTypes";
import { record, strings } from "./wardrobeEvidence";

export const WARDROBE_COMBINATION_LIMIT = 1536;
const roles: OutfitRole[] = ["top", "bottom", "footwear", "outerwear", "accessory", "one_piece"];
function candidate(item: WardrobeEvidenceItem): OutfitCandidate {
  const role = item.role as OutfitRole;
  return { itemId: item.id, name: item.name, category: role,
    role, canonicalRole: role, allowedRole: role, subcategory: item.subcategory, colors: item.colors,
    score: null, vectorScore: null, finalScore: null, reason: "Owned inventory", imageUrl: null,
    aiMetadata: item.metadata, embeddingTextPreview: null, status: null, pattern: item.pattern };
}
/** Enumerates complete core outfits, optionally with one outer layer. Accessories do not inflate the count.
 * For large wardrobes, counts are observed lower bounds; no category-count extrapolation is presented. */
export function analyzeCombinations(items: WardrobeEvidenceItem[], preferences?: unknown, context: WardrobeAnalysisContext = {}, requiredId?: string, limit = WARDROBE_COMBINATION_LIMIT, collectScores = false, requestInput?: NormalizedOutfitGenerationInput): WardrobeCombinationAnalysis {
  const buckets = Object.fromEntries(roles.map((r) => [r, items.filter((i) => i.role === r)])) as Record<OutfitRole, WardrobeEvidenceItem[]>;
  const required = requiredId ? items.find((i) => i.id === requiredId) : null;
  if (required && required.role !== "unknown") buckets[required.role] = [required];
  const outer: (WardrobeEvidenceItem | null)[] = required?.role === "outerwear" ? buckets.outerwear : [null, ...buckets.outerwear];
  const spaces: (WardrobeEvidenceItem | null)[][][] = [];
  if (!required || ["top", "bottom", "footwear", "outerwear"].includes(required.role)) spaces.push([buckets.top, buckets.bottom, buckets.footwear, outer]);
  if (!required || ["one_piece", "footwear", "outerwear"].includes(required.role)) spaces.push([buckets.one_piece, buckets.footwear, outer]);
  const sizes = spaces.map((space) => space.reduce((size, values) => size * values.length, 1));
  const searchSpace = sizes.reduce((sum, n) => sum + n, 0);
  const evaluated = Math.min(searchSpace, Math.max(0, limit));
  const pref = record(preferences);
  const query = context.occasion || "everyday";
  const input: NormalizedOutfitGenerationInput = { query, userText: query, count: 1, targetDay: { kind: "other" }, formality: /formal|wedding|interview/.test(query) ? "formal" : "any", occasion: context.occasion,
    preferredColors: strings(pref.favoriteColors), requiredColors: [], requiredCategories: [], requiredItemIds: requiredId ? [requiredId] : [], avoidItemIds: [],
    avoidTerms: [...strings(pref.avoidedColors), ...strings(pref.avoidedStyles), ...strings(pref.avoidedMaterials)], includeDiagnostics: false, useStyleMemory: false };
  if (requestInput) Object.assign(input, requestInput, { requiredItemIds: [...new Set([...(requestInput.requiredItemIds || []), ...(requiredId ? [requiredId] : [])])], avoidTerms: [...new Set([...input.avoidTerms, ...requestInput.avoidTerms])] });
  const queries = { top: "", bottom: "", footwear: "", outerwear: "", accessory: "", one_piece: "" };
  const base: OutfitGenerationContext = {
    candidates: { top: [], bottom: [], footwear: [], outerwear: [], accessory: [], one_piece: [] },
    retrievalPlan: { intent: { formality: input.formality, occasion: input.occasion, styleHints: strings(pref.preferredStyles || pref.styleAesthetics), colorHints: input.preferredColors, categorySpecificConstraints: {} }, categoryQueries: queries },
    userPreferences: pickOutfitUserPreferences(pref), diagnostics: { candidateLimitPerCategory: 500, rawLimitPerCategory: 500, missingRequiredRoles: [], candidateCounts: { top: 0, bottom: 0, footwear: 0, outerwear: 0, accessory: 0, one_piece: 0 }, categoryQueries: queries },
  };
  const candidates = new Map(items.filter((i) => i.role !== "unknown").map((i) => [i.id, candidate(i)]));
  const combinations: WardrobeCombinationAnalysis["combinations"] = [];
  const perItem: Record<string, number> = {};
  const seen = new Set<string>(); let readyCount = 0; let rejectedForColor = 0;
  for (let k = 0; k < evaluated; k++) {
    // Midpoints cover the whole search space instead of truncating to the first garments.
    let offset = searchSpace <= limit ? k : Math.floor((k + 0.5) * searchSpace / evaluated);
    let spaceIndex = 0;
    while (spaceIndex < sizes.length - 1 && offset >= sizes[spaceIndex]) { offset -= sizes[spaceIndex]; spaceIndex++; }
    const selected = spaces[spaceIndex].map((values) => { const value = values[offset % values.length]; offset = Math.floor(offset / values.length); return value; }).filter((i): i is WardrobeEvidenceItem => !!i);
    const ids = selected.map((i) => i.id).sort(); const signature = ids.join("\u0000");
    if (seen.has(signature)) continue;
    if (input.requiredColors.some((color) => !selected.some((i) => i.colors.includes(color) || i.colorFamilies.includes(color)))) continue;
    if (input.requiredCategories.some((role) => !selected.some((i) => i.role === role))) continue;
    seen.add(signature);
    if (context.temperatureC != null && context.temperatureC < 10 && !selected.some((i) => i.role === "outerwear" && (i.seasons.includes("winter") || /coat|puffer|parka|wool|fleece/.test(`${i.name} ${i.subcategory} ${i.materials.join(" ")}`.toLowerCase())))) continue;
    if (context.temperatureC != null && context.temperatureC > 27 && selected.some((i) => i.role === "outerwear" && /puffer|parka/.test(i.subcategory))) continue;
    const bucket = Object.fromEntries(roles.map((r) => [r, selected.filter((i) => i.role === r).map((i) => candidates.get(i.id)!)])) as OutfitCandidateBuckets;
    const current = { ...base, candidates: bucket };
    const outfit: GeneratedOutfit = { title: "Wardrobe combination", vibe: "", occasion: context.occasion || "everyday", formality: input.formality === "any" ? "casual" : input.formality, items: selected.map((i) => ({ itemId: i.id, role: i.role as OutfitRole, reason: "Owned inventory" })), explanation: "", stylingTips: [], missingItems: [], confidence: 1 };
    if (!validateGeneratedOutfits([outfit], current, input).valid) continue;
    const score = scoreGeneratedOutfit(outfit, current, input);
    if (score.colorCoherence < 0.4) rejectedForColor++;
    if (score.colorCoherence < 0.4 || score.formalityFit < 0.45 || score.stylePreferenceFit < 0.4 || score.penalties.length) continue;
    if (/formal|wedding|interview|date|dinner/.test(input.query) && selected.some((i) => /jersey/.test(`${i.name} ${i.subcategory}`.toLowerCase()))) continue;
    if (/formal|wedding|interview/.test(input.query) && selected.some((i) => i.role === "footwear" && /running|gym|athletic|slides|sandals/.test(`${i.name} ${i.subcategory}`.toLowerCase()))) continue;
    combinations.push({ itemIds: ids, score: score.total, ...(collectScores ? { scoreBreakdown: score } : {}) });
    ids.forEach((id) => { perItem[id] = (perItem[id] || 0) + 1; });
    if (selected.every((i) => !i.laundry)) readyCount++;
  }
  const method = searchSpace <= limit ? "exact" : "sampled";
  return { count: combinations.length, evaluated, searchSpace, method, combinations, perItem, readyCount, rejectedForColor,
    label: method === "exact" ? `${combinations.length} validated core combinations` : `${combinations.length} validated combinations in a ${evaluated}-combination sample`,
    scope: "Top + bottom + footwear, or one-piece + footwear, with at most one outer layer. Accessories excluded. Metadata compatibility is a guide, not a guarantee of personal taste." };
}
