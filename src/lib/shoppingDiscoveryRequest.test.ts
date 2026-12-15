import { httpsCallable } from 'firebase/functions';
import { auth } from './firebase';
import { buildShoppingSearchInput, clearShoppingDiscoverySession, currentShoppingProductUrl, discoverShoppingProducts } from './shoppingDiscovery';
jest.mock('firebase/functions', () => ({ getFunctions: jest.fn(), httpsCallable: jest.fn() }));
jest.mock('./firebase', () => ({ app: {}, auth: { currentUser: { uid: 'first-user' } } }));
jest.mock('../privacy/consentClient', () => ({ requireClientAiConsent: jest.fn().mockResolvedValue(undefined) }));
const call = jest.fn();
beforeEach(() => { jest.clearAllMocks(); clearShoppingDiscoverySession(); process.env.EXPO_PUBLIC_LIVE_PRODUCT_SEARCH_ENABLED = 'true';
  (httpsCallable as jest.Mock).mockReturnValue(call); call.mockResolvedValue({ data: { ok: true, products: [], provider: 'channel3' } }); });
test('provider payload contains minimal relevant preferences and no personal identifiers or closet objects', () => {
  const request = buildShoppingSearchInput({ firstName: 'Private', displayName: 'Private Person',
    preferredStyles: ['minimalist person@example.com'], region: 'GB', currencyMode: 'manual', preferredCurrency: 'GBP', shoppingMaxPrice: 100 },
  [{ id: 'private-id', name: 'Secret', originalImageUrl: 'https://private.example/photo', category: 'Tops', primaryColor: 'black' }]);
  expect(request).toMatchObject({ country: 'GB', currency: 'GBP', maxPrice: 100, styleTags: ['minimalist'] });
  expect(JSON.stringify(request)).not.toMatch(/Private|Secret|private|@|photo|wardrobe/);
});
test('concurrent calls coalesce; repeated visits become cache-only; explicit refresh can search', async () => {
  const input = buildShoppingSearchInput();
  await Promise.all([discoverShoppingProducts(input), discoverShoppingProducts(input)]);
  expect(call).toHaveBeenCalledTimes(1); expect(call.mock.calls[0][0].cacheOnly).toBe(false);
  await discoverShoppingProducts(input); expect(call.mock.calls[1][0].cacheOnly).toBe(true);
  await discoverShoppingProducts(input, { refresh: true }); expect(call.mock.calls[2][0].cacheOnly).toBe(false);
});
test('account change isolates session state', async () => {
  const input = buildShoppingSearchInput();
  await discoverShoppingProducts(input);
  Object.assign(auth, { currentUser: { uid: 'second-user' } });
  await discoverShoppingProducts(input);
  expect(call.mock.calls[1][0].cacheOnly).toBe(false);
});
test('cancelled debounce does not call a provider', async () => {
  const control = new AbortController();
  const request = discoverShoppingProducts(buildShoppingSearchInput(), { signal: control.signal });
  control.abort(); await expect(request).rejects.toThrow('shopping_cancelled'); expect(call).not.toHaveBeenCalled();
});
test('one cancelled screen does not cancel a concurrent interested screen', async () => {
  const input = buildShoppingSearchInput(), controller = new AbortController();
  const cancelled = discoverShoppingProducts(input, { signal: controller.signal }).catch((error) => error.message);
  const interested = discoverShoppingProducts(input);
  controller.abort();
  expect(await cancelled).toBe('shopping_cancelled');
  expect((await interested).ok).toBe(true);
  expect(call).toHaveBeenCalledTimes(1);
});
test('opening a provider offer refreshes displayed facts and preserves the merchant and attribution', async () => {
  const product = { id: 'channel3-test', providerProductId: 'test', sourceProvider: 'channel3' as const,
    title: 'Fixture hoodie', brand: 'Fixture', merchant: 'shop.example', productUrl: 'https://buy.trychannel3.com/old',
    price: 45, currency: 'USD', tier: 'budget' as const, source: 'live' as const, affiliateEligible: true };
  const fresh = { ...product, price: 44, affiliateUrl: 'https://buy.trychannel3.com/current' };
  call.mockResolvedValue({ data: { product: fresh } });
  const onRefresh = jest.fn();
  expect(await currentShoppingProductUrl(product, onRefresh)).toBe(fresh.affiliateUrl);
  expect(onRefresh).toHaveBeenCalledWith(fresh);
  call.mockResolvedValue({ data: { product: { ...fresh, merchant: 'different.example' } } });
  await expect(currentShoppingProductUrl(product)).rejects.toThrow('shopping_offer_unavailable');
});
