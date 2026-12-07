import { generateShoppingRecommendations, scoreSizeFit } from './shoppingRecommendationScoring';
import type { ShoppingProduct } from '../types/shoppingRecommendations';

const product: ShoppingProduct = { id: 'fixture-tee', title: 'Cotton tee', brand: 'Fixture Brand',
  url: 'https://shop.example/tee', category: 'tops', colours: ['white'], sizesAvailable: ['XL'],
  styleTags: ['casual'], seasonTags: [], occasionTags: [], material: 'cotton', price: 30, currency: 'USD' };

test('size evidence uses exact normalized values, never substring matches', () => {
  expect(scoreSizeFit(product, { defaultSizes: { tops: 'L' } }).reasons).not.toContain('available_in_size');
  expect(scoreSizeFit({ ...product, sizesAvailable: ['extra large'] }, { defaultSizes: { tops: 'XL' } }).reasons)
    .toContain('available_in_size');
});

test('explicitly avoided brands and materials are hard exclusions', () => {
  expect(generateShoppingRecommendations({ shoppingProducts: [product],
    profilePreferences: { avoidedBrands: ['Fixture Brand'] } })).toEqual([]);
  expect(generateShoppingRecommendations({ shoppingProducts: [product],
    profilePreferences: { avoidedMaterials: ['cotton'] } })).toEqual([]);
});

test('a shared generic title without brand or color does not establish duplicate identity', () => {
  const products = ['first', 'second'].map(id => ({ ...product, id, title: 'Shirt', brand: undefined, colours: [] }));
  expect(generateShoppingRecommendations({ shoppingProducts: products })).toHaveLength(2);
});

test('different selected sizes and provider namespaces stay distinct', () => {
  const products = [
    { ...product, id: 'size-m', providerProductId: 'same', sourceProvider: 'channel3' as const, selectedOptions: [{ name: 'Size', label: 'M' }] },
    { ...product, id: 'size-l', providerProductId: 'same', sourceProvider: 'channel3' as const, selectedOptions: [{ name: 'Size', label: 'L' }] },
    { ...product, id: 'other-provider', providerProductId: 'same', sourceProvider: 'serpapi' as const, brand: 'Other Brand' },
  ];
  expect(generateShoppingRecommendations({ shoppingProducts: products })).toHaveLength(3);
});

const pool: ShoppingProduct[] = [
  { ...product, id: 'wide', title: 'Wide leg trousers', category: 'bottoms', colours: ['cream'], styleTags: ['minimalist'], fit: 'wide', price: 70, brand: 'Field' },
  { ...product, id: 'skinny', title: 'Skinny trousers', category: 'bottoms', colours: ['cream'], styleTags: ['minimalist'], fit: 'skinny', price: 70, brand: 'Field' },
  { ...product, id: 'street', title: 'Oversized graphic tee', colours: ['black'], styleTags: ['streetwear'], fit: 'oversized', price: 55, brand: 'Street' },
  { ...product, id: 'shoe', title: 'Everyday sneakers', category: 'footwear', colours: ['white'], styleTags: ['streetwear'], price: 120, brand: 'Court' },
  { ...product, id: 'office', title: 'Smart casual blazer', category: 'outerwear', colours: ['navy'], styleTags: ['professional', 'smart casual'], price: 150, brand: 'Work' },
  { ...product, id: 'basic', title: 'Everyday cotton tee', colours: ['white'], styleTags: ['everyday'], price: 19, brand: 'Basics' },
  { ...product, id: 'wool', title: 'Wool sweater', colours: ['cream'], material: 'wool', styleTags: ['minimalist'], price: 39, brand: 'Restricted' },
  { ...product, id: 'expensive', title: 'Luxury cotton shirt', colours: ['white'], styleTags: ['professional'], price: 240, brand: 'Luxury' },
].map((p) => ({ ...p, imageUrl: 'https://fixtures.example/image.png', imageQuality: 1 }));
const profiles = {
  A: { shoppingMaxPrice: 100, favoriteColors: ['cream'], preferredStyles: ['minimalist'], fitPreferences: { bottomsLeg: 'wide' as const } },
  B: { shoppingMaxPrice: 150, favoriteColors: ['black'], preferredStyles: ['streetwear'], preferredFit: 'oversized' as const },
  C: { shoppingMaxPrice: 200, favoriteColors: ['navy'], preferredStyles: ['professional', 'smart casual'] },
  D: { shoppingMaxPrice: 40, preferredStyles: ['everyday'] },
  E: {},
  F: { shoppingMaxPrice: 100, preferredBrands: ['Field'], avoidedBrands: ['Restricted', 'Street'], avoidedMaterials: ['wool'] },
};
const extensiveWardrobe = Array.from({ length: 30 }, (_, index) => ({ id: `owned-${index}`,
  ...[
    { category: 'Tops', type: 'tee', name: 'Cotton tee', primaryColor: 'white' },
    { category: 'Bottoms', type: 'trousers', name: 'Black trousers', primaryColor: 'black' },
    { category: 'Footwear', type: 'sneakers', name: 'White sneakers', primaryColor: 'white' },
    { category: 'Outerwear', type: 'jacket', name: 'Black jacket', primaryColor: 'black' },
    { category: 'Accessories', type: 'bag', name: 'Brown bag', primaryColor: 'brown' },
  ][index % 5],
}));
const ranks = (key: keyof typeof profiles) => generateShoppingRecommendations({ shoppingProducts: pool,
  profilePreferences: profiles[key], wardrobeItems: key === 'F' ? extensiveWardrobe : [], includeDebug: true });
