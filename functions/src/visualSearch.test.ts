import sharp from "sharp";
jest.mock("./shared/safeFetch", () => ({ safeFetch: jest.fn() }));
jest.mock("./shared/aiConsent", () => ({ assertAiConsent: jest.fn().mockResolvedValue({ revision: 1 }), setAiConsentUser: jest.fn(), consentedProviderFetch: jest.fn() }));
jest.mock("./shared/channel3Usage", () => ({ reserveChannel3Request: jest.fn().mockResolvedValue(true) }));
jest.mock("./shared/channel3Primary", () => ({ normalizeChannel3Images: jest.fn().mockResolvedValue([{ url: "https://cdn.trychannel3.com/fixture" }]) }));
jest.mock("./shared/channel3", () => ({ channel3Secrets: [] }));
jest.mock("./shared/channel3PreviewCache", () => ({ shareChannel3Result: jest.fn() }));
jest.mock("./shared/rateLimit", () => ({ assertFunctionRateLimit: jest.fn(), RATE_LIMITS: { productSearch: {} } }));
jest.mock("./shared/logger", () => ({ logger: { info: jest.fn(), warn: jest.fn() }, tracedHandler: (fn: unknown) => fn }));
import { safeFetch } from "./shared/safeFetch";
import { assertAiConsent } from "./shared/aiConsent";
import { reserveChannel3Request } from "./shared/channel3Usage";
import { shareChannel3Result } from "./shared/channel3PreviewCache";
import { resetChannel3ShoppingCircuit } from "./products/channel3Provider";
import { prepareVisualImage, runVisualSearch, visualCacheIdentity, visualProviderBody } from "./products/visualSearch";
import { parseVisualIntent, VISUAL_SHARING_VERSION } from "../../shared/visualSearch";
let image: string;
const cache = new Map<string, unknown>();
const raw = (id: string, title: string, color = "Black", category = "Jackets") => ({ id, title, category: { title: category }, brands: [{ name: "Fixture" }],
  images: [{ url: "https://cdn.trychannel3.com/fixture" }], structured_attributes: { color: [color] },
  offers: [{ url: "https://shop.example/item", domain: "shop.example", price: { price: 40, currency: "USD" }, availability: "InStock", condition: "new" }] });
