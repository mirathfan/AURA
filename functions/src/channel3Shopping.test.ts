import type { NormalizedSearchRequest } from "./products/types";

jest.mock("./shared/safeFetch", () => ({ safeFetch: jest.fn() }));
jest.mock("./shared/channel3Usage", () => ({ reserveChannel3Request: jest.fn().mockResolvedValue(true) }));
jest.mock("./shared/channel3Primary", () => ({ normalizeChannel3Images: jest.fn().mockResolvedValue([{ url: "https://cdn.trychannel3.com/fixture", kind: "cleaned", shotType: "flat_lay" }]) }));
jest.mock("./shared/channel3", () => ({ channel3Secrets: [] }));
jest.mock("./shared/channel3PreviewCache", () => ({ shareChannel3Result: jest.fn() }));
jest.mock("./shared/logger", () => ({ logger: { info: jest.fn(), warn: jest.fn() }, setLogContext: jest.fn(), tracedHandler: (fn: unknown) => fn }));
jest.mock("./shared/rateLimit", () => ({ assertFunctionRateLimit: jest.fn(), RATE_LIMITS: { productSearch: {} }, redactUid: () => "redacted" }));
jest.mock("./products/productCache", () => ({ buildProductSearchCacheKey: () => "key", getCachedProductSearch: jest.fn().mockResolvedValue(null), setCachedProductSearch: jest.fn() }));
jest.mock("./products/serpApiProvider", () => ({ searchSerpApiProducts: jest.fn().mockResolvedValue([]) }));
import { safeFetch } from "./shared/safeFetch";
import { reserveChannel3Request } from "./shared/channel3Usage";
import { normalizeChannel3Images } from "./shared/channel3Primary";
import { shareChannel3Result } from "./shared/channel3PreviewCache";
import { normalizeChannel3ShoppingProduct, openChannel3PageToken, sealChannel3PageToken, searchChannel3Products, resetChannel3ShoppingCircuit } from "./products/channel3Provider";
import { normalizeShoppingRequest, runShoppingSearch } from "./products/searchLiveProducts";
import { searchSerpApiProducts } from "./products/serpApiProvider";
import { buildAffiliateUrl } from "./affiliate/affiliateLinks";

const request: NormalizedSearchRequest = { itemType: "shirt", query: "cotton shirt", category: "tops",
  maxResults: 12, country: "us", language: "en", currency: "USD", condition: "new",
  styleTags: [], preferredColors: [], preferredBrands: [], priceTiers: ["budget"], genderPresentation: "unisex" };
const raw = { id: "fixture1", title: "Cotton shirt", brands: [{ id: "b", name: "Fixture" }], category: { title: "Shirts" },
  images: [{ url: "https://cdn.trychannel3.com/fixture", is_main_image: true, shot_type: "flat_lay" }],
  structured_attributes: { color: ["White"], fit: ["regular"] }, materials: ["cotton"],
  offers: [{ url: "https://www.buy.trychannel3.com/offer?v=selected", domain: "shop.example", price: { price: 35, currency: "USD" }, availability: "InStock", condition: "new" }],
  variants: { selected: [{ name: "Color", label: "White" }], options: [{ name: "Size", values: [{ label: "M", exists: true, available: null }] }] } };
const response = (data: unknown, status = 200) => ({ ok: status === 200, status, text: JSON.stringify(data) });
test("a freshly fetched provider offer is listed evidence, not merchant-verified price or stock", async () => {
  const product = await normalizeChannel3ShoppingProduct(raw, request);
  expect(product).toMatchObject({ offerEvidence: { price: "listed", availability: "listed_in_stock", source: "provider", retrievedAt: expect.any(String) } });
  expect(product?.inStock).not.toBe(true);
});
const cache = new Map<string, unknown>();
beforeEach(() => {
  jest.clearAllMocks(); cache.clear(); resetChannel3ShoppingCircuit();
  process.env.CHANNEL3_API_KEY = "synthetic-test-key"; process.env.CHANNEL3_ENABLED = "true";
  process.env.PRODUCT_SEARCH_ENABLED = "true"; process.env.PRODUCT_SEARCH_PROVIDER = "channel3";
  process.env.SERPAPI_API_KEY = "synthetic-test-key"; delete process.env.PRODUCT_SEARCH_SERPAPI_FALLBACK;
  (reserveChannel3Request as jest.Mock).mockResolvedValue(true);
  (normalizeChannel3Images as jest.Mock).mockResolvedValue([{ url: "https://cdn.trychannel3.com/fixture", kind: "cleaned", shotType: "flat_lay" }]);
  (shareChannel3Result as jest.Mock).mockImplementation(async (key, resolve, _ttl, readOnly) => {
    if (cache.has(key)) return { value: cache.get(key), cacheHit: true };
    if (readOnly) return { value: null, cacheHit: false };
    const value = await resolve(); cache.set(key, value); return { value, cacheHit: false };
  });
  (safeFetch as jest.Mock).mockResolvedValue(response({ products: [raw], next_page_token: "opaque" }));
});

