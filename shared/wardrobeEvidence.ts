import { canonicalizeOutfitRole } from "../functions/src/ai/wardrobeIntelligence/outfitRole";
import { normalizeDisplayColorToDefault } from "./wardrobeColors";
import type { WardrobeDismissal, WardrobeEvidenceItem, WardrobeSimilarity } from "./wardrobeAnalysisTypes";

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function token(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ") : "";
}
export function strings(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value];
  return [...new Set(values.map(token).filter((v) => v && !["unknown", "other", "n/a", "none"].includes(v)))];
}
export function millis(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value === "string") return Number.isFinite(Date.parse(value)) ? Date.parse(value) : null;
  if (value instanceof Date) return value.getTime();
  const v = record(value);
  if (typeof v.toMillis === "function") return millis(v.toMillis());
  return typeof v.seconds === "number" ? v.seconds * 1000 : null;
}
/** Source documents must come from the authenticated user's inventory path. */
export function isAnalysisOwnedItem(value: unknown, userId?: string): boolean {
  const i = record(value);
  if (typeof i.id !== "string" || !i.id.trim() || i.id.includes("/")) return false;
  if (userId && [i.uid, i.userId, i.ownerId].some((owner) => typeof owner === "string" && owner !== userId)) return false;
  if (i.financialReturned === true || i.deleted === true || i.deletedAt || i.isDraft === true || i.owned === false || i.isOwned === false) return false;
  if ([i.sourceType, i.itemLifecycleStatus, i.lifecycleStatus, i.lifecycle, i.status, i.itemStatus].some((v) => /^(external|shopping|wishlist|candidate|deleted|draft|unpurchased|archived)$/.test(token(v)))) return false;
  if (i.draftState && token(i.draftState) !== "ready") return false;
  return Boolean(i.name || i.category || i.type || i.subCategory || Object.keys(record(i.aiMetadata)).length);
}
export function normalizeWardrobeItem(value: unknown): WardrobeEvidenceItem {
  const i = record(value); const ai = record(i.aiMetadata);
  const category = token(i.category || ai.category);
  const aliases: Record<string, string> = { tops: "top", bottoms: "bottom", shoes: "footwear", accessories: "accessory", dresses: "one_piece", "one piece": "one_piece" };
  const role = canonicalizeOutfitRole({ ...i, category: aliases[category] || category }, aliases[category] || category);
  const colors = strings(i.colors).length ? strings(i.colors) : strings(i.displayColors).length ? strings(i.displayColors) : strings(i.primaryColor || i.displayColor || i.colorLabel || i.color || ai.color);
  const meta: Record<string, unknown> = { ...ai, material: i.material || ai.material, fit: i.fit || ai.fit, pattern: i.pattern || ai.pattern, seasonTags: strings(i.seasonTags || ai.seasonTags), weatherTags: strings(i.weatherTags || ai.weatherTags), styleTags: strings(i.style || i.styleTags || i.aestheticTags || ai.styleTags), occasionTags: strings(i.occasionTags || ai.occasionTags) };
  if (i.formalityScore != null) meta.formality = i.formalityScore;
  const catalog = record(i.productIdentity);
  const provider = token(catalog.provider || i.sourceProvider || i.productProvider);
  const product = typeof catalog.providerProductId === "string" ? catalog.providerProductId : typeof i.providerProductId === "string" ? i.providerProductId : "";
  const options = (Array.isArray(catalog.selectedOptions) ? catalog.selectedOptions : [])
    .map((option) => { const value = record(option); return [token(value.name), token(value.label)]; })
    .filter(([name, label]) => name && label).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const identity = provider && product && colors.length ? JSON.stringify([provider, product, String(i.selectedVariant || i.variantId || ""), token(i.selectedSize || i.size), options, [...colors].sort()]) : null;
  return {
    id: String(i.id), name: typeof i.name === "string" ? i.name.trim().slice(0, 120) : strings(i.subCategory || i.category)[0] || "Wardrobe piece",
    role, subcategory: strings(i.subCategory || i.subcategory || i.type || ai.subcategory)[0] || "unknown",
    colors, colorFamilies: [...new Set(colors.map((v) => token(normalizeDisplayColorToDefault(v)) || v))],
    fit: strings(i.fit || ai.fit)[0] || "unknown", pattern: strings(i.pattern || ai.pattern)[0] || "unknown",
    materials: strings(i.materials || i.material || ai.material), styles: strings(i.style || i.styleTags || i.aestheticTags || ai.styleTags),
    formality: String(i.formalityScore ?? ai.formality ?? "unknown"), seasons: strings(i.seasonTags || ai.seasonTags),
    weather: strings(i.weatherTags || ai.weatherTags), occasions: strings(i.occasionTags || ai.occasionTags),
    favorite: i.isFavorite === true || i.favorite === true || i.favourite === true,
    acquiredAt: millis(i.purchaseDate || i.createdAt), lastWornAt: millis(i.lastWornAt || i.lastWornDate),
    laundry: /^(in laundry|needs wash|dirty|worn|laundry)$/.test(token(i.laundryStatus || i.status)),
    identity, metadata: meta,
  };
}
export function compareWardrobeItems(a: WardrobeEvidenceItem, b: WardrobeEvidenceItem): WardrobeSimilarity {
  const result = (kind: WardrobeSimilarity["kind"], reason: string): WardrobeSimilarity => ({ itemIds: [a.id, b.id], kind, reason });
  if (a.identity && a.identity === b.identity) return result("exact", "Same catalog identity and color; confirm whether these are separate owned pieces.");
  if (a.role === "unknown" || b.role === "unknown") return result("insufficient", "Category information is incomplete.");
  if (a.role !== b.role) return result("complementary", "Different outfit roles; compatibility still depends on the complete outfit.");
  if (a.subcategory === "unknown" || b.subcategory === "unknown" || !a.colors.length || !b.colors.length) return result("insufficient", "Subcategory or color information is incomplete.");
  if (a.subcategory !== b.subcategory || !a.colorFamilies.some((c) => b.colorFamilies.includes(c))) return result("different_purpose", "Different garment type or palette.");
  const distinct = (x: string[], y: string[]) => x.length && y.length && !x.some((v) => y.includes(v));
  if ((a.fit !== "unknown" && b.fit !== "unknown" && a.fit !== b.fit) || (a.pattern !== "unknown" && b.pattern !== "unknown" && a.pattern !== b.pattern) || distinct(a.materials, b.materials) || distinct(a.seasons, b.seasons) || distinct(a.occasions, b.occasions) || (a.formality !== "unknown" && b.formality !== "unknown" && a.formality !== b.formality)) {
    return result("different_purpose", "Fit, pattern, material, occasion or seasonal metadata distinguishes these pieces.");
  }
  if (a.fit === "unknown" || b.fit === "unknown" || a.pattern === "unknown" || b.pattern === "unknown" || !a.materials.length || !b.materials.length) return result("insufficient", "Similar type and color; fit, pattern and material are needed to assess duplication.");
  return result("very_similar", "Same type, palette, fit, pattern and material. Repeated everyday basics may be intentional.");
}
export function normalizeWardrobeDismissals(value: unknown): WardrobeDismissal[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const v = record(entry);
    return typeof v.id === "string" && /^[a-z0-9-]{1,100}$/.test(v.id) && typeof v.evidenceKey === "string" && /^[a-z0-9]{1,32}$/.test(v.evidenceKey) && (v.kind === "dismissed" || v.kind === "already_owned") && typeof v.at === "number" && Number.isFinite(v.at)
      ? [{ id: v.id, evidenceKey: v.evidenceKey, kind: v.kind, at: v.at } as WardrobeDismissal] : [];
  }).sort((a, b) => b.at - a.at).slice(0, 50);
}
/** Non-cryptographic change token only; never an authorization boundary. */
export function evidenceHash(value: unknown): string {
  const text = JSON.stringify(value); let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}
