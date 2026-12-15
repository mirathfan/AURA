import { productAvailabilityLabel, productOfferState, productPriceLabel, OFFER_REVIEW_WINDOW_MS } from '../../shared/productOffer';
const now = Date.parse('2026-12-04T18:00:00Z');
const listed = { price: 49.99, currency: 'USD', offerEvidence: { source: 'provider' as const, price: 'listed' as const, availability: 'listed_in_stock' as const, retrievedAt: new Date(now).toISOString() } };
test('a fresh catalog fetch never guarantees merchant price or stock', () => {
  expect(productOfferState(listed, now)).toMatchObject({ price: 'listed', availability: 'listed_in_stock', estimated: true, needsRefresh: false });
  expect(productPriceLabel(listed, '$49.99', now)).toBe('Last listed at $49.99');
  expect(productAvailabilityLabel(listed, now)).toContain('may have changed');
});
test('stale, missing, unavailable and unknown offers remain distinct', () => {
  expect(productOfferState(listed, now + OFFER_REVIEW_WINDOW_MS + 1).needsRefresh).toBe(true);
  expect(productPriceLabel({currency: 'USD'}, '$0', now)).toBe('Check current price');
  expect(productOfferState({inStock: false}, now).availability).toBe('unavailable');
  expect(productOfferState({inStock: true}, now).availability).toBe('unknown');
});
test('merchant verification needs explicit evidence and expires', () => {
  const verified = { ...listed, offerEvidence: { source: 'merchant' as const, price: 'verified' as const, availability: 'confirmed_in_stock' as const, verifiedAt: new Date(now).toISOString(), retrievedAt: new Date(now).toISOString() } };
  expect(productOfferState(verified, now)).toMatchObject({price: 'verified', availability: 'confirmed_in_stock'});
  expect(productOfferState(verified, now + OFFER_REVIEW_WINDOW_MS + 1)).toMatchObject({price: 'listed', availability: 'unknown'});
});