test("normalizes offer currency, metadata and product-bound image without inventing size stock", async () => {
  const result = await normalizeChannel3ShoppingProduct(raw, request);
  expect(result).toMatchObject({ id: "channel3-fixture1", price: 35, currency: "USD", merchant: "shop.example",
    colours: ["White"], sizesAvailable: [], imageRetentionAllowed: false, fit: "regular" });
  expect(result?.inStock).toBeUndefined();
  expect(result?.merchantUrl).toBeUndefined();
  expect(result?.affiliateUrl).toBe(raw.offers[0].url);
});
test.each([
  ["wrong currency", { offers: [{ ...raw.offers[0], price: { price: 35, currency: "EUR" } }] }],
  ["out of stock", { offers: [{ ...raw.offers[0], availability: "OutOfStock" }] }],
  ["broken link", { offers: [{ ...raw.offers[0], url: "javascript:alert(1)" }] }],
  ["wrong retailer", { offers: [{ ...raw.offers[0], url: "https://unrelated.example/product" }] }],
  ["wrong variant color", { structured_attributes: { color: ["Blue"] } }],
  ["unrelated category", { title: "Desk lamp", category: { title: "Lighting" } }],
])("rejects %s", async (_label, change) => { expect(await normalizeChannel3ShoppingProduct({ ...raw, ...change }, request)).toBeNull(); });
test("strict price, image failures and missing attributes are conservative", async () => {
  expect(await normalizeChannel3ShoppingProduct(raw, { ...request, maxPrice: 30 })).toBeNull();
  (normalizeChannel3Images as jest.Mock).mockResolvedValue([]);
  expect(await normalizeChannel3ShoppingProduct(raw, request)).toBeNull();
});
test("merges retailer offers into one canonical card and chooses lowest eligible price", async () => {
  const result = await normalizeChannel3ShoppingProduct({ ...raw, offers: [...raw.offers,
    { ...raw.offers[0], url: "https://other.example/shirt?color=white", domain: "other.example", price: { price: 29, currency: "USD" } }] }, request);
  expect(result).toMatchObject({ id: "channel3-fixture1", price: 29, merchantUrl: "https://other.example/shirt?color=white" });
});
test("uses category-specific fit and fabric evidence from the documented attribute map", async () => {
  const result = await normalizeChannel3ShoppingProduct({ ...raw, materials: [],
    structured_attributes: { "top-fit": ["Oversized"], fabric: ["Wool"], "dress-occasion": ["Casual"] } }, request);
  expect(result).toMatchObject({ fit: "Oversized", material: "Wool", occasionTags: ["Casual"] });
});
test("canonical categories outrank ambiguous titles and explicit presentation is respected", async () => {
  const dress = { ...raw, title: "Cotton Shirt Dress", category: { title: "Dresses" }, gender: "female" };
  expect(await normalizeChannel3ShoppingProduct(dress, request)).toBeNull();
  expect(await normalizeChannel3ShoppingProduct(dress, { ...request, category: undefined })).toMatchObject({ category: "one_piece" });
  expect(await normalizeChannel3ShoppingProduct(dress, { ...request, category: undefined, genderPresentation: "mens" })).toBeNull();
});
test("paid search caches only IDs; repeated search uses free current details", async () => {
  const first = await searchChannel3Products(request);
  (safeFetch as jest.Mock).mockResolvedValue(response(raw));
  const second = await searchChannel3Products(request);
  expect(first.cacheHit).toBe(false); expect(second.cacheHit).toBe(true);
  expect([...cache.values()][0]).toEqual({ ids: ["fixture1"], next: "opaque" });
  expect((reserveChannel3Request as jest.Mock).mock.calls.map((c) => c[0])).toEqual(["search", "detail"]);
  const sent = (safeFetch as jest.Mock).mock.calls[0];
  expect(sent[0]).toBe("https://api.trychannel3.com/v1/search");
  expect(JSON.parse(sent[1].body)).toMatchObject({ query: "cotton shirt", config: { currency: "USD", country: "US", mode: "default" } });
  expect(sent[1].headers["x-user-id"]).toBeUndefined();
  expect(sent[1].headers["x-conversation-id"]).toBeUndefined();
});
test("screen cache-only reads never spend a search credit", async () => {
  expect((await searchChannel3Products({ ...request, cacheOnly: true })).products).toEqual([]);
  expect(safeFetch).not.toHaveBeenCalled();
});
test("pagination is signed and bound to query and locale", () => {
  const token = sealChannel3PageToken("opaque", request);
  expect(openChannel3PageToken(token, request)).toBe("opaque");
  expect(() => openChannel3PageToken(token, { ...request, currency: "GBP" })).toThrow("invalid_page_token");
  expect(() => openChannel3PageToken(`${token}x`, request)).toThrow("invalid_page_token");
});
test("quota rejection never sends a provider request; upstream 402 is not retried", async () => {
  (reserveChannel3Request as jest.Mock).mockResolvedValue(false);
  await expect(searchChannel3Products(request)).rejects.toThrow("channel3_budget");
  expect(safeFetch).not.toHaveBeenCalled();
  (reserveChannel3Request as jest.Mock).mockResolvedValue(true);
  (safeFetch as jest.Mock).mockResolvedValue(response({}, 402));
  await expect(searchChannel3Products(request)).rejects.toThrow("channel3_http_402");
  await expect(searchChannel3Products(request)).rejects.toThrow("channel3_circuit");
  expect(safeFetch).toHaveBeenCalledTimes(1);
});
test("successful primary search does not fan out to SerpApi; miss permits recovery", async () => {
  const good = await runShoppingSearch(request, "private-uid");
  expect(good.provider).toBe("channel3"); expect(searchSerpApiProducts).not.toHaveBeenCalled();
  cache.clear(); (safeFetch as jest.Mock).mockResolvedValue(response({ products: [] }));
  await runShoppingSearch(request, "private-uid");
  expect(searchSerpApiProducts).toHaveBeenCalledTimes(1);
});
test("normalization drops extra private payloads and strips contact data", () => {
  const result = normalizeShoppingRequest({ ...request, itemType: "shirt person@example.com https://private.example/photo", privatePhoto: "private", wardrobe: [{ name: "secret" }] });
  expect(JSON.stringify(result)).not.toMatch(/person|@|private|secret/);
});
test("cached fallback results isolate changes in currency, budget, count, condition and page", () => {
  const { buildProductSearchCacheKey } = jest.requireActual("./products/productCache");
  const base = buildProductSearchCacheKey(request);
  for (const change of [{ currency: "GBP" }, { maxPrice: 20 }, { maxResults: 4 }, { condition: "used" }, { pageToken: "next" }, { country: "ca" }]) {
    expect(buildProductSearchCacheKey({ ...request, ...change })).not.toBe(base);
  }
});
test("affiliate URLs retain original destination, variants, and attribution without double wrapping", () => {
  process.env.SKIMLINKS_ID = "test-id";
  const c3 = raw.offers[0].url;
  expect(buildAffiliateUrl(c3)).toBe(c3);
  const direct = "https://shop.example/shirt?swatch=02";
  const wrapped = buildAffiliateUrl(direct);
  expect(new URL(wrapped).searchParams.get("url")).toBe(direct);
  expect(buildAffiliateUrl(wrapped)).toBe(wrapped);
});

