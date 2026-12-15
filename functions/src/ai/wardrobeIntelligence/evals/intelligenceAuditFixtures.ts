import { LIVE_EVAL_CLOSET, type LiveEvalItem } from "./liveEvalCases";
import type { OutfitCandidate, OutfitRole } from "../outfitTypes";
import type { OutfitUserPreferences } from "../outfitSignals";

// Synthetic, stable records only. Keep these fixtures unchanged across paired runs.
export const AUDIT_DAY = "2026-12-06";
export type AuditProfile = {
  id: string;
  label: string;
  age?: number;
  city?: string;
  budgetUSD: number;
  preferences: OutfitUserPreferences;
  brands: string[];
  items: AuditGarment[];
};
export type AuditGarment = LiveEvalItem & {
  ownerId: string;
  brand: string;
  laundryState: "clean" | "in_laundry";
  daysSinceWorn: number | null;
  wearCount: number;
  deleted?: boolean;
  incomplete?: boolean;
};

const additional: LiveEvalItem[] = [
  { id: "navy-midi", name: "Navy Ribbed Midi Dress", role: "one_piece", subcategory: "knit dress", colors: ["navy"], styleTags: ["minimal", "classic"], occasionTags: ["dinner", "office"], formality: 3, fit: "relaxed", material: "cotton wool knit", pattern: "solid", warmth: 3, seasonTags: ["fall", "winter"], weatherTags: ["cool"] },
  { id: "cream-blouse", name: "Cream Silk Blouse", role: "top", subcategory: "blouse", colors: ["cream"], styleTags: ["minimal", "tailored"], occasionTags: ["office", "dinner"], formality: 4, fit: "regular", material: "silk", pattern: "solid", warmth: 1, seasonTags: ["spring", "summer"], weatherTags: ["mild"] },
  { id: "black-midi-skirt", name: "Black A-line Midi Skirt", role: "bottom", subcategory: "skirt", colors: ["black"], styleTags: ["minimal", "classic"], occasionTags: ["office", "dinner"], formality: 3, fit: "regular", material: "wool blend", pattern: "solid", warmth: 3, seasonTags: ["fall", "winter"], weatherTags: ["cool"] },
  { id: "black-ballet", name: "Black Leather Ballet Flats", role: "footwear", subcategory: "flats", colors: ["black"], styleTags: ["minimal", "classic"], occasionTags: ["office", "dinner"], formality: 3, fit: "regular", material: "leather", pattern: "solid", warmth: 1, seasonTags: ["spring", "summer"], weatherTags: ["dry", "mild"] },
  { id: "black-oxford", name: "Black Leather Oxford Shoes", role: "footwear", subcategory: "dress shoes", colors: ["black"], styleTags: ["formal", "classic"], occasionTags: ["interview", "wedding", "office"], formality: 5, fit: "regular", material: "leather", pattern: "solid", warmth: 2, seasonTags: ["spring", "fall"], weatherTags: ["dry"] },
  { id: "brown-leather", name: "Brown Leather Overshirt", role: "outerwear", subcategory: "overshirt", colors: ["brown"], styleTags: ["minimal", "contemporary"], occasionTags: ["date", "dinner", "casual"], formality: 3, fit: "relaxed", material: "leather", pattern: "solid", warmth: 3, seasonTags: ["fall", "spring"], weatherTags: ["cool"] },
  { id: "snow-boots", name: "Black Insulated Traction Boots", role: "footwear", subcategory: "winter boots", colors: ["black"], styleTags: ["practical"], occasionTags: ["commute", "casual"], formality: 1, fit: "regular", material: "waterproof leather rubber", pattern: "solid", warmth: 5, seasonTags: ["winter"], weatherTags: ["snow", "ice", "freezing", "rain"] },
  { id: "wool-scarf", name: "Charcoal Wool Scarf", role: "accessory", subcategory: "scarf", colors: ["charcoal"], styleTags: ["minimal", "classic"], occasionTags: ["commute", "dinner"], formality: 3, fit: "regular", material: "wool", pattern: "solid", warmth: 5, seasonTags: ["winter"], weatherTags: ["cold", "freezing"] },
];
const catalog = [...LIVE_EVAL_CLOSET, ...additional];
type ProfileDefinition = Omit<AuditProfile, "items"> & { count: number; eligible: (item: LiveEvalItem) => boolean };
const definitions: ProfileDefinition[] = [
  { id: "A", label: "Minimalist male", age: 24, city: "Chicago", count: 75, budgetUSD: 100, brands: ["Zara", "H&M", "Uniqlo", "Adidas"], preferences: { preferredFit: "relaxed", favoriteColors: ["black", "navy", "cream"], styleAesthetics: ["minimal", "contemporary"] }, eligible: i => !["one_piece", "accessory"].includes(i.role) && !/skirt|blouse|ballet|orange|sandals/.test(i.id) },
  { id: "B", label: "Streetwear", count: 40, budgetUSD: 180, brands: ["Adidas", "Nike", "Carhartt"], preferences: { preferredFit: "oversized", styleAesthetics: ["streetwear"], favoriteColors: ["black", "cream"] }, eligible: i => i.styleTags.includes("streetwear") || /cargos|sneakers|puffer|overshirt|watch/.test(i.id) },
  { id: "C", label: "Corporate professional", count: 36, budgetUSD: 150, brands: ["Uniqlo", "COS", "Theory"], preferences: { preferredFit: "regular", styleAesthetics: ["tailored", "business casual"], avoidedColors: ["orange"] }, eligible: i => i.formality >= 3 && i.role !== "one_piece" && !/skirt|blouse|ballet/.test(i.id) },
  { id: "D", label: "Feminine minimalist", count: 42, budgetUSD: 120, brands: ["COS", "Uniqlo", "Arket"], preferences: { preferredFit: "relaxed", styleAesthetics: ["minimal"], favoriteColors: ["navy", "cream", "black"] }, eligible: i => /midi|blouse|ballet|trousers|knit|coat|watch|scarf|loafers/.test(i.id) },
  { id: "E", label: "Small incomplete wardrobe", count: 10, budgetUSD: 40, brands: ["H&M", "Uniqlo"], preferences: {}, eligible: i => i.role === "top" || i.role === "bottom" },
  { id: "F", label: "Large seasonal wardrobe", count: 300, budgetUSD: 100, brands: ["Zara", "Uniqlo", "Adidas", "COS"], preferences: { preferredFit: "relaxed", styleAesthetics: ["minimal", "casual"] }, eligible: () => true },
  { id: "G", label: "Budget-conscious student", count: 20, budgetUSD: 35, brands: ["H&M", "Uniqlo", "Old Navy"], preferences: { preferredFit: "relaxed", styleAesthetics: ["casual"], favoriteColors: ["blue", "black"] }, eligible: i => i.formality <= 2 && !/sandals|orange/.test(i.id) },
  { id: "H", label: "Cold-weather user", city: "Chicago", count: 32, budgetUSD: 100, brands: ["Uniqlo", "Columbia", "Sorel"], preferences: { preferredFit: "regular", styleAesthetics: ["practical", "classic"] }, eligible: i => i.warmth >= 3 || /watch|scarf/.test(i.id) },
  { id: "I", label: "New empty user", count: 0, budgetUSD: 0, brands: [], preferences: {}, eligible: () => true },
  { id: "J", label: "Complex conflicting profile", count: 45, budgetUSD: 70, brands: ["Zara", "H&M", "Adidas"], preferences: { preferredFit: "relaxed", avoidedColors: ["white"], styleAesthetics: ["minimal"] }, eligible: () => true },
];

