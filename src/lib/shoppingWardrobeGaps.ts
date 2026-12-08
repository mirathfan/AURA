import { analyzeWardrobe, type WardrobeGapInsight } from '../../shared/wardrobeAnalysis';
import { isAnalysisOwnedItem, normalizeWardrobeItem, strings, token } from '../../shared/wardrobeEvidence';
import type { ClothingItem } from '../types/ClothingItem';
import type { UserProfilePreferences } from '../types/UserProfilePreferences';
import type { WardrobeGap } from '../types/shoppingRecommendations';
export type ShoppingWardrobeGapSignal = { occasion?: string | null; season?: string | null; styleTags?: string[] | null; itemIds?: string[] | null; missingPieces?: string[] | null; addToComplete?: string[] | null; upgradeSuggestions?: string[] | null };
export type DetectShoppingWardrobeGapsInput = { userId?: string; inventoryComplete?: boolean; wardrobeItems?: Partial<ClothingItem>[] | null; profilePreferences?: Partial<UserProfilePreferences> | null; recentOutfits?: ShoppingWardrobeGapSignal[] | null; savedLooks?: ShoppingWardrobeGapSignal[] | null };
const categories: Record<string, string> = { top: 'tops', bottom: 'bottoms', footwear: 'footwear', outerwear: 'outerwear', accessory: 'accessories', one_piece: 'one_piece', unknown: 'unknown' };
export const normalizeShoppingGapToken = token;
export const normalizeShoppingGapTokens = strings;
export function getShoppingGapItemCategory(item: Partial<ClothingItem>) { return categories[normalizeWardrobeItem(item).role]; }
export function getShoppingWardrobeCategoryCounts(items?: Partial<ClothingItem>[] | null) {
  const counts: Record<string, number> = { tops: 0, bottoms: 0, footwear: 0, outerwear: 0, accessories: 0, one_piece: 0, unknown: 0 };
  (items || []).filter((i) => isAnalysisOwnedItem(i)).forEach((i) => { counts[getShoppingGapItemCategory(i)]++; }); return counts;
}
export function shoppingGapFromInsight(gap: WardrobeGapInsight): WardrobeGap {
  return { id: gap.id, type: gap.kind, category: categories[gap.role], priorityScore: gap.priority === 'high' ? 75 : gap.priority === 'medium' ? 50 : 20,
    explanation: gap.reason, suggestedCategories: [categories[gap.role]], suggestedColours: [], suggestedStyleTags: [], source: 'wardrobe_analysis', evidenceItemIds: gap.itemIds, evidenceKey: gap.evidenceKey };
}
export function detectShoppingWardrobeGaps(input: DetectShoppingWardrobeGapsInput): WardrobeGap[] {
  const analysis = analyzeWardrobe({ userId: input.userId, items: input.wardrobeItems || [], preferences: input.profilePreferences, inventoryComplete: input.inventoryComplete });
  return analysis.shoppingAllowed ? analysis.gaps.filter((g) => g.kind !== 'insufficient').map(shoppingGapFromInsight) : [];
}
