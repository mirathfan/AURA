import { buildUrlCandidatePreview } from "./shared/auraUrlCandidatePreview";
import { productUrlMetadataFromProductExtraction } from "./shared/productUrlMetadata";
import { normalizeChannel3Product } from "./shared/channel3Primary";
import sharp from "sharp";
import { extractProductFromUrl as extract } from "./shared/productLinkExtractor";
import { extractProductFromUrl } from "./previewProductLink";
import { safeFetch } from "./shared/safeFetch";
import { reserveChannel3Request } from "./shared/channel3Usage";

jest.mock("./shared/channel3Usage", () => ({ reserveChannel3Request: jest.fn(async () => true) }));
beforeEach(() => jest.mocked(reserveChannel3Request).mockResolvedValue(true));

jest.mock("./shared/rateLimit", () => ({
  ...jest.requireActual("./shared/rateLimit"), assertFunctionRateLimit: jest.fn(),
}));
jest.mock("./shared/aiConsent", () => ({
  ...jest.requireActual("./shared/aiConsent"), assertAiConsent: jest.fn(),
}));
jest.mock("./shared/env", () => ({ requireOpenAiApiKey: () => "synthetic-test-key" }));
jest.mock("./shared/safeFetch", () => ({
  ...jest.requireActual("./shared/safeFetch"),
  safeFetch: jest.fn(),
  validateSafeUrlForFetch: async (input: URL | string) => new URL(input),
}));
jest.mock("./shared/auraCandidatePreview", () => {
  const actual = jest.requireActual("./shared/auraCandidatePreview");
  return {
    ...actual,
    rankProductLinkImages: async ({ imageUrls }: { imageUrls: string[] }) =>
      Array.from(new Set(imageUrls)).map((url) => ({ url, reasons: [] })),
    extractImageCandidates: async ({ imageGroups }: { imageGroups: string[][] }) =>
      actual.fallbackImageCandidates(imageGroups),
  };
});

const base = "https://www.zara.com/us/en/regular-fit-overshirt-p00155751.html?v1=";
const selected = base + "548926880";
const photo = "https://cdn.trychannel3.com/verified?mid=seller";
const calls: string[] = [];
let webp: Buffer;
beforeAll(async () => {
  process.env.CHANNEL3_LEGACY_UCP_FALLBACK = "true";
  process.env.CHANNEL3_IMAGE_RIGHTS_CONFIRMED = "true";
  webp = await sharp({ create: { width: 240, height: 320, channels: 3, background: "brown" } }).webp().toBuffer();
});

function arrange(options: {
  partial?: boolean; exactById?: boolean; challenge?: boolean; direct?: boolean; variant?: string; featured?: boolean;
  product?: string; listing?: string; sku?: string; mpn?: string; image?: string;
  sizeAlias?: "confirmed" | "featured"; badBytes?: boolean; status?: number; malformed?: boolean; domain?: string; currency?: string;
} = {}) {
  calls.length = 0;
  const id = options.variant ?? "548926880";
  const listing = { id: "product:seller:123", seller: { id: "seller", domain: "zara.com" },
    ...(options.partial ? { media: [{type: "image", url: photo}] } : {}),
    price: { amount: 11900, currency: "USD" }, availability: { available: true } };
  const product = { id: "product", title: "Regular Fit Leather Effect Jacket",
    description: { plain: id === "548926880" ? "Chocolate-colored jacket" : "Blue jacket" } };
  jest.mocked(safeFetch).mockImplementation(async (input, { expectedKind, body }) => {
    const finalUrl = new URL(input);
    function reply(text: string, status: number, contentType: string, bytes = Buffer.from(text)) {
      return { finalUrl, ok: status === 200, status, headers: new Headers({ "content-type": contentType }),
        contentType, text, bytes };
    }
    if (expectedKind === "image") {
      calls.push("image");
      return reply("", 200, "image/webp", options.badBytes ? Buffer.from("bad") : webp);
    }
    if (expectedKind === "json") {
      calls.push("details");
      return options.direct ? reply(JSON.stringify([{ name: "Direct jacket", detail: { colors: [{
        productId: id, name: "Brown", xmedia: [{ type: "image", url: "https://static.zara.net/photo.jpg" }],
      }] } }]), 200, "application/json") : reply("", 403, "text/html");
    }
    if (expectedKind === "html") {
      calls.push("page");
      return reply("<title>Access Denied</title>", options.challenge ? 200 : 403, "text/html");
    }
    const rpc = JSON.parse(body ?? "");
    calls.push(rpc.params.name);
    const lookup = rpc.params.name === "lookup_catalog";
    const ids = rpc.params.arguments.catalog.ids as string[] | undefined;
    const listingId = listing.id + (options.sizeAlias ? "?Size=XS" : "");
    const products = ids ? [{ ...product, variants: [{ ...listing, id: listingId,
      ...(options.exactById ? { sku: id + "-717-2", metadata: { mpn: "0155/751/717" }, media: [{ type: "image", url: photo }] } : {}),
      inputs: ids.map((value) => ({ id: value, match: options.partial || options.exactById || options.sizeAlias === "confirmed" ? "exact" : "featured" })),
    }] }] : lookup ? [{ ...product, variants: [{ ...listing, id: listingId,
      inputs: [{ id: base + id, match: options.featured ? "featured" : "exact" }],
    }] }] : [{ ...product, id: "lookalike", variants: [] }, {
      ...product, id: options.product ?? product.id, variants: [{
        ...listing, id: options.listing ?? listing.id, seller: { ...listing.seller, domain: options.domain ?? "zara.com" },
        price: { ...listing.price, currency: options.currency ?? "USD" },
        sku: options.sku ?? id + "-717-2", metadata: { mpn: options.mpn ?? "0155/751/717" },
        media: [{ type: "image", url: photo + "&chart", alt_text: "size chart" },
          { type: "image", url: options.image ?? photo, alt_text: "Front view of jacket on model" }],
      }],
    }];
    const text = JSON.stringify({ id: rpc.id, result: { structuredContent: { products } } });
    return lookup ? reply(options.malformed ? "{" : text, options.status ?? 200, "application/json")
      : reply("event: message\ndata: " + text + "\n\n", 200, "text/event-stream");
  });
}

