import sharp from "sharp";
import { safeFetch } from "./shared/safeFetch";
import { clearChannel3Cache, lookupChannel3, normalizeChannel3Product } from "./shared/channel3Primary";
import { buildUrlCandidatePreview } from "./shared/auraUrlCandidatePreview";
import { extractImageCandidates, rankProductLinkImages } from "./shared/auraCandidatePreview";

jest.mock("./shared/safeFetch", () => ({ ...jest.requireActual("./shared/safeFetch"), safeFetch: jest.fn() }));
jest.mock("./shared/channel3PreviewCache", () => ({ shareChannel3Preview: (_key: string, resolve: () => unknown) => resolve() }));
jest.mock("./shared/auraCandidatePreview", () => ({
  ...jest.requireActual("./shared/auraCandidatePreview"),
  extractImageCandidates: jest.fn(() => { throw new Error("Unexpected paid vision call"); }),
  rankProductLinkImages: jest.fn(() => { throw new Error("Unexpected paid ranking call"); }),
}));
const url = new URL("https://shop.example/us/product/tee?color=White");
let bytes: Buffer;
const reserve = jest.fn(async () => true);
function product(source = url.href) {
  return { id: "fixture-product", title: "Cotton T-shirt", brands: [{ id: "brand", name: "Example" }],
    description: "White cotton tee", category: { title: "T-shirts" }, materials: ["Cotton"],
    structured_attributes: { color: ["White"], fit: ["Regular"] },
    variants: { options: [], selected: [{ name: "Color", label: "White" }] },
    offers: [{ url: source, domain: "shop.example", price: { price: 29, currency: "USD", compare_at_price: 39 }, availability: "in_stock" }],
    images: [{ url: "https://cdn.trychannel3.com/extensionless", shot_type: "flat_lay" }] };
}
function arrange(status = 200, payload: unknown = { product: product() }) {
  jest.mocked(safeFetch).mockImplementation(async (input, options) => {
    const image = options.expectedKind === "image";
    return { finalUrl: new URL(input), ok: image || status === 200, status: image ? 200 : status,
      headers: new Headers(), contentType: image ? "image/webp" : "application/json",
      bytes: image ? bytes : Buffer.from(""), text: typeof payload === "string" ? payload : JSON.stringify(payload) };
  });
}
beforeAll(async () => { bytes = await sharp({ create: { width: 320, height: 400, channels: 3, background: "white" } }).webp().toBuffer(); });
beforeEach(() => {
  jest.clearAllMocks(); clearChannel3Cache(); reserve.mockResolvedValue(true);
  process.env.CHANNEL3_ENABLED = "true";
  process.env.CHANNEL3_IMAGE_RIGHTS_CONFIRMED = "true";
  process.env.CHANNEL3_API_KEY = "fixture-not-a-credential";
  delete process.env.PRODUCT_LINK_PRIMARY_PROVIDER;
  arrange();
});
afterAll(() => { for (const k of ["CHANNEL3_ENABLED", "CHANNEL3_API_KEY", "CHANNEL3_IMAGE_RIGHTS_CONFIRMED", "PRODUCT_LINK_PRIMARY_PROVIDER"]) delete process.env[k]; });
test("documented lookup envelope, exact selected offer, extensionless decoded image and prices", async () => {
  const result = await lookupChannel3(url, reserve);
  expect(result?.metadata).toMatchObject({ title: "Cotton T-shirt", color: "White", priceAmount: 29, originalPrice: 39, providerVerified: true });
  expect(result?.imageUrls).toEqual(["https://cdn.trychannel3.com/extensionless"]);
  const call = jest.mocked(safeFetch).mock.calls[0];
  expect(call[0]).toBe("https://api.trychannel3.com/v1/lookup");
  expect(JSON.parse(String(call[1].body))).toEqual({ url: url.href, realtime_fetch: false });
});
test.each([401, 403, 402, 404, 429, 500, 504])("HTTP %s recovers without automatic paid retry", async (status) => {
  arrange(status); expect(await lookupChannel3(url, reserve)).toBeNull();
  expect(safeFetch).toHaveBeenCalledTimes(1);
});
test.each(["{", {}, { product: {} }, { product: { ...product(), images: null } }])("rejects malformed response %j", async (payload) => {
  arrange(200, payload); expect(await lookupChannel3(url, reserve)).toBeNull();
});
test.each(["missing-key", "disabled", "retailer-primary", "quota"])("no external request for %s", async (mode) => {
  if (mode === "missing-key") delete process.env.CHANNEL3_API_KEY;
  if (mode === "disabled") process.env.CHANNEL3_ENABLED = "false";
  if (mode === "retailer-primary") process.env.PRODUCT_LINK_PRIMARY_PROVIDER = "retailer";
  if (mode === "quota") reserve.mockResolvedValue(false);
  expect(await lookupChannel3(url, reserve)).toBeNull(); expect(safeFetch).not.toHaveBeenCalled();
});
test("preview and cache work while permanent provider-image retention is disabled", async () => {
  process.env.CHANNEL3_IMAGE_RIGHTS_CONFIRMED = "false";
  const extraction = await lookupChannel3(url, reserve);
  expect(extraction?.metadata.providerVerified).toBe(true);
  expect(await lookupChannel3(url, reserve)).toEqual(extraction);
  expect(reserve).toHaveBeenCalledTimes(1);
  if (!extraction) throw new Error("Expected preview");
  const preview = await buildUrlCandidatePreview({ client: () => { throw new Error("Unexpected OpenAI"); }, metadata: {
    ...extraction.metadata, title: extraction.metadata.title ?? null, description: null,
    category: "Tops", imageUrl: extraction.imageUrls[0], imageUrls: extraction.imageUrls,
  } });
  expect(preview.candidate.productIdentity?.imageRetentionAllowed).toBe(false);
});
test("timeout falls back and negative cache avoids immediate repeat", async () => {
  jest.mocked(safeFetch).mockRejectedValue(new Error("timeout"));
  expect(await lookupChannel3(url, reserve)).toBeNull(); expect(await lookupChannel3(url, reserve)).toBeNull();
  expect(safeFetch).toHaveBeenCalledTimes(1);
});
test("cache tracking equivalence and concurrent coalescing return independent copies", async () => {
  const values = await Promise.all([lookupChannel3(url, reserve), lookupChannel3(new URL(url.href + "&utm_source=test"), reserve)]);
  expect(reserve).toHaveBeenCalledTimes(1);
  if (!values[0] || !values[1]) throw new Error("Expected products");
  values[0].metadata.title = "edited";
  expect(values[1].metadata.title).toBe("Cotton T-shirt");
  expect((await lookupChannel3(url, reserve))?.metadata.title).toBe("Cotton T-shirt");
});
test("variants and regional storefronts never share cached data", async () => {
  await lookupChannel3(url, reserve);
  expect(await lookupChannel3(new URL(url.href.replace("White", "Blue")), reserve)).toBeNull();
  expect(await lookupChannel3(new URL(url.href.replace("/us/", "/gb/")), reserve)).toBeNull();
  expect(reserve).toHaveBeenCalledTimes(3);
});
test.each(["missing-variants", "conflict", "wrong-merchant", "wrong-listing", "no-images", "opaque-variant"])("rejects %s", async (mode) => {
  const p: any = product();
  let requested = url;
  if (mode === "missing-variants") p.variants = null;
  if (mode === "conflict") p.variants.selected[0].label = "Blue";
  if (mode === "wrong-merchant") p.offers[0].domain = "other.example";
  if (mode === "wrong-listing") p.offers[0].url = url.href.replace("tee", "coat");
  if (mode === "no-images") p.images = [];
  if (mode === "opaque-variant") { requested = new URL(url.href.replace("color=White", "swatch=02")); p.offers[0].url = requested.href; }
  expect(await normalizeChannel3Product(p, requested)).toBeNull();
});
test("complete verified preview performs zero ranking/vision calls and leaves purchase price unset", async () => {
  const extraction = await lookupChannel3(url, reserve);
  if (!extraction) throw new Error("Expected verified extraction");
  const result = await buildUrlCandidatePreview({ client: () => { throw new Error("OpenAI credentials must not be needed"); }, metadata: {
    ...extraction.metadata, title: extraction.metadata.title ?? null, description: extraction.metadata.description ?? null,
    category: "Tops", imageUrl: extraction.imageUrls[0], imageUrls: extraction.imageUrls,
  } });
  expect(result.candidate).toMatchObject({ brand: "Example", color: "White", category: "Tops", purchasePrice: null, retailPrice: 29 });
  expect(result.candidate.secondaryImageUrls).toEqual(result.candidate.imageUrls.slice(1));
  expect(extractImageCandidates).not.toHaveBeenCalled(); expect(rankProductLinkImages).not.toHaveBeenCalled();
});

