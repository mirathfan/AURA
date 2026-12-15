import { cleanProductReference, type ShoppingProductReference } from '../../shared/stylistShopping';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { resolveUserCurrency } from './currency';
import { app, auth } from './firebase';
import { requireClientAiConsent } from '../privacy/consentClient';
import type { UserProfilePreferences } from '../types/UserProfilePreferences';
import type { ClothingItem } from '../types/ClothingItem';
import type { ProductOption } from '../../shared/shoppingProducts';
import type { WardrobeSuggestion } from './wardrobeSuggestions';
import { getWardrobeCommonColours } from './shoppingRecommendationScoring';

export type ShoppingSearchInput = {
  itemType: string; category?: WardrobeSuggestion['category']; styleTags?: string[]; preferredColors?: string[];
  priceTiers?: ('budget' | 'mid' | 'premium')[]; budgetPreference?: 'budget' | 'mid' | 'premium';
  genderPresentation?: 'mens' | 'womens' | 'unisex'; maxPrice?: number; currency: string; country: string;
  condition: 'new' | 'used' | 'either'; maxResults: number; pageToken?: string;
};
export type ShoppingSearchResult = { ok: boolean; products: ProductOption[]; provider: 'channel3' | 'serpapi';
  cacheHit?: boolean; disabled?: boolean; nextPageToken?: string; status?: 'ready' | 'empty' | 'unavailable' };
type PendingSearch = { promise: Promise<ShoppingSearchResult>; subscribers: (AbortSignal | undefined)[] };
const pending = new Map<string, PendingSearch>();
const searched = new Set<string>();
let activeUser: string | undefined;

