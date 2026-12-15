/** Provider-neutral evidence. No images, private measurements or model output are needed. */
export type WardrobeRole = "top" | "bottom" | "footwear" | "outerwear" | "accessory" | "one_piece" | "unknown";
export type WardrobeEvidenceItem = {
  id: string; name: string; role: WardrobeRole; subcategory: string; colors: string[]; colorFamilies: string[];
  fit: string; pattern: string; materials: string[]; styles: string[]; formality: string;
  seasons: string[]; weather: string[]; occasions: string[]; favorite: boolean;
  acquiredAt: number | null; lastWornAt: number | null; laundry: boolean;
  identity: string | null; metadata: Record<string, unknown>;
};
export type WardrobeAnalysisContext = { season?: string; temperatureC?: number; occasion?: string; noShopping?: boolean };
export type WardrobeDismissal = { id: string; evidenceKey: string; kind: "dismissed" | "already_owned"; at: number };
export type WardrobeAnalysisInput = {
  userId?: string; items: readonly unknown[]; preferences?: unknown; history?: readonly unknown[];
  now?: number; context?: WardrobeAnalysisContext; inventoryComplete?: boolean;
  constraints?: { role: WardrobeRole; itemIds: string[]; occurrences: number }[];
};
export type WardrobeCombination = { itemIds: string[]; score: number; scoreBreakdown?: import("../functions/src/ai/wardrobeIntelligence/outfitTypes").OutfitScoreBreakdown };
export type WardrobeCombinationAnalysis = {
  count: number; evaluated: number; searchSpace: number; method: "exact" | "sampled";
  combinations: WardrobeCombination[]; perItem: Record<string, number>; readyCount: number;
  label: string; scope: string; rejectedForColor: number;
};
export type WardrobeGapCategory = "missing_essential" | "complement" | "seasonal_protection" | "occasion" | "footwear" | "layering" | "color_coordination" | "versatility" | "repeated_constraints";
export type WardrobeGapInsight = {
  categories?: WardrobeGapCategory[];
  id: string; evidenceKey: string; role: WardrobeRole; garmentType: string;
  kind: "functional" | "useful" | "optional" | "insufficient";
  reason: string; evidence: string[]; itemIds: string[]; benefit: string;
  priority: "high" | "medium" | "low"; confidence: "high" | "medium" | "low"; needsInformation: boolean;
  hypotheticalCombinations: number; countingMethod: "exact" | "sampled";
};
export type WardrobeSimilarity = {
  itemIds: [string, string]; kind: "exact" | "very_similar" | "different_purpose" | "complementary" | "insufficient";
  reason: string;
};
export type WardrobeAnalysis = {
  version: number; fingerprint: string; inventoryComplete: boolean; items: WardrobeEvidenceItem[];
  inventory: { total: number; ready: number; unknownRole: number; distributions: Record<string, Record<string, number>>; favorites: string[]; recent: string[] };
  combinations: WardrobeCombinationAnalysis; gaps: WardrobeGapInsight[]; suppressedGapCount: number;
  conclusion: "empty" | "insufficient_evidence" | "meaningful_gaps" | "no_meaningful_gap";
  similarities: WardrobeSimilarity[]; similarityPairsEvaluated: number;
  wear: { recordedDays: number; plannedDays: number; historyAvailable: boolean; frequent: { itemId: string; recordedWears: number }[]; rediscover: { itemId: string; lastWornAt: number; reason: string }[]; unknownItemIds: string[] };
  style: { explicit: string[]; composition: Record<string, number>; observedWear: Record<string, number>; note: string };
  shoppingAllowed: boolean; limitations: string[];
};