test("direct Zara never calls the catalog", async () => {
  arrange({ direct: true });
  expect((await extract(selected)).metadata.title).toBe("Direct jacket");
  expect(calls).toEqual(["details"]);
});

test("catalog verification stops before external calls when the shared budget is exhausted", async () => {
  arrange();
  jest.mocked(reserveChannel3Request).mockResolvedValue(false);
  await expect(extract(selected)).rejects.toThrow();
  expect(reserveChannel3Request).toHaveBeenCalledWith("catalog");
  expect(calls).not.toContain("lookup_catalog");
});

test.each([true, false])("blocked Zara recovers verified extensionless WebP (challenge=%s)", async (challenge) => {
  arrange({ challenge });
  const url = selected + "&utm_source=share";
  await expect(extract(url)).resolves.toMatchObject({
    metadata: { sourceUrl: url, canonicalUrl: selected, brand: "Zara", color: "Chocolate",
      priceAmount: 119, priceCurrency: "USD", sku: "548926880-717-2", styleId: "00155751" },
    imageUrls: [photo],
  });
  expect(calls).toEqual(["details", "page", "lookup_catalog", "search_catalog", "image"]);
  const args = jest.mocked(safeFetch).mock.calls.filter(([, o]) => o.expectedKind === "jsonrpc")
    .slice(-2).map(([, o]) => JSON.parse(o.body ?? "").params.arguments.catalog);
  expect(args[0].urls).toEqual([selected]);
  expect(args[1].query).toBe("chocolate regular fit leather effect jacket");
});

test.each([
  { sku: "548926881-717-2" }, { mpn: "5854/854/717" }, { mpn: "0155/751/400" },
  { product: "similar-title" }, { listing: "product:seller:456" }, { domain: "elsewhere.example" },
  { currency: "EUR" }, { featured: true }, { badBytes: true }, { image: "https://example.com/foo?mid=seller" },
  { image: "https://cdn.trychannel3.com/bar?mid=other" }, { status: 429 }, { status: 404 },
  { sizeAlias: "featured" as const }, { status: 503 }, { malformed: true },
])("rejects unverifiable result and retains recovery %j", async (options) => {
  arrange(options);
  await expect(extract(selected)).rejects.toMatchObject({ code: "blocked_store" });
});

test.each([base + "000000000", selected.replace("/us/", "/gb/")])("out of scope %s", async (url) => {
  arrange();
  await expect(extract(url)).rejects.toMatchObject({ code: "blocked_store" });
  expect(calls).not.toContain("lookup_catalog");
});

test("share tracking coalesces in-flight and cached requests but keeps source and variant separate", async () => {
  const preview = (url: string) => extractProductFromUrl.run({ auth: { uid: "synthetic" }, data: { url } } as never);
  arrange();
  const urls = ["first", "second", "third"].map((value) => selected + "&utm_source=" + value);
  const results = await Promise.all(urls.slice(0, 2).map(preview));
  results.push(await preview(urls[2]));
  results.forEach((r, index) => expect(r).toMatchObject({ preview: {
    metadata: { sourceUrl: urls[index], canonicalUrl: selected, color: "Chocolate" },
  } }));
  expect(calls.filter((name) => name === "lookup_catalog")).toHaveLength(1);
  arrange({ variant: "548926881", image: photo + "&blue" });
  await expect(preview(base + "548926881")).resolves.toMatchObject({
    preview: { metadata: { color: "Blue" }, candidate: { primaryImageUrl: photo + "&blue" } },
  });
  expect(calls).toContain("lookup_catalog");
});