const terms = (values: unknown[]) => [...new Set(values.flat().filter((v): v is string => typeof v === 'string')
  .map((v) => v.replace(/https?:\/\/\S+|[\w.%+-]+@[\w.-]+\.[a-z]{2,}|\b[a-f0-9]{8}-[a-f0-9-]{27,}\b/gi, '')
    .replace(/[^a-zA-Z0-9 '&.-]/g, ' ').trim().slice(0, 40)).filter(Boolean))].slice(0, 3);
const countryCurrency: Record<string, string> = { US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', IN: 'INR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR' };
export function buildShoppingSearchInput(profile?: Partial<UserProfilePreferences> | null, wardrobe: Partial<ClothingItem>[] = [], suggestion?: WardrobeSuggestion | null): ShoppingSearchInput {
  const region = String(profile?.region ?? '').toUpperCase();
  const country = /^[A-Z]{2}$/.test(region) ? region : 'US';
  const currency = profile?.preferredCurrency || profile?.detectedCurrency ? resolveUserCurrency(profile) : countryCurrency[country] ?? 'USD';
  const colors = terms([profile?.favoriteColors ?? [], profile?.stylePreferences?.favoriteColors ?? []]);
  const styles = terms([profile?.preferredStyles ?? [], profile?.stylePreferences?.preferredStyles ?? [], profile?.styleAesthetics ?? []]);
  const fit = suggestion?.category === 'bottoms' ? profile?.fitPreferences?.bottomsLeg : profile?.preferredFit;
  return {
    itemType: terms([suggestion?.itemType ?? 'clothing and shoes'])[0] ?? 'clothing',
    ...(suggestion?.category ? { category: suggestion.category } : {}),
    styleTags: terms([fit ?? '', styles, suggestion?.styleTags ?? []]),
    preferredColors: colors.length ? colors : terms([suggestion?.preferredColors ?? [], getWardrobeCommonColours(wardrobe, 2)]),
    priceTiers: suggestion?.priceTiers ?? ['budget', 'mid', 'premium'],
    ...(profile?.budgetPreference ? { budgetPreference: profile.budgetPreference } : {}),
    ...(typeof profile?.shoppingMaxPrice === 'number' && profile.shoppingMaxPrice > 0 ? { maxPrice: profile.shoppingMaxPrice } : {}),
    genderPresentation: profile?.wardrobeMode === 'masculine' ? 'mens' : profile?.wardrobeMode === 'feminine' ? 'womens' : 'unisex',
    currency, country, condition: profile?.sustainabilityPreference === 'secondhand' ? 'used' : profile?.sustainabilityPreference === 'either' ? 'either' : 'new',
    maxResults: 12,
  };
}
export function clearShoppingDiscoverySession() { pending.clear(); searched.clear(); activeUser = undefined; }
export async function discoverShoppingProducts(input: ShoppingSearchInput, options: { cacheOnly?: boolean; refresh?: boolean; signal?: AbortSignal } = {}): Promise<ShoppingSearchResult> {
  const empty: ShoppingSearchResult = { ok: true, products: [], provider: 'channel3', status: 'empty' };
  if (!['1', 'true', 'yes'].includes(String(process.env.EXPO_PUBLIC_LIVE_PRODUCT_SEARCH_ENABLED).toLowerCase())) return { ...empty, disabled: true };
  if (options.signal?.aborted) throw new Error('shopping_cancelled');
  await requireClientAiConsent();
  const uid = auth.currentUser?.uid;
  if (!uid) return empty;
  if (activeUser !== uid) { clearShoppingDiscoverySession(); activeUser = uid; }
  const key = `${uid}:${JSON.stringify(input)}`;
  const cacheOnly = options.cacheOnly || (!options.refresh && searched.has(key));
  const pendingKey = `${key}:${cacheOnly ? 'cache' : 'search'}`;
  const existing = pending.get(pendingKey);
  if (existing) {
    existing.subscribers.push(options.signal);
    const result = await existing.promise;
    if (options.signal?.aborted || auth.currentUser?.uid !== uid) throw new Error('shopping_cancelled');
    return result;
  }
  const subscribers = [options.signal];
  const request = (async () => {
    // Cancellation before submission is real; Firebase callables cannot cancel a
    // server operation already accepted. That request is bounded and never retried.
    await new Promise<void>((resolve) => setTimeout(resolve, 300));
    if (subscribers.every((signal) => signal?.aborted)) throw new Error('shopping_cancelled');
    const call = httpsCallable<ShoppingSearchInput & { cacheOnly: boolean }, ShoppingSearchResult>(getFunctions(app), 'searchLiveProducts', { timeout: 60000 });
    const result = (await call({ ...input, cacheOnly: !!cacheOnly })).data;
    if (!cacheOnly && activeUser === uid) {
      if (searched.size >= 100) searched.delete(searched.values().next().value!);
      searched.add(key);
    }
    return result;
  })();
  const entry = { promise: request, subscribers };
  pending.set(pendingKey, entry);
  try {
    const result = await request;
    if (options.signal?.aborted || auth.currentUser?.uid !== uid) throw new Error('shopping_cancelled');
    return result;
  } finally { if (pending.get(pendingKey) === entry) pending.delete(pendingKey); }
}
export async function currentShoppingProductUrl(product: ProductOption, onRefresh?: (fresh: ProductOption) => void) {
  if (product.sourceProvider !== 'channel3' || !product.providerProductId) return product.affiliateUrl || product.productUrl;
  await requireClientAiConsent();
  const call = httpsCallable(getFunctions(app), 'refreshShoppingProduct', { timeout: 30000 });
  const result = await call({ productId: product.providerProductId, merchant: product.merchant,
    currency: product.currency ?? 'USD', country: product.country ?? 'US', selectedOptions:product.selectedOptions || [], condition: product.condition ?? 'either' });
  const fresh = (result.data as { product: ProductOption | null }).product;
  if (!fresh || fresh.providerProductId !== product.providerProductId || fresh.merchant !== product.merchant) throw new Error('shopping_offer_unavailable');
  onRefresh?.(fresh);
  return fresh.affiliateUrl || fresh.productUrl;
}

// Free, explicit product-ID refresh. No search or stored catalog snapshot is needed.
const pendingDetails = new Map<string, Promise<ProductOption | null>>();
export async function refreshStylistProduct(reference: ShoppingProductReference): Promise<ProductOption | null> {
  const ref = cleanProductReference(reference), uid = auth.currentUser?.uid;
  if (!uid || !ref || ref.provider !== 'channel3') return null;
  await requireClientAiConsent();
  const key = JSON.stringify([uid,ref]);
  if (!pendingDetails.has(key)) {
    const call = httpsCallable(getFunctions(app), 'refreshShoppingProduct', {timeout:30000});
    pendingDetails.set(key, call({productId:ref.productId,merchant:ref.merchant,currency:ref.currency,country:ref.country,selectedOptions:ref.selectedOptions || [],condition:'either'})
      .then(result => (result.data as {product:ProductOption|null}).product)
      .then(p => auth.currentUser?.uid === uid && p?.providerProductId === ref.productId && p?.merchant === ref.merchant && p?.currency === ref.currency && (ref.selectedOptions || []).every(s => p.selectedOptions?.some(o => o.name.toLowerCase() === s.name.toLowerCase() && o.label.toLowerCase() === s.label.toLowerCase())) ? p : null)
      .finally(() => pendingDetails.delete(key)));
  }
  return pendingDetails.get(key)!;
}
