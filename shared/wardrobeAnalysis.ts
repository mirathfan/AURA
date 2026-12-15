import { analyzeCombinations } from "./wardrobeCombinations";
import { compareWardrobeItems, evidenceHash, isAnalysisOwnedItem, millis, normalizeWardrobeDismissals, normalizeWardrobeItem, record, strings, token } from "./wardrobeEvidence";
import type { WardrobeAnalysis, WardrobeAnalysisInput, WardrobeEvidenceItem, WardrobeGapInsight, WardrobeGapCategory, WardrobeRole } from "./wardrobeAnalysisTypes";
export type * from "./wardrobeAnalysisTypes";
export { compareWardrobeItems, normalizeWardrobeDismissals } from "./wardrobeEvidence";
export const WARDROBE_ANALYSIS_VERSION = 1;
const DAY = 86400000;
const cache = new Map<string, { inputKey: string; value: WardrobeAnalysis }>();
export function clearWardrobeAnalysisCache(userId?: string) { if (userId) cache.delete(userId); else cache.clear(); }
/** Checking a shopping preference must not enumerate wardrobe combinations. */
export function isWardrobeShoppingAllowed(preferences?: unknown, context?: WardrobeAnalysisInput["context"]) {
  const pref = record(preferences);
  return !context?.noShopping && pref.shoppingMaxPrice !== 0 && !strings([...strings(pref.goals), ...strings(pref.shoppingGoals)])
    .some((value) => /no shopping|no buying|buy nothing|do not shop/.test(value));
}
function count(values: string[]) { return values.reduce<Record<string, number>>((out, value) => { out[value] = (out[value] || 0) + 1; return out; }, {}); }
function known(values: string[]) { return values.length ? values : ["unknown"]; }
function outfitIds(value: unknown) {
  const outfit = record(value); const categories = record(outfit.itemsByCategory);
  return [...new Set(Object.values(categories).flatMap((v) => Array.isArray(v) ? v : [v]).filter((id): id is string => typeof id === "string"))];
}
function wearEvidence(items: WardrobeEvidenceItem[], history: readonly unknown[], now: number, season?: string): WardrobeAnalysis["wear"] {
  const ids = new Set(items.map((i) => i.id)); const worn = new Map<string, Set<string>>(); const dates = new Map<string, number>();
  const wornDays = new Set<string>(); const plannedDays = new Set<string>();
  for (const raw of history) {
    const h = record(raw); const day = typeof h.dateKey === "string" ? h.dateKey : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || (millis(day) || Infinity) > now) continue;
    if (outfitIds(h.plannedOutfit).some((id) => ids.has(id))) plannedDays.add(day);
    const wornIds = outfitIds(h.wornOutfit).filter((id) => ids.has(id));
    if (wornIds.length) wornDays.add(day);
    for (const id of wornIds) {
      const days = worn.get(id) || new Set<string>(); days.add(day); worn.set(id, days);
      const when = millis(record(h.wornOutfit).wornAt) || millis(day)!;
      if (when <= now) dates.set(id, Math.max(dates.get(id) || 0, when));
    }
  }
  const unknownItemIds: string[] = []; const rediscover: WardrobeAnalysis["wear"]["rediscover"] = [];
  for (const item of items) {
    const last = Math.max(dates.get(item.id) || 0, item.lastWornAt || 0);
    if (!last || last > now) { unknownItemIds.push(item.id); continue; }
    const recent = item.acquiredAt && now - item.acquiredAt < 30 * DAY;
    const seasonal = item.seasons.length && !item.seasons.some((s) => /all|year/.test(s));
    const inSeason = !seasonal || (season && item.seasons.includes(token(season)));
    if (now - last >= 30 * DAY && !recent && inSeason && !item.laundry) rediscover.push({ itemId: item.id, lastWornAt: last, reason: `Last recorded wear ${Math.floor((now - last) / DAY)} days ago. Later unrecorded wears may be missing.` });
  }
  return { recordedDays: wornDays.size, plannedDays: plannedDays.size, historyAvailable: wornDays.size > 0 || items.some((i) => !!i.lastWornAt), frequent: [...worn].map(([itemId, days]) => ({ itemId, recordedWears: days.size })).sort((a, b) => b.recordedWears - a.recordedWears || a.itemId.localeCompare(b.itemId)), rediscover: rediscover.sort((a, b) => a.lastWornAt - b.lastWornAt).slice(0, 6), unknownItemIds };
}
function deriveGaps(items: WardrobeEvidenceItem[], input: WardrobeAnalysisInput, combinations: WardrobeAnalysis["combinations"]): WardrobeGapInsight[] {
  if (!items.length || input.inventoryComplete === false) return [];
  const counts = count(items.map((i) => i.role)); const pref = record(input.preferences); const context = input.context || {};
  const gaps: WardrobeGapInsight[] = [];
  const add = (role: WardrobeRole, label: string, kind: WardrobeGapInsight["kind"], reason: string, evidence: string[], ids: string[], metadata: Record<string, unknown> = {}, categories: WardrobeGapCategory[] = role === "footwear" ? ["missing_essential", "footwear", "complement"] : ["missing_essential", "complement"]) => {
    if (gaps.some((g) => g.role === role)) return;
    const hypothetical = normalizeWardrobeItem({ id: "__hypothetical__", name: label, category: role, ...metadata });
    const tested = analyzeCombinations([...items, hypothetical], input.preferences, context, hypothetical.id, 512);
    const relevant = [...new Set(tested.combinations.flatMap((c) => c.itemIds).filter((id) => id !== hypothetical.id))];
    const itemIds = (relevant.length ? relevant : ids).filter((id) => items.some((i) => i.id === id)).sort();
    if (counts.unknown || (role === "outerwear" && counts.outerwear && !items.filter((i) => i.role === "outerwear").every((i) => i.seasons.length))) kind = "insufficient";
    const id = `gap-${role}-${kind}`;
    const evidenceKey = evidenceHash({ role, evidence, items: items.filter((i) => itemIds.includes(i.id)).map((i) => [i.id, i.role, i.colors, i.fit, i.materials, i.seasons]), preference: { styles: pref.preferredStyles || pref.styleAesthetics, fit: pref.preferredFit, occasions: pref.occasionPriority }, context });
    const conditional = tested.count > 0 ? `${tested.count} ${tested.method === "sampled" ? "sampled " : ""}core combinations could include this role; the actual garment still needs a compatibility check.` : "Confirm the garment's fit, palette and intended use before considering it.";
    gaps.push({ id, evidenceKey, role, categories, garmentType: label, kind, reason, evidence, itemIds, benefit: conditional, priority: kind === "functional" ? "high" : kind === "useful" ? "medium" : "low", confidence: kind === "functional" && !counts.unknown ? "high" : "medium", needsInformation: true, hypotheticalCombinations: tested.count, countingMethod: tested.method });
  };
  const base = (counts.top && counts.bottom) || counts.one_piece;
  if (base && !counts.footwear) add("footwear", "Footwear for your existing outfits", "functional", "Your recorded clothing has a complete clothing base, but no footwear is recorded.", [`${counts.top || 0} tops, ${counts.bottom || 0} bottoms and ${counts.one_piece || 0} one-pieces; 0 footwear.`], items.filter((i) => ["top", "bottom", "one_piece"].includes(i.role)).map((i) => i.id));
  if (counts.footwear && counts.top && !counts.bottom && !counts.one_piece) add("bottom", "A bottom to pair with your tops", "functional", "Your recorded tops and footwear need a bottom to form a complete outfit.", [`${counts.top} tops and ${counts.footwear} footwear; 0 bottoms or one-pieces.`], items.filter((i) => ["top", "footwear"].includes(i.role)).map((i) => i.id));
  if (counts.footwear && counts.bottom && !counts.top && !counts.one_piece) add("top", "A top to pair with your bottoms", "functional", "Your recorded bottoms and footwear need a top to form a complete outfit.", [`${counts.bottom} bottoms and ${counts.footwear} footwear; 0 tops or one-pieces.`], items.filter((i) => ["bottom", "footwear"].includes(i.role)).map((i) => i.id));
  const cold = context.temperatureC != null && context.temperatureC < 10;
  if (base && cold && !items.some((i) => i.role === "outerwear" && (i.seasons.includes("winter") || /coat|puffer|parka|wool|fleece/.test(`${i.name} ${i.subcategory} ${i.materials.join(" ")}`.toLowerCase())))) add("outerwear", "A warm outer layer", "functional", "The supplied cold-weather context needs an outdoor layer; none is identified in your wardrobe metadata.", [`Supplied temperature: ${context.temperatureC}°C.`, `${counts.outerwear || 0} outer layers recorded; no identified warm layer.`], items.filter((i) => ["top", "bottom", "one_piece"].includes(i.role)).map((i) => i.id), { seasonTags: ["winter"] }, ["seasonal_protection", "layering"]);
  const occasions = strings(pref.occasionPriority);
  if (!context.occasion && combinations.count && occasions.some((o) => /formal|wedding|interview/.test(o))) {
    const occasion = occasions.find((o) => /formal|wedding|interview/.test(o))!;
    const coverage = analyzeCombinations(items, pref, { ...context, occasion }, undefined, 256);
    if (!coverage.count) {
      const informal = items.filter((i) => i.role === "footwear" && /running|gym|sandal|slides/.test(`${i.name} ${i.subcategory}`.toLowerCase()));
      if (informal.length === counts.footwear) add("footwear", `Footwear for ${occasion}`, "useful", `Your explicit ${occasion} preference has no validated combination in the checked wardrobe sample.`, [`${informal.length} footwear ${informal.length === 1 ? "piece is" : "pieces are"} recorded as athletic or open footwear.`, `Explicit occasion: ${occasion}.`], informal.map((i) => i.id), {}, ["occasion", "footwear"]);
    }
  }
  for (const constraint of input.constraints || []) {
    const validIds = constraint.itemIds.filter((id) => items.some((i) => i.id === id));
    if (constraint.occurrences >= 2 && validIds.length && !counts[constraint.role]) add(constraint.role, `A ${constraint.role.replace("_", " ")} for requested outfits`, "useful", "Repeated recorded outfit requests could not fill this role.", [`${constraint.occurrences} recorded constraints reference current owned garments.`], validIds, {}, ["repeated_constraints", "complement"]);
  }
  if (!gaps.length && base && counts.footwear && !combinations.count) {
    const id = "gap-compatibility-information";
    gaps.push({ id, evidenceKey: evidenceHash(items.map((i) => [i.id, i.colors, i.fit, i.formality])), role: "unknown", garmentType: "Check garment details and preferences", kind: "insufficient", categories: combinations.rejectedForColor ? ["color_coordination", "versatility"] : ["versatility"], reason: "The checked combinations did not meet the current compatibility constraints. This alone does not establish a purchase need.", evidence: [`${combinations.evaluated} candidate combinations checked; 0 passed.`, ...(combinations.rejectedForColor ? [`${combinations.rejectedForColor} checked combinations fell below the existing color-compatibility threshold.`] : [])], itemIds: items.map((i) => i.id), benefit: "Review colors, fits, occasions and avoided preferences before adding anything.", priority: "low", confidence: "low", needsInformation: true, hypotheticalCombinations: 0, countingMethod: combinations.method });
  }
  const explorationRequested = strings(pref.shoppingGoals).some((goal) => /explor|experiment|style refresh/.test(goal));
  const declared = strings(pref.preferredStyles || pref.styleAesthetics);
  const newStyle = declared.find((style) => !items.some((i) => i.styles.includes(style)));
  const selectedRole = strings(pref.selectedCategories).find((role) => ["top", "bottom", "outerwear", "footwear", "one piece"].includes(role));
  if (!gaps.length && combinations.count && explorationRequested && newStyle && selectedRole && items.every((i) => i.styles.length)) {
    const role = (selectedRole === "one piece" ? "one_piece" : selectedRole) as WardrobeRole;
    add(role, `Optional ${newStyle} ${selectedRole}`, "optional", "You explicitly asked to explore styles. Your existing wardrobe already supports complete combinations; this is a preference to explore, not a functional need.", [`Explicit style preference: ${newStyle}.`, `No current owned garment has that style tag; unrecorded style qualities may be missing.`], items.map((i) => i.id), { styleTags: [newStyle] }, ["complement"]);
  }
  return gaps.slice(0, 5);
}
export function analyzeWardrobe(input: WardrobeAnalysisInput): WardrobeAnalysis {
  if (input.userId !== undefined && !input.userId.trim()) throw new Error("A user scope is required for wardrobe analysis.");
  const now = input.now ?? Date.now();
  const items = [...new Map(input.items.filter((i) => isAnalysisOwnedItem(i, input.userId)).map((i) => { const normalized = normalizeWardrobeItem(i); return [normalized.id, normalized] as const; })).values()].sort((a, b) => a.id.localeCompare(b.id));
  const pref = record(input.preferences); const history = input.history || [];
  const inputKey = JSON.stringify({ v: WARDROBE_ANALYSIS_VERSION, items, pref, history, day: Math.floor(now / DAY), context: input.context, complete: input.inventoryComplete, constraints: input.constraints });
  const cached = input.userId ? cache.get(input.userId) : undefined; if (cached?.inputKey === inputKey) return cached.value;
  const distributions: Record<string, Record<string, number>> = {
    category: count(items.map((i) => i.role)), subcategory: count(items.map((i) => i.subcategory)), color: count(items.flatMap((i) => known(i.colors))), colorFamily: count(items.flatMap((i) => known(i.colorFamilies))), fit: count(items.map((i) => i.fit)), material: count(items.flatMap((i) => known(i.materials))), style: count(items.flatMap((i) => known(i.styles))), formality: count(items.map((i) => i.formality)), season: count(items.flatMap((i) => known(i.seasons))), weather: count(items.flatMap((i) => known(i.weather))), occasion: count(items.flatMap((i) => known(i.occasions))),
  };
  const combinations = analyzeCombinations(items, pref, input.context);
  const allGaps = deriveGaps(items, input, combinations); const dismissed = normalizeWardrobeDismissals(pref.wardrobeInsightDismissals);
  const gaps = allGaps.filter((g) => !dismissed.some((d) => d.id === g.id && d.evidenceKey === g.evidenceKey));
  const wear = wearEvidence(items, history, now, input.context?.season);
  const similarities: WardrobeAnalysis["similarities"] = []; let similarityPairsEvaluated = 0;
  // Only the first 20 matches are exposed. Preserve their exact ordering and
  // stop comparing once that existing result bound is full.
  similaritySearch: for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    if (items[a].role !== items[b].role) continue;
    similarityPairsEvaluated++;
    const pair = compareWardrobeItems(items[a], items[b]);
    if (pair.kind === "exact" || pair.kind === "very_similar") similarities.push(pair);
    if (similarities.length === 20) break similaritySearch;
  }
  const observedStyles = wear.frequent.flatMap((w) => Array.from({ length: Math.min(w.recordedWears, 366) }, () => items.find((i) => i.id === w.itemId)?.styles || []).flat());
  const shoppingAllowed = isWardrobeShoppingAllowed(pref, input.context);
  const value: WardrobeAnalysis = { version: WARDROBE_ANALYSIS_VERSION, fingerprint: evidenceHash(inputKey), inventoryComplete: input.inventoryComplete !== false, items,
    inventory: { total: items.length, ready: items.filter((i) => !i.laundry).length, unknownRole: items.filter((i) => i.role === "unknown").length, distributions, favorites: items.filter((i) => i.favorite).map((i) => i.id), recent: items.filter((i) => i.acquiredAt && now >= i.acquiredAt && now - i.acquiredAt < 30 * DAY).map((i) => i.id) }, combinations, gaps, suppressedGapCount: allGaps.length - gaps.length,
    conclusion: !items.length ? "empty" : input.inventoryComplete === false || items.length < 3 || items.some((i) => i.role === "unknown") ? "insufficient_evidence" : gaps.length ? "meaningful_gaps" : "no_meaningful_gap",
    similarities, similarityPairsEvaluated, wear,
    style: { explicit: strings(pref.preferredStyles || pref.styleAesthetics || record(pref.stylePreferences).preferredStyles), composition: distributions.style, observedWear: count(observedStyles), note: "Declared preferences, owned garments and recorded wear are separate signals. Ownership alone does not establish what you like." }, shoppingAllowed,
    limitations: [combinations.scope, ...(!wear.historyAvailable ? ["Wear history is missing; no garment is labelled never worn."] : []), ...(input.inventoryComplete === false ? ["Inventory load is incomplete; purchase gaps are withheld."] : []), ...(items.some((i) => i.role === "unknown") ? ["Some garment categories are unknown."] : []), "Weather and seasonal conclusions require supplied context; location and climate are not inferred."] };
  if (input.userId) { cache.delete(input.userId); cache.set(input.userId, { inputKey, value }); while (cache.size > 8) cache.delete(cache.keys().next().value!); }
  return value;
}

