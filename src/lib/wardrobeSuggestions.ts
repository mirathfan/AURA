import { analyzeWardrobe, type WardrobeGapInsight } from '../../shared/wardrobeAnalysis';
import { isAnalysisOwnedItem, normalizeWardrobeItem } from '../../shared/wardrobeEvidence';
import type { ClothingItem } from '../types/ClothingItem';
import type { UserProfilePreferences } from '../types/UserProfilePreferences';
export type WardrobeSuggestion = {
  id: string; itemType: string; category: 'tops' | 'bottoms' | 'footwear' | 'outerwear' | 'accessories';
  reason: string; priority: 'high' | 'medium' | 'low'; impactScore: number; outfitsUnlockedEstimate: number;
  styleTags: string[]; preferredColors: string[]; priceTiers: ('budget' | 'mid' | 'premium')[];
  evidenceItemIds?: string[]; benefitLabel?: string;
};
export type WardrobeSuggestionLookSignal = { addToComplete?: string[] | null; missingPieces?: string[] | null; upgradeSuggestions?: string[] | null };
export type BuildWardrobeSuggestionsInput = { userId?: string; items?: Partial<ClothingItem>[] | null; profilePreferences?: Partial<UserProfilePreferences> | null; savedLooks?: WardrobeSuggestionLookSignal[] | null };
type SuggestionCategory = WardrobeSuggestion['category'];
const roleCategory: Record<string, SuggestionCategory> = { top: 'tops', bottom: 'bottoms', footwear: 'footwear', outerwear: 'outerwear', accessory: 'accessories' };
export function groupWardrobeSuggestionItems(items?: Partial<ClothingItem>[] | null) {
  const groups: Record<SuggestionCategory, Partial<ClothingItem>[]> = { tops: [], bottoms: [], footwear: [], outerwear: [], accessories: [] };
  (items || []).filter((i) => isAnalysisOwnedItem(i)).forEach((i) => { const category = roleCategory[normalizeWardrobeItem(i).role]; if (category) groups[category].push(i); });
  return groups;
}
export function suggestionFromWardrobeGap(gap: WardrobeGapInsight): WardrobeSuggestion {
  return { id: gap.id, itemType: gap.garmentType, category: roleCategory[gap.role] || 'tops', reason: gap.reason,
    priority: gap.priority, impactScore: gap.priority === 'high' ? 75 : gap.priority === 'medium' ? 50 : 20,
    outfitsUnlockedEstimate: gap.hypotheticalCombinations, benefitLabel: gap.benefit, evidenceItemIds: gap.itemIds,
    styleTags: [], preferredColors: [], priceTiers: ['budget', 'mid', 'premium'] };
}
export function buildWardrobeSuggestions(input: BuildWardrobeSuggestionsInput): WardrobeSuggestion[] {
  const analysis = analyzeWardrobe({ userId: input.userId, items: input.items || [], preferences: input.profilePreferences });
  return analysis.shoppingAllowed ? analysis.gaps.filter((g) => g.kind !== 'insufficient').map(suggestionFromWardrobeGap) : [];
}
export function inferSuggestionCategoryFromText(value: string): SuggestionCategory {
  const text = value.toLowerCase();
  if (/shoe|sneaker|boot|loafer|heel|sandal|footwear/.test(text)) return 'footwear';
  if (/jacket|coat|blazer|bomber|outerwear|overshirt|hoodie|layer/.test(text)) return 'outerwear';
  if (/belt|watch|bag|hat|cap|sunglasses|jewelry|scarf|accessor/.test(text)) return 'accessories';
  if (/pant|trouser|jean|short|skirt|bottom/.test(text)) return 'bottoms';
  return 'tops';
}
export function buildAdHocWardrobeSuggestion(itemType: string): WardrobeSuggestion {
  const label = itemType.replace(/^add to complete\s*:?\s*/i, '').trim() || 'Selected piece';
  return { id: `explore-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80)}`, itemType: label, category: inferSuggestionCategoryFromText(label), reason: 'Explore this piece based on your request; wardrobe benefit has not been verified.', priority: 'low', impactScore: 0, outfitsUnlockedEstimate: 0, styleTags: [], preferredColors: [], priceTiers: ['budget', 'mid', 'premium'] };
}