test.each(["Gildan Unisex Kids Softstyle Midweight T Shirt", "Youth Short Sleeve Tri-blend Tee", "Softest Crew-neck T-shirt For Boys", "Childrens Unisex T-shirt"])("excludes youth titles when the age attribute is missing: %s", async (title) => {
  expect(await normalizeChannel3ShoppingProduct({ ...raw, age: undefined, title }, request)).toBeNull();
});

test("a full Home search bounds parallel image work and preserves offer order", async () => {
  const products = Array.from({ length: 12 }, (_, index) => ({ ...raw, id: "shirt" + index }));
  (safeFetch as jest.Mock).mockResolvedValue(response({ products }));
  let active = 0, peak = 0;
  const images = normalizeChannel3Images as jest.Mock;
  const previous = images.getMockImplementation();
  images.mockImplementation(async () => {
    peak = Math.max(++active, peak);
    await new Promise(resolve => setImmediate(resolve));
    --active;
    return [{ url: "https://cdn.trychannel3.com/fixture", kind: "cleaned" }];
  });
  try {
    const result = await searchChannel3Products(request);
    expect(result.products.map(p => p.providerProductId)).toEqual(products.map(p => p.id));
    expect(peak).toBeLessThanOrEqual(2);
    expect(safeFetch).toHaveBeenCalledTimes(1);
  } finally {
    images.mockImplementation(previous);
  }
});