export const AUDIT_PROFILES: AuditProfile[] = definitions.map(definition => {
  const { count, eligible, ...profile } = definition;
  const pool = catalog.filter(eligible);
  return { ...profile, items: Array.from({ length: count }, (_, index) => {
    const base = pool[index % pool.length];
    const repeat = Math.floor(index / pool.length);
    return { ...base, id: `audit-${profile.id.toLowerCase()}-${base.id}-${repeat + 1}`, name: repeat ? `${base.name} (${repeat + 1})` : base.name,
      ownerId: `audit-profile-${profile.id.toLowerCase()}`, brand: profile.brands[index % profile.brands.length],
      laundryState: profile.id === "J" && index % 7 === 0 ? "in_laundry" : "clean",
      daysSinceWorn: profile.id === "E" ? null : index % 13 === 0 ? 1 : 10 + index % 80,
      wearCount: profile.id === "F" ? 10 + index % 100 : index % 25,
      ...(profile.id === "J" && index % 17 === 0 ? { deleted: true } : {}),
      ...(profile.id === "E" && index % 3 === 0 || profile.id === "J" && index % 11 === 0 ? { incomplete: true } : {}),
    };
  }) };
});

export function auditCandidate(item: AuditGarment): OutfitCandidate {
  return {
    itemId: item.id, name: item.name, brand: item.brand, category: item.role, subcategory: item.subcategory,
    role: item.role, canonicalRole: item.role, allowedRole: item.role, sourceRole: item.role, sourceCategory: item.role,
    sourceAiMetadataCategory: item.role, colors: item.colors, score: 0.6, vectorScore: 0.6, finalScore: 0.6,
    reason: "Synthetic audit fixture", imageUrl: null, embeddingTextPreview: null,
    status: item.laundryState === "in_laundry" ? "IN_LAUNDRY" : "AVAILABLE", laundryState: item.laundryState,
    daysSinceWorn: item.daysSinceWorn, wearCountSinceWash: 0, pattern: item.pattern,
    aiMetadata: { category: item.role, subcategory: item.subcategory, colors: item.colors, formality: item.formality,
      styleTags: item.styleTags, occasionTags: item.occasionTags,
      ...(!item.incomplete ? { fit: item.fit, material: item.material, warmth: item.warmth, seasonTags: item.seasonTags, weatherTags: item.weatherTags } : {}),
    },
  };
}

export function profileCandidates(profile: AuditProfile, role?: OutfitRole) {
  return profile.items.filter(item => !item.deleted && (!role || item.role === role)).map(auditCandidate);
}