test("metadata expiry permits one new request, kill switch overrides a cached result", async () => {
  const now = Date.now();
  const clock = jest.spyOn(Date, "now").mockReturnValue(now);
  try {
    await lookupChannel3(url, reserve);
    clock.mockReturnValue(now + 300001);
    await lookupChannel3(url, reserve);
    expect(reserve).toHaveBeenCalledTimes(2);
    process.env.CHANNEL3_ENABLED = "false";
    expect(await lookupChannel3(url, reserve)).toBeNull();
    expect(reserve).toHaveBeenCalledTimes(2);
  } finally { clock.mockRestore(); }
});
test("opaque cleaned image is not accepted as transparent sticker", async () => {
  const p = { ...product(), images: [], sticker_url: "https://cdn.trychannel3.com/opaque-sticker" };
  expect(await normalizeChannel3Product(p, url)).toBeNull();
});

test("image provenance preserves cleaned model shots and prioritizes a flat lay", async () => {
  const p = { ...product(), images: [
    { url: "https://cdn.trychannel3.com/model", cleaned_url: "https://cdn.trychannel3.com/model-clean", shot_type: "on_model", is_main_image: true },
    { url: "https://cdn.trychannel3.com/flat", cleaned_url: "https://cdn.trychannel3.com/flat-clean", shot_type: "flat_lay" },
  ] };
  const result = await normalizeChannel3Product(p, url);
  expect(result?.imageUrls[0]).toBe("https://cdn.trychannel3.com/flat-clean");
  expect(result?.metadata.providerImages).toContainEqual({ url: "https://cdn.trychannel3.com/model-clean",
    originalUrl: "https://cdn.trychannel3.com/model", kind: "cleaned", shotType: "on_model" });
  expect(result?.metadata.providerImages?.some((i) => i.kind === "transparent")).toBe(false);
});