test("an exact crosswalk is required for a size-qualified listing", async () => {
  arrange({ sizeAlias: "confirmed" });
  await expect(extract(selected)).resolves.toMatchObject({ metadata: { sku: "548926880-717-2" } });
  expect(calls).toEqual(["details", "page", "lookup_catalog", "search_catalog", "lookup_catalog", "image"]);
});

test.each([
  ["https://www2.hm.com/en_us/productpage.0970819001.html", "H&M", "https://image.hm.com/product.jpg"],
  ["https://us.puma.com/us/en/pd/tee/689340?swatch=02", "Puma", "https://images.puma.com/global/689340/02/mod01.png"],
])("a successful direct import skips UCP for %s", async (url, brand, image) => {
  const product = { "@context": "https://schema.org", "@type": "Product", name: "White Cotton Tee", brand: { name: brand }, image };
  const html = "<script type=\"application/ld+json\">" + JSON.stringify(product) + "</script>";
  jest.mocked(safeFetch).mockClear().mockResolvedValue({
    finalUrl: new URL(url), ok: true, status: 200, contentType: "text/html",
    headers: new Headers(), bytes: Buffer.from(html), text: html,
  });
  await expect(extract(url)).resolves.toMatchObject({ metadata: { title: expect.stringMatching(/tee/i) } });
  expect(jest.mocked(safeFetch).mock.calls.some(([, opts]) => opts.expectedKind === "jsonrpc")).toBe(false);
});

afterAll(() => { delete process.env.CHANNEL3_LEGACY_UCP_FALLBACK; delete process.env.CHANNEL3_IMAGE_RIGHTS_CONFIRMED; });

test("REST null variants bind to exact UCP product and merchant evidence, never title alone", async () => {
  arrange();
  const rest = { id: "product", title: "Regular Fit Leather Effect Jacket", variants: null,
    offers: [], images: [], structured_attributes: { color: ["Chocolate"] } };
  const result = await normalizeChannel3Product(rest, new URL(selected));
  expect(result?.metadata).toMatchObject({ sku: "548926880-717-2", manufacturerReference: "0155/751/717", providerVerified: true });
  expect(await normalizeChannel3Product({ ...rest, id: "unrelated" }, new URL(selected))).toBeNull();
  expect(await normalizeChannel3Product(rest, new URL(base + "000000000"))).toBeNull();
});

test("blocked Zara can recover an omitted search result by exact listing and variant", async () => {
  arrange({ listing: "product:seller:456", exactById: true, variant: "605269342" });
  await expect(extract(base + "605269342&utm_medium=mobile_sharing_iOS")).resolves.toMatchObject({
    metadata: { sku: "605269342-717-2", brand: "Zara" }, imageUrls: [photo],
  });
});

test("an exact URL with media but no SKU is reviewable without adopting a sibling variant", async () => {
  const variant = "605269342";
  arrange({variant, partial: true, listing: "product:seller:456", sku: "548926880-717-2"});
  const rest = {id: "product", title: "Jacket", offers: [], images: []};
  const result = await normalizeChannel3Product(rest, new URL(base + variant));
  expect(result).toMatchObject({ status: "needs_review", metadata: {
    providerVerified: false, brand: "Zara", priceAmount: 119, canonicalUrl: base + variant,
  }, imageUrls: [photo] });
  expect(result?.metadata.sku).toBeFalsy();
  expect(result?.metadata.manufacturerReference).toBeFalsy();
  if (!result) throw new Error("Missing exact listing");
  const { candidate } = await buildUrlCandidatePreview({
    metadata: productUrlMetadataFromProductExtraction(result),
    client: () => { throw new Error("Unexpected paid call"); },
  });
  expect(candidate).toMatchObject({ status: "needs_review", retailPrice: 119, primaryImageUrl: photo,
    productIdentity: { imageRetentionAllowed: false, sku: null } });
  expect(candidate.purchasePrice).toBeFalsy();
  arrange({variant, partial: true, sku: "548926880-717-2"});
  expect(await normalizeChannel3Product(rest, new URL(base + variant))).toBeNull();
  arrange({variant, partial: true, featured: true});
  expect(await normalizeChannel3Product(rest, new URL(base + variant))).toBeNull();
});