const response = (products: unknown[]) => ({ ok: true, text: JSON.stringify({ products }) });
const input = () => ({ base64Image: image, sharingVersion: VISUAL_SHARING_VERSION, instruction: "", country: "US", currency: "USD", excludeBrands: [] });
beforeAll(async () => { image = (await sharp({ create: { width: 160, height: 240, channels: 3, background: "#222222" } }).jpeg().withMetadata({ exif: { IFD0: { Artist: "Private metadata" } } }).toBuffer()).toString("base64"); });
beforeEach(() => {
  jest.clearAllMocks(); cache.clear(); resetChannel3ShoppingCircuit(); process.env.CHANNEL3_VISUAL_SEARCH_ENABLED = "true"; process.env.CHANNEL3_API_KEY = "fixture"; process.env.CHANNEL3_ENABLED = "true";
  (assertAiConsent as jest.Mock).mockResolvedValue({ revision: 1 }); (reserveChannel3Request as jest.Mock).mockResolvedValue(true);
  (safeFetch as jest.Mock).mockResolvedValue(response([raw("jacket", "Black leather jacket")]));
  (shareChannel3Result as jest.Mock).mockImplementation(async (key, resolve) => { if (cache.has(key)) return { value: cache.get(key), cacheHit: true }; const value = await resolve(); cache.set(key, value); return { value, cacheHit: false }; });
});
test.each([
 ["jacket","Black leather jacket","Black","Jackets","outerwear"], ["overshirt","Brown oversized overshirt","Brown","Jackets","outerwear"],
 ["shoes","White sneakers","White","Footwear","footwear"], ["pants","Wide leg trousers","Blue","Trousers","bottoms"],
 ["shirt","Patterned shirt","Red","Shirts","tops"], ["blazer","Formal blazer","Navy","Jackets","outerwear"],
 ["bag","Leather handbag","Brown","Bags","accessories"], ["glasses","Sunglasses","Black","Sunglasses","accessories"],
])("normalizes the %s image fixture without inventing exact identity", async (id,title,color,category,normalized) => {
  (safeFetch as jest.Mock).mockResolvedValue(response([raw(id,title,color,category)]));
  const result = await runVisualSearch(input(), "owner"); expect(result.products[0]).toMatchObject({ category: normalized, colours: [color], imageRetentionAllowed: false });
  expect(result.products[0]).not.toHaveProperty("similarity"); expect(result.products[0].sizesAvailable).toEqual([]);
});
test("outfit workflow accepts an intentionally selected crop, strips metadata and bounds resolution", async () => {
  const prepared = await prepareVisualImage(image); const meta = await sharp(prepared).metadata();
  expect(meta.exif).toBeUndefined(); expect(meta.width).toBe(160); expect(meta.height).toBe(240);
});
test.each(["not-an-image", "data:image/jpeg;base64,aaaa", "AAAA", "A".repeat(2796205)])("invalid image is rejected without a provider request", async value => {
  await expect(runVisualSearch({ ...input(), base64Image: value }, "owner")).rejects.toMatchObject({ code: "invalid-argument" }); expect(safeFetch).not.toHaveBeenCalled();
});
test("non-clothing results are not presented as garments", async () => { (safeFetch as jest.Mock).mockResolvedValue(response([raw("lamp","Desk lamp","White","Lighting")])); expect((await runVisualSearch(input(),"owner")).products).toEqual([]); });
test("empty response is a useful empty state", async () => { (safeFetch as jest.Mock).mockResolvedValue(response([])); expect((await runVisualSearch(input(),"owner")).status).toBe("empty"); });
test("timeout does not automatically retry a possibly billable request", async () => { (safeFetch as jest.Mock).mockRejectedValue(new Error("timeout")); await expect(runVisualSearch(input(),"owner")).rejects.toMatchObject({ code: "unavailable" }); expect(safeFetch).toHaveBeenCalledTimes(1); });
test("quota is reserved before sending any bytes", async () => { (reserveChannel3Request as jest.Mock).mockResolvedValue(false); await expect(runVisualSearch(input(),"owner")).rejects.toMatchObject({ code: "resource-exhausted" }); expect(safeFetch).not.toHaveBeenCalled(); });
test("missing key fails without fallback", async () => { delete process.env.CHANNEL3_API_KEY; await expect(runVisualSearch(input(),"owner")).rejects.toMatchObject({ code: "unavailable" }); expect(safeFetch).not.toHaveBeenCalled(); });
test("independent feature flag fails closed", async () => { process.env.CHANNEL3_VISUAL_SEARCH_ENABLED="false"; await expect(runVisualSearch(input(),"owner")).rejects.toMatchObject({ code: "unavailable" }); expect(safeFetch).not.toHaveBeenCalled(); });
test("per-image consent denied means zero external requests", async () => { await expect(runVisualSearch({ ...input(), sharingVersion: "" },"owner")).rejects.toMatchObject({ code: "failed-precondition" }); expect(safeFetch).not.toHaveBeenCalled(); });
test("global consent withdrawal blocks requests", async () => { (assertAiConsent as jest.Mock).mockRejectedValue(new Error("withdrawn")); await expect(runVisualSearch(input(),"owner")).rejects.toThrow("withdrawn"); expect(safeFetch).not.toHaveBeenCalled(); });
test("cross-user and consent revisions never share visual identity", () => { const intent=parseVisualIntent({}); const bytes=Buffer.from(image,"base64"); expect(visualCacheIdentity("a",1,bytes,intent)).not.toBe(visualCacheIdentity("b",1,bytes,intent)); expect(visualCacheIdentity("a",1,bytes,intent)).not.toBe(visualCacheIdentity("a",2,bytes,intent)); });
test("cache stores only product IDs in the account-scoped cache; repeats hydrate free details", async () => {
  await runVisualSearch(input(),"owner"); (safeFetch as jest.Mock).mockResolvedValue({ ok: true, text: JSON.stringify(raw("jacket","Black leather jacket")) });
  expect((await runVisualSearch(input(),"owner")).cacheHit).toBe(true); expect([...cache.values()]).toEqual([{ ids: ["jacket"] }]);
  expect((shareChannel3Result as jest.Mock).mock.calls[0][4]).toBe(true); expect((reserveChannel3Request as jest.Mock).mock.calls.map(c => c[0])).toEqual(["visual","detail"]);
});
test("price refinement uses documented price filter and rejects overpriced offers", async () => {
  expect((await runVisualSearch({ ...input(), instruction:"under $30" },"owner")).products).toEqual([]);
  const [url,options]=(safeFetch as jest.Mock).mock.calls[0]; expect(url).toContain("/v1/search"); expect(JSON.parse(options.body).filters.price).toEqual({ max_price:30 });
});
test("color refinement is checked against actual variant color", async () => { expect((await runVisualSearch({ ...input(), instruction:"make it white" },"owner")).products).toEqual([]); });
test("brand exclusion is explicit and exact", async () => { expect((await runVisualSearch({ ...input(), excludeBrands:["Fixture"] },"owner")).products).toEqual([]); });
test("image+text and pure-image use their documented endpoints and no private links/IDs", () => {
  for (const instruction of ["", "wider legs", "more formal", "no logos", "different material", "from Zara"]) {
    const request=visualProviderBody(Buffer.from("fixture"),parseVisualIntent({instruction}));
    expect(request.path).toBe(instruction ? "/v1/search" : "/v1/image-search"); expect(request.body).not.toHaveProperty("image_url"); expect(request.body).not.toHaveProperty("userId");
    expect(request.body.base64_image).not.toContain("data:"); expect(request.body).not.toHaveProperty("segment");
  }
});
