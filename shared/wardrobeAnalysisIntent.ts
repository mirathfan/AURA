import { isExplicitOutfitRequest } from './auraConversationIntent';
/** Analysis is advisory. These questions do not grant permission to call a shopping provider. */
export type WardrobeAnalysisIntent = 'gaps' | 'palette' | 'versatility' | 'rediscovery' | 'style' | 'season' | 'purchase' | 'outfits' | 'inventory';
export function wardrobeAnalysisIntent(query: string): WardrobeAnalysisIntent | null {
  const q = query.toLowerCase();
  if (/\b(?:different|another|two|three|four|five|[1-5]) (?:[\w-]+ ){0,2}(?:looks?|outfits?)\b/.test(q) && !/\b(?:how many|count|analyze)\b/.test(q)) return null;
  if (/\b(outfits?|looks?)\b/.test(q) && /without (buying|shopping)|no shopping|no buying|buy nothing/.test(q)) return 'outfits';
  if (/\b(rediscover|underused|barely (?:wear|use)|rarely (?:wear|use)|neglected|haven['’]?t (?:i )?worn|have (?:i )?not worn|not worn recently|least worn)\b/.test(q)) return 'rediscovery';
  if (/\b(should i buy|do i (really )?need|is it worth buying)\b/.test(q)) return 'purchase';
  if (/\b(what.*(missing|buy next)|wardrobe gaps?|closet gaps?|missing from my|buy.*most.*(outfits|wardrobe))\b/.test(q)) return 'gaps';
  if (!isExplicitOutfitRequest(q) && /\b(too many black|wardrobe colou?rs?|closet colou?rs?|colou?rs?.*(closet|wardrobe|what i own|my clothes)|palette)\b/.test(q)) return 'palette';
  if (/\b(versatil|capsule|most new outfits|more combinations)\w*/.test(q)) return 'versatility';
  if (/\b(winter|summer|cold weather|warm weather)\b/.test(q) && /\b(wardrobe|closet|ready|missing|need)\b/.test(q)) return 'season';
  if (/\b(my style|style profile|wardrobe style)\b/.test(q)) return 'style';
  if (/\b(analy[sz]e|review|how many)\b/.test(q) && /\b(wardrobe|closet|garments|pieces)\b/.test(q)) return 'inventory';
  if (/\bhow many\b/.test(q) && requestedInventoryCategory(q)) return 'inventory';
  return null;
}
/** Specific subtypes stay narrower than broad roles: a tee is not a shirt. */
export function requestedInventoryCategory(query: string): { label: string; role?: string; pattern?: RegExp } | null {
  const q = query.toLowerCase();
  const types: [string, RegExp, string?][] = [
    ['t-shirts', /\b(?:t[ -]?shirts?|tees?)\b/], ['shirts', /\bshirts?\b/],
    ['trousers', /\b(?:trousers|pants)\b/], ['jeans', /\bjeans\b/],
    ['jackets', /\bjackets?\b/], ['coats', /\bcoats?\b/], ['dresses', /\bdress(?:es)?\b/],
    ['sneakers', /\b(?:sneakers?|trainers?)\b/], ['boots', /\bboots?\b/],
    ['tops', /\btops?\b/, 'top'], ['bottoms', /\bbottoms?\b/, 'bottom'],
    ['shoes', /\b(?:shoes?|footwear)\b/, 'footwear'], ['outerwear', /\bouterwear\b/, 'outerwear'],
  ];
  const found = types.find(([, pattern]) => pattern.test(q));
  return found ? { label: found[0], ...(found[2] ? { role: found[2] } : { pattern: found[1] }) } : null;
}
export type WardrobeChatEvidence = {
  fingerprint: string; totalOwned: number; combinationCount: number; method: 'exact' | 'sampled';
  supportingItemIds: string[]; gaps: { id: string; garmentType: string; itemIds: string[]; reason: string }[];
  providerRequests: 0; modelRequests: 0;
};
