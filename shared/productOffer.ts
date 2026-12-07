// Retrieval time is not merchant verification time. Keep the evidence explicit.
export type ProductOfferEvidence = {
  price: 'listed' | 'verified' | 'unknown';
  availability: 'listed_in_stock' | 'confirmed_in_stock' | 'unavailable' | 'unknown';
  source: 'provider' | 'merchant';
  retrievedAt?: string;
  verifiedAt?: string;
};
export type OfferProduct = {
  price?: number; currency?: string; inStock?: boolean; lastUpdatedAt?: string;
  offerEvidence?: ProductOfferEvidence;
};
export const OFFER_REVIEW_WINDOW_MS = 15 * 60_000;
function recent(value: string | undefined, now: number) {
  const timestamp = Date.parse(value ?? '');
  return Number.isFinite(timestamp) && timestamp <= now + 60_000 && now - timestamp <= OFFER_REVIEW_WINDOW_MS;
}
export function productOfferState(product: OfferProduct, now = Date.now()) {
  const evidence = product.offerEvidence;
  const priced = typeof product.price === 'number' && Number.isFinite(product.price) && product.price > 0 && /^[A-Z]{3}$/.test(product.currency ?? '');
  const merchantChecked = evidence?.source === 'merchant' && recent(evidence.verifiedAt, now);
  const price = !priced ? 'unknown' : evidence?.price === 'verified' && merchantChecked ? 'verified' : 'listed';
  const availability = product.inStock === false || evidence?.availability === 'unavailable' ? 'unavailable'
    : evidence?.availability === 'confirmed_in_stock' && merchantChecked ? 'confirmed_in_stock'
      : evidence?.availability === 'listed_in_stock' ? 'listed_in_stock' : 'unknown';
  return { price, availability,
    needsRefresh: !recent(evidence?.retrievedAt ?? product.lastUpdatedAt, now),
    estimated: price !== 'verified',
  } as const;
}
export function productPriceLabel(product: OfferProduct, formattedPrice: string, now = Date.now()) {
  const state = productOfferState(product, now);
  return state.price === 'unknown' ? 'Check current price'
    : state.price === 'verified' ? `Checked at ${formattedPrice}` : `Last listed at ${formattedPrice}`;
}
export function productAvailabilityLabel(product: OfferProduct, now = Date.now()) {
  const state = productOfferState(product, now);
  if (state.availability === 'unavailable') return 'This offer is unavailable';
  if (state.availability === 'confirmed_in_stock') return 'Available when checked; confirm your size with the retailer';
  return state.availability === 'listed_in_stock' ? 'Listed as available; availability may have changed' : 'Check availability with the retailer';
}
