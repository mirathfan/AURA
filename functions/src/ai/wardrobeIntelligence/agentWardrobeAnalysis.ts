import { getFirestore } from "firebase-admin/firestore";
import { analyzeWardrobe } from "../../../../shared/wardrobeAnalysis";
import { analyzeCombinations } from "../../../../shared/wardrobeCombinations";
import { wardrobeAnalysisIntent, requestedInventoryCategory } from "../../../../shared/wardrobeAnalysisIntent";
import { record, evidenceHash } from "../../../../shared/wardrobeEvidence";
import { loadWardrobeForRetrieval } from "./hybridRetrieval";
import { normalizeOutfitGenerationInput } from "./outfitContext";
import { classifyAuraStylingAgentIntent } from "./agentIntent";
import { sanitizeAgentResponse } from "./agentResponse";
import { assertAiConsent } from "../../shared/aiConsent";
import type { AuraAgentDeps } from "./agentNodes";
import type { AuraStylingAgentRequest, AuraStylingAgentResponse } from "./agentTypes";
import type { OutfitRole, ValidatedOutfit } from "./outfitTypes";
export type WardrobeAnalysisDeps = { profile?: (uid: string) => Promise<unknown>; history?: (uid: string) => Promise<unknown[]>; now?: () => number };
export async function runWardrobeAnalysisAgent(uid: string, request: AuraStylingAgentRequest, deps: AuraAgentDeps): Promise<AuraStylingAgentResponse | null> {
  const query = request.query || ""; const kind = wardrobeAnalysisIntent(query);
  if (!kind || request.mode === "feedback") return null;
  await assertAiConsent(uid);
  const hooks = deps.wardrobeAnalysis || {};
  const [wardrobe, preferences, history] = await Promise.all([
    (deps.loadWardrobe || loadWardrobeForRetrieval)(uid),
    hooks.profile ? hooks.profile(uid) : getFirestore().doc(`users/${uid}`).get().then((d) => d.data()?.profilePreferences || {}),
    hooks.history ? hooks.history(uid) : getFirestore().collection(`users/${uid}/outfits`).orderBy("dateKey", "desc").limit(366).get().then((s) => s.docs.map((d) => ({ ...d.data(), dateKey: d.id }))),
  ]);
  const intent = classifyAuraStylingAgentIntent(request);
  const outfitInput = normalizeOutfitGenerationInput({ ...request, ...intent.constraints, requiredItemIds: request.selectedItemIds });
  const outfitContext = { occasion: outfitInput.occasion, noShopping: true };
  const items = wardrobe.map((w) => ({ ...w.item, id: w.itemId }));
  const analysis = analyzeWardrobe({ userId: uid, items, preferences, history, now: hooks.now?.(), context: { noShopping: true, ...(kind === "season" ? { season: /winter|cold/i.test(query) ? "winter" : "summer" } : {}) } });
  const name = (id: string) => analysis.items.find((i) => i.id === id)?.name || "owned piece";
  const names = (ids: string[]) => ids.slice(0, 4).map(name).join(", ");
  let message = `Your recorded wardrobe has ${analysis.inventory.total} owned pieces. ${analysis.combinations.label}.`;
  let supportingItemIds: string[] = []; let outfits: ValidatedOutfit[] = [];
  if (!analysis.inventory.total) message = "Add a few owned garments to your closet first. I can then identify combinations and specific opportunities without assuming you need to buy anything.";
  else if (kind === "inventory" && requestedInventoryCategory(query)) {
    const scope = requestedInventoryCategory(query)!;
    const matching = analysis.items.filter(i => scope.role ? i.role === scope.role :
      scope.pattern!.test(i.subcategory !== "unknown" ? i.subcategory : i.name));
    supportingItemIds = matching.map(i => i.id);
    message = `You have ${matching.length} recorded owned ${scope.label}. This count uses recorded garment types; incomplete categories may be missing.`;
  } else if (kind === "gaps") {
    message = analysis.gaps.length ? analysis.gaps.slice(0, 3).map((g) => `${g.garmentType}: ${g.reason} Based on ${names(g.itemIds)}. ${g.benefit}`).join("\n\n") : analysis.conclusion === "insufficient_evidence" ? "Some wardrobe information is incomplete. Add categories and details before deciding whether anything is missing." : `${analysis.inventory.total} recorded owned pieces support ${analysis.combinations.label}. No meaningful purchase gap is established. Try your existing combinations before buying more.`;
    supportingItemIds = analysis.gaps.length ? analysis.gaps.flatMap((g) => g.itemIds) : analysis.items.map((i) => i.id);
  } else if (kind === "palette") {
    const palette = analysis.inventory.distributions.colorFamily;
    message = `Your recorded palette: ${Object.entries(palette).map(([c, n]) => `${c}: ${n} pieces`).join(", ")}. Multicolor pieces can appear in more than one group. Repeating black or another color is not itself a problem; variety is a preference, not a requirement.`;
    supportingItemIds = analysis.items.map((i) => i.id);
    if (/work best|match|coordinat/i.test(query)) {
      const colorCounts = new Map<string, number>();
      const itemsById = new Map(analysis.items.map(i => [i.id, i]));
      for (const combination of analysis.combinations.combinations) {
        const colors = new Set(combination.itemIds.flatMap(id => itemsById.get(id)?.colorFamilies || []));
        for (const color of colors) colorCounts.set(color, (colorCounts.get(color) || 0) + 1);
      }
      const colors = [...colorCounts].sort((a, b) => b[1] - a[1]).slice(0, 4);
      message = colors.length
        ? `Start with your owned colors: ${colors.map(([color, count]) => `${color} appears in ${count} checked combination${count === 1 ? "" : "s"}`).join("; ")}. These counts describe complete outfits that passed the existing metadata checks${analysis.combinations.method === "sampled" ? " in a bounded sample" : ""}; they do not prove a personal favorite or a need to buy another color.`
        : "No complete color-compatible outfit was verified from the current metadata. Review garment colors and preferences before choosing another color to buy.";
      supportingItemIds = analysis.combinations.combinations.flatMap(c => c.itemIds);
    }
  } else if (kind === "style") {
    message = `Explicit preferences: ${analysis.style.explicit.join(", ") || "not yet recorded"}. Owned style tags: ${Object.entries(analysis.style.composition).map(([s, n]) => `${s}: ${n}`).join(", ")}. ${analysis.style.note}`;
  } else if (kind === "season") {
    const season = /winter|cold/i.test(query) ? "winter" : "summer"; const suitable = analysis.items.filter((i) => i.seasons.includes(season));
    supportingItemIds = suitable.map((i) => i.id);
    message = `${suitable.length} owned pieces are explicitly tagged for ${season}${suitable.length ? `: ${names(supportingItemIds)}` : ""}. Untagged garments are unknown, not unsuitable. Tell me the expected temperature and whether you will be outdoors before deciding on extra protection.`;
  } else if (kind === "purchase") {
    const role = /shoe|footwear|boot|sneaker/.test(query) ? "footwear" : /jacket|coat|layer/.test(query) ? "outerwear" : null;
    supportingItemIds = analysis.items.filter((i) => !role || i.role === role).map((i) => i.id);
    message = supportingItemIds.length ? `Try your owned options first: ${names(supportingItemIds)}. A new purchase is not required just for variety. Select the product you mean so its actual attributes can be compared with these pieces; fit, price and additional outfit benefit are not yet verified.` : "I cannot establish a purchase benefit without the actual product and your intended use. Check whether an owned piece can serve the same role before exploring options.";
  } else if (kind === "versatility") {
    const best = Object.entries(analysis.combinations.perItem).sort((a, b) => b[1] - a[1]).slice(0, 3);
    supportingItemIds = best.map(([id]) => id);
    message += ` ${best.map(([id, n]) => `${name(id)} appears in ${n} checked combinations`).join("; ")}. ${analysis.combinations.method === "sampled" ? "These are observed sample counts, not extrapolated totals." : "Accessories do not inflate this count."} A capsule is optional; start with the combinations you enjoy wearing.`;
  }
  const wantsOutfits = kind === "outfits" || /\b(give|make|build|create|style|show|generate)\b.*\b(outfit|look)\b/i.test(query) || (kind === "rediscovery" && /style|outfit|wear today|rediscover/i.test(query));
  if (kind === "rediscovery" && !wantsOutfits) {
    supportingItemIds = analysis.wear.rediscover.map((r) => r.itemId);
    message = analysis.wear.rediscover.length ? analysis.wear.rediscover.map((r) => `${name(r.itemId)}: ${r.reason}`).join("\n") : "There is not enough reliable wear history to identify a neglected piece. Missing records do not mean never worn; recent and off-season pieces are excluded.";
  }
  if (wantsOutfits && kind === "rediscovery" && !request.selectedItemIds?.length && !analysis.wear.rediscover.length) {
    message = "There is not enough reliable recent-wear evidence to choose a forgotten piece. Select an owned garment to style, or add wear records; missing history does not mean never worn.";
  } else if (wantsOutfits && analysis.inventory.total) {
    const required = [...new Set(request.selectedItemIds?.length ? request.selectedItemIds : kind === "rediscovery" ? analysis.wear.rediscover.slice(0, 1).map((r) => r.itemId) : [])];
    const readyItems = analysis.items.filter((i) => !i.laundry);
    const combinations = analyzeCombinations(readyItems, preferences, outfitContext, required[0], undefined, true, outfitInput);
    const choices = combinations.combinations.filter((c) => required.every((id) => c.itemIds.includes(id))).sort((a, b) => b.score - a.score);
    const selected: typeof choices = [];
    for (const choice of choices) { if (selected.length >= Math.min(3, request.count || 3)) break; if (!selected.some((c) => c.itemIds.every((id) => choice.itemIds.includes(id)))) selected.push(choice); }
    outfits = selected.flatMap((choice, index): ValidatedOutfit[] => {
      if (!choice.scoreBreakdown) return [];
      const evidenceItems = readyItems.filter((i) => choice.itemIds.includes(i.id));
      return [{ outfitId: `wardrobe-${evidenceHash(choice.itemIds)}`, title: `Your closet, combination ${index + 1}`, vibe: "Owned pieces", occasion: outfitInput.occasion || "everyday", formality: outfitInput.formality === "any" ? "casual" : outfitInput.formality,
        items: evidenceItems.map((i) => { const raw = record(items.find((r) => r.id === i.id)); const photos = record(raw.photos); const image = raw.cleanedImageUrl || raw.photoUrl || photos.primaryUrl || raw.originalImageUrl;
          return { itemId: i.id, role: i.role as OutfitRole, category: i.role as OutfitRole, sourceType: "owned" as const, name: i.name, colors: i.colors, imageUrl: typeof image === "string" ? image : null, aiMetadata: {}, reason: "Verified owned piece in this complete combination." }; }),
        explanation: "A complete combination checked against your current wardrobe metadata and preferences.", stylingTips: ["Use the pieces you own; no purchase is needed for this combination."], missingItems: [], confidence: choice.score, scoreBreakdown: choice.scoreBreakdown }];
    });
    supportingItemIds = outfits.flatMap((o) => o.items.map((i) => i.itemId));
    message = outfits.length ? `Here ${outfits.length === 1 ? "is a checked combination" : `are ${outfits.length} checked combinations`} using your owned pieces. No shopping search was made.` : required.length ? "I could not verify a complete ready-to-wear combination containing every selected piece. Check laundry status and garment categories; I have not substituted another item or suggested a purchase." : "I could not verify a complete ready-to-wear combination. Check garment categories and laundry status; that does not establish a purchase need.";
  }
  return sanitizeAgentResponse({ mode: wantsOutfits ? "generate_outfit" : "unknown", intent: classifyAuraStylingAgentIntent({ ...request, mode: wantsOutfits ? "generate_outfit" : "unknown" }), message, messageSource: "template", suggestedActions: [], ...(wantsOutfits ? { outfits } : {}),
    wardrobeEvidence: { fingerprint: analysis.fingerprint, totalOwned: analysis.inventory.total, combinationCount: analysis.combinations.count, method: analysis.combinations.method, supportingItemIds: [...new Set(supportingItemIds)].slice(0, 500), gaps: analysis.gaps.map(({ id, garmentType, itemIds, reason }) => ({ id, garmentType, itemIds, reason })), providerRequests: 0, modelRequests: 0 } });
}