test('six profiles rank the same pool with distinct, evidence-based preferences', () => {
  expect(ranks('A')[0].product.id).toBe('wide');
  expect(ranks('B')[0].product.id).toBe('street');
  expect(ranks('C')[0].product.id).toBe('office');
  expect(ranks('D')[0].product.id).toBe('basic');
  expect(ranks('E').length).toBe(pool.length);
  expect(ranks('F').some((r) => ['wool', 'street'].includes(r.product.id))).toBe(false);
  expect(ranks('F').some((r) => r.product.id === 'basic')).toBe(false);
  for (const key of ['A', 'B', 'C', 'D', 'F'] as const) {
    expect(ranks(key).every((r) => r.product.price! <= profiles[key].shoppingMaxPrice)).toBe(true);
  }
});
test('strict price rejects unknown and nonfinite prices; wrong currencies are not compared', () => {
  const input = { profilePreferences: { shoppingMaxPrice: 40, preferredCurrency: 'USD' } };
  for (const change of [{ price: undefined }, { price: NaN }, { price: 41 }, { currency: 'EUR' }, { currency: undefined }]) {
    expect(generateShoppingRecommendations({ ...input, shoppingProducts: [{ ...product, ...change }] })).toEqual([]);
  }
});
test('multiple equivalent owned products are suppressed unless explicitly requested', () => {
  const wardrobe = [1, 2].map((id) => ({ id: String(id), name: 'Cotton tee', type: 'tee', category: 'Tops', primaryColor: 'white' }));
  expect(generateShoppingRecommendations({ shoppingProducts: [product], wardrobeItems: wardrobe })).toEqual([]);
  expect(generateShoppingRecommendations({ shoppingProducts: [product], wardrobeItems: wardrobe,
    context: { sourceSurface: 'home', allowOwnedDuplicates: true } })).toHaveLength(1);
});
test('complementary wardrobe evidence raises rank; empty closets produce no invented matches', () => {
  const jacket = { ...product, id: 'jacket', category: 'outerwear', colours: ['brown'], title: 'Brown overshirt' };
  const owned = [{ id: 'pants', category: 'Bottoms', name: 'Black trousers', primaryColor: 'black', isFavorite: true }];
  const base = generateShoppingRecommendations({ shoppingProducts: [jacket] })[0];
  const result = generateShoppingRecommendations({ shoppingProducts: [jacket], wardrobeItems: owned })[0];
  expect(result.score).toBeGreaterThan(base.score);
  expect(result.reasons).toContain('matches_wardrobe');
  expect(base.reasons).not.toContain('matches_wardrobe');
  expect(base.explanation).not.toContain('your wardrobe');
});
test('unknown sizes and numerical sizes without region evidence do not claim availability', () => {
  expect(scoreSizeFit({ ...product, sizesAvailable: [] }, { defaultSizes: { tops: 'M' } }).reasons).toEqual([]);
  expect(scoreSizeFit({ ...product, category: 'footwear', sizesAvailable: ['9'] }, { defaultSizes: { shoes: '9' } }).reasons).toEqual([]);
});
test('deduplicates multiple merchants and diversifies brands without affiliate rank signals', () => {
  const products = [
    { ...product, id: 'one', providerProductId: 'same', retailer: 'a', imageUrl: 'https://fixture.example/one' },
    { ...product, id: 'two', providerProductId: 'same', retailer: 'b', imageUrl: 'https://fixture.example/two' },
    { ...product, id: 'three', title: 'Different tee', brand: 'Another' },
  ];
  const result = generateShoppingRecommendations({ shoppingProducts: products });
  expect(result).toHaveLength(2);
  expect(new Set(result.map((r) => r.product.brand)).size).toBe(2);
});
test('ranking weights change soft ordering but cannot disable exclusions', () => {
  const zero = { preference: 0, fit: 0, colour: 0 };
  const altered = generateShoppingRecommendations({ shoppingProducts: pool, profilePreferences: profiles.A, weights: zero });
  expect(altered.map((r) => r.product.id)).not.toEqual(ranks('A').map((r) => r.product.id));
  expect(generateShoppingRecommendations({ shoppingProducts: [product], profilePreferences: { avoidedBrands: ['Fixture Brand'] }, weights: zero })).toEqual([]);
});
test('known weather and seasonal evidence influence rank without inventing unknown suitability', () => {
  const winter = { ...product, id: 'winter', title: 'Winter layer', seasonTags: ['winter'] };
  const summer = { ...product, id: 'summer', title: 'Summer layer', seasonTags: ['summer'] };
  const ranked = (temperatureC?: number) => generateShoppingRecommendations({ shoppingProducts: [winter, summer], context: { sourceSurface: 'home', temperatureC } });
  expect(ranked(5)[0].product.id).toBe('winter');
  expect(ranked(30)[0].product.id).toBe('summer');
  expect(ranked(5)[0].reasons).toContain('weather_appropriate');
  expect(ranked().every((r) => !r.reasons.includes('weather_appropriate'))).toBe(true);
});