test("selected size, stock and confidence survive provider projection to review", async () => {
  const requested = new URL(url.href + "&size=M");
  const p = product(requested.href);
  p.variants = { selected: [{ name: "Color", label: "White" }, { name: "Size", label: "M" }], options: [
    { name: "Size", values: [{ label: "S", exists: true, available: "out_of_stock" }, { label: "M", exists: true, available: "in_stock" }] },
  ] } as typeof p.variants;
  arrange(200, { product: p });
  const result = await lookupChannel3(requested, reserve);
  if (!result) throw new Error("Expected verified product");
  const preview = await buildUrlCandidatePreview({ client: () => { throw new Error("Unexpected OpenAI"); }, metadata: {
    ...result.metadata, title: result.metadata.title ?? null, description: null, imageUrl: result.imageUrls[0], imageUrls: result.imageUrls,
  } });
  expect(preview.candidate).toMatchObject({ selectedSize: "M", sizeOptions: ["S", "M"], availableSizes: ["M"], availability: "in_stock",
    productIdentity: { selectedOptions: [{ name: "color", label: "White" }, { name: "size", label: "M" }], fieldConfidence: { color: "high" } },
  });
});

test("ambiguous duplicate selected colors never qualify as exact variant evidence", async () => {
  const p = product();
  p.variants.selected.push({ name: "Color", label: "Blue" });
  expect(await normalizeChannel3Product(p, url)).toBeNull();
});

test("independent previews resolved in the same millisecond cannot share a save identity", async () => {
  const now = jest.spyOn(Date, "now").mockReturnValue(1796396000000);
  try {
    const metadata = { providerVerified: true, adapterName: "channel3", sourceUrl: url.href,
      title: "T-shirt", description: null, imageUrl: "https://cdn.trychannel3.com/fixture" };
    const previews = await Promise.all([1, 2].map(() => buildUrlCandidatePreview({
      client: () => { throw new Error("Unexpected OpenAI"); }, metadata,
    })));
    expect(previews[0].candidate.candidateId).not.toBe(previews[1].candidate.candidateId);
  } finally { now.mockRestore(); }
});

test("surface the rate limit on repeated and other links without retrying the provider", async () => {
  arrange(429);
  const limited = jest.fn();
  for (const link of [url, url, new URL("https://shop.example/another")]) {
    expect(await lookupChannel3(link, reserve, undefined, limited)).toBeNull();
  }
  expect(limited).toHaveBeenCalledTimes(3);
  expect(safeFetch).toHaveBeenCalledTimes(1);
});