export function evaluateWardrobePurchase(input: WardrobeAnalysisInput, product: unknown, existingAnalysis?: WardrobeAnalysis, combinationLimit = 512) {
  const analysis = existingAnalysis || analyzeWardrobe(input); const p = record(product);
  const item = normalizeWardrobeItem({ ...p, id: "__purchase__", name: p.title || p.name, colors: p.colours || p.colors, subCategory: p.subcategory || p.subCategory });
  const comparisons = analysis.items.map((i) => compareWardrobeItems(i, item));
  const equivalents = comparisons.filter((c) => c.kind === "exact" || c.kind === "very_similar").map((c) => c.itemIds[0]);
  const checked = analyzeCombinations([...analysis.items, item], input.preferences, input.context, item.id, combinationLimit);
  const equivalentSet = new Set(equivalents);
  // A mere substitute for an equivalent owned item is not a new functional combination.
  const additions = checked.combinations.filter((combo) => !equivalents.some((id) => !combo.itemIds.includes(id)));
  const pref = record(input.preferences);
  const budget = typeof pref.shoppingMaxPrice === "number" ? pref.shoppingMaxPrice : null;
  const price = typeof p.price === "number" ? p.price : null;
  const currency = token(pref.preferredCurrency || pref.detectedCurrency);
  const budgetStatus = budget === null ? "unknown" : price === null || (currency && token(p.currency) !== currency) ? "unknown" : price <= budget ? "within" : "over";
  const fit = strings(pref.preferredFit)[0]; const fitMatches = !fit || item.fit === "unknown" ? null : item.fit === fit;
  const supportingIds = [...new Set(additions.flatMap((c) => c.itemIds).filter((id) => id !== item.id && !equivalentSet.has(id)))];
  return { equivalentOwnedItemIds: equivalents, supportingItemIds: supportingIds, additionalCombinations: additions.length, method: checked.method, evaluated: checked.evaluated, budgetStatus, fitMatches,
    recommendation: !analysis.shoppingAllowed || budgetStatus === "over" || fitMatches === false ? "use_owned" : equivalents.length ? "already_covered" : additions.length ? "potential_complement" : "insufficient_benefit",
    reason: equivalents.length ? `You already have ${equivalents.length} closely matching owned piece${equivalents.length === 1 ? "" : "s"}; try those first. Repeated basics may still be intentional.` : additions.length ? `${additions.length} ${checked.method === "sampled" ? "sampled " : ""}validated core combinations include this product. Compatibility depends on the supplied metadata.` : "No additional compatible core combination was verified. You can still explore it for personal preference." };
}
