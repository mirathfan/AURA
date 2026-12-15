import { Channel3Limit } from "./channel3Limit";
import { logger } from "firebase-functions";
import sharp from "sharp";
import { isPersonalStaging } from "./personalStaging";
import { safeFetch } from "./safeFetch";
import { reserveChannel3Request } from "./channel3Usage";
import type { ProductExtraction } from "./productLinkExtractor";

export const channel3Secrets = (process.env.CHANNEL3_USE_API_KEY === "true" || process.env.CHANNEL3_ENABLED === "true") ? ["CHANNEL3_API_KEY"] : [];

type Listing = {
  id: string;
  seller: { id: string; domain: string };
  inputs?: Array<{ id: string; match: string }>;
  price: { amount: number; currency: string };
  availability?: { available?: boolean; status?: string };
  sku?: string;
  metadata?: { mpn?: string };
  media?: Array<{ type: string; url: string; alt_text?: string }>;
};
type Product = {
  id: string;
  title: string;
  description?: { plain?: string };
  metadata?: { attributes?: { fabric?: string[]; color?: string[] } };
  variants: Listing[];
};

async function catalog(name: "lookup_catalog" | "search_catalog", catalog: object): Promise<Product[]> {
  const started = Date.now();
  const id = name === "lookup_catalog" ? 1 : 2;
  let status = 0;
  try {
    if (!await reserveChannel3Request("catalog")) throw new Channel3Limit();
    const key = !isPersonalStaging() && channel3Secrets.length ? process.env.CHANNEL3_API_KEY : undefined;
    const response = await safeFetch("https://ucp.trychannel3.com/mcp", {
      expectedKind: "jsonrpc", method: "POST", timeoutMs: 6500, maxRedirects: 0,
      headers: {
        "Content-Type": "application/json", Accept: "application/json, text/event-stream",
        ...(key ? { "x-api-key": key } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: { meta: null, catalog } } }),
    });
    status = response.status;
    if ([402, 429].includes(status)) throw new Channel3Limit();
    if (!response.ok) return [];
    const frames = response.contentType.startsWith("text/event-stream")
      ? response.text.split(/\r?\n\r?\n/).map((event) => event.split(/\r?\n/)
        .filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("\n"))
      : [response.text];
    for (const frame of frames) {
      if (!frame) continue;
      const rpc = JSON.parse(frame);
      if (rpc.id !== id || rpc.error || rpc.result?.isError) continue;
      const products = rpc.result?.structuredContent?.products;
      if (Array.isArray(products)) return products.slice(0, 30);
    }
    return [];
  } finally {
    logger.info("catalog_request", { provider: "channel3", name, status, durationMs: Date.now() - started });
  }
}

function verifiedImages(listing: Listing) {
  const candidates = new Map<string, number>();
  for (const media of listing.media?.slice(0, 20) ?? []) {
    if (media.type !== "image" || !URL.canParse(media.url)) continue;
    const url = new URL(media.url);
    if (url.origin !== "https://cdn.trychannel3.com" || url.username || url.password ||
        url.searchParams.get("mid") !== listing.seller.id) continue;
    const alt = media.alt_text ?? "";
    if (/banner|size (chart|guide)|logo only|close[- ]?up|swatch|detail view|recommendation/i.test(alt)) continue;
    const model = /\b(man|woman|model|wearing|person|girl|boy|modeling)\b/i.test(alt);
    const front = /\bfront\b/i.test(alt);
    const isolated = !model && /laid flat|flat lay|isolated|white background|garment only|product shot/i.test(alt);
    const score = (isolated ? 4 : 0) + (front ? 2 : 0) - (/back view|rear view/i.test(alt) ? 1 : 0);
    candidates.set(url.href, score);
  }
  return [...candidates].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([url]) => url);
}

export async function decodableChannel3Image(url: string, transparent = false) {
  try {
    const response = await safeFetch(url, { expectedKind: "image", timeoutMs: 4500, maxRedirects: 0 });
    if (!response.ok || !/^image\/(webp|jpeg|png|avif)\b/i.test(response.contentType)) return false;
    const image = sharp(response.bytes, { limitInputPixels: 24000000 });
    const { width, height } = await image.metadata();
    if (!width || !height || Math.min(width, height) < 160 || width > height * 2 || height > width * 3) return false;
    if (transparent) {
      const stats = await image.stats();
      if (stats.isOpaque) return false;
    }
    await image.resize(32, 32).toBuffer();
    return true;
  } catch {
    return false;
  }
}

function sellerMatches(listing: Listing, productId: string) {
  return listing.seller?.domain === "zara.com" && /^[a-z0-9_-]+$/i.test(productId) &&
    /^[a-z0-9_-]+$/i.test(listing.seller.id) && /^[a-z0-9_:-]+(?:\?Size=[a-z0-9.-]+)?$/i.test(listing.id) &&
    listing.id?.startsWith(productId + ":" + listing.seller.id + ":") &&
    listing.price?.currency === "USD" && listing.availability?.available !== false &&
    !["out_of_stock", "unavailable", "discontinued"].includes(listing.availability?.status ?? "");
}

// Lookup can qualify the listing with a size while search lists the parent.
// Never infer equivalence from a shared prefix. Require an exact catalog crosswalk.
async function matchListing(productId: string, listing: Listing, results: Product[]) {
  const candidates = results.filter((p) => p.id === productId).flatMap((p) => p.variants)
    .filter((v) => v.seller?.id === listing.seller.id && sellerMatches(v, productId));
  const exact = candidates.filter((v) => v.id === listing.id);
  if (exact.length) return exact.length === 1 ? exact[0] : null;
  const parent = /^([^?]+)\?Size=[a-z0-9.-]+$/i.exec(listing.id)?.[1];
  if (!parent) return null;
  const possible = candidates.filter((v) => v.id === parent);
  if (possible.length !== 1) return null;
  const ids = [listing.id, parent];
  const aliases = await catalog("lookup_catalog", { ids });
  const confirmed = aliases.some((p) => p.id === productId && p.variants.some((v) =>
    v.id === listing.id && sellerMatches(v, productId) && ids.every((id) =>
      v.inputs?.some((input) => input.id === id && input.match === "exact"))));
  return confirmed ? possible[0] : null;
}

export async function recoverZaraCatalog(
  url: URL, colorFromText: (text: string) => string | null, expectedProductId?: string,
): Promise<ProductExtraction | null> {
  const style = /^\/us\/en\/[\w-]+-p(0(\d{4})(\d{3}))\.html$/.exec(url.pathname);
  const variant = url.searchParams.get("v1");
  if (url.origin !== "https://www.zara.com" || !style || !variant || !/^[1-9]\d{8}$/.test(variant) ||
      url.searchParams.getAll("v1").length !== 1) return null;
  const lookupUrl = url.origin + url.pathname + "?v1=" + variant;
  let stage = "lookup";
  try {
    const products = await catalog("lookup_catalog", { urls: [lookupUrl] });
    const matches = products.flatMap((product) => product.variants.filter((v) =>
      product.id && sellerMatches(v, product.id) && v.inputs?.some((input) =>
        input.match === "exact" && input.id === lookupUrl)).map((listing) => ({ product, listing })));
    if (matches.length !== 1) return null;
    const { product, listing } = matches[0];
    if (expectedProductId && product.id !== expectedProductId) return null;
    const title = product.title.trim().slice(0, 240);
    if (!title) return null;
    const description = product.description?.plain?.slice(0, 3000) ?? "";
    const attributes = product.metadata?.attributes;
    const color = (Array.isArray(attributes?.color) && typeof attributes.color[0] === "string" && attributes.color[0])
      || colorFromText(title + " " + description);
    let verified = listing;
    let reviewOnly = false;
    if (!listing.sku || !listing.metadata?.mpn) {
      stage = "search";
      const query = [color, title].filter(Boolean).join(" ").toLowerCase();
      const results = await catalog("search_catalog", { query, pagination: { limit: 30 }, filters: { website_ids: ["zara.com"] } });
      stage = "seller";
      const match = await matchListing(product.id, listing, results);
      if (match) {
        verified = match;
      } else {
        // A sibling returned by ranked search must never supply color, SKU or media.
        if (listing.id.includes("?") || !results.length ||
            results.some(p => p.variants.some(v => v.id === listing.id))) return null;
        const exact = await catalog("lookup_catalog", { ids: [listing.id] });
        const variants = exact.filter(p => p.id === product.id).flatMap(p => p.variants)
          .filter(v => v.id === listing.id && v.seller?.id === listing.seller.id &&
            sellerMatches(v, product.id) && v.inputs?.some(i => i.id === listing.id && i.match === "exact"));
        if (variants.length !== 1) return null;
        verified = variants[0];
        // The two exact responses can establish a preview without establishing
        // a merchant SKU. Restrict it to matching price and shared listing media.
        if (expectedProductId && !listing.sku && !verified.sku && !listing.metadata?.mpn &&
            !verified.metadata?.mpn && listing.price.amount === verified.price.amount) {
          // Channel3 may rotate its attribution query string on each request.
          // verifiedImages already checks both the CDN origin and seller ID.
          const paths = new Set(verifiedImages(verified).map(url => new URL(url).pathname));
          const originals = new Set(verifiedImages(listing).filter(url => paths.has(new URL(url).pathname)));
          verified = {...listing, media: listing.media?.filter(m => originals.has(m.url))};
          reviewOnly = true;
        }
      }
    }
    stage = "identity";
    if (!reviewOnly) {
      const sku = /^(\d{9})-(\d{3})-\d+$/.exec(verified.sku ?? "");
      if (!sku || sku[1] !== variant || verified.metadata?.mpn !== [style[2], style[3], sku[2]].join("/") ||
          (listing.sku && listing.sku !== verified.sku) ||
          (listing.metadata?.mpn && listing.metadata.mpn !== verified.metadata.mpn)) return null;
    }
    stage = "images";
    const media = verifiedImages(verified);
    const imageUrls: string[] = [];
    for (let i = 0; i < media.length; i += 4) {
      const batch = media.slice(i, i + 4);
      const valid = await Promise.all(batch.map((image) => decodableChannel3Image(image)));
      imageUrls.push(...batch.filter((_, index) => valid[index]));
    }
    if (!imageUrls.length) return null;
    const amount = verified.price.amount;
    const price = Number.isSafeInteger(amount) && amount > 0 ? amount / 100 : null;
    const materials = attributes?.fabric?.filter((value) => typeof value === "string") ?? [];
    stage = "verified";
    logger.info(reviewOnly ? "catalog_listing_review" : "catalog_variant_verified", { productId: product.id, listingId: verified.id,
      sku: verified.sku, reference: verified.metadata?.mpn, images: imageUrls.length });
    return {
      metadata: {
        providerProductId: product.id, providerVerified: !reviewOnly, manufacturerReference: verified.metadata?.mpn,
        selectedOptions: [{ name: "v1", label: variant }],
        providerImages: imageUrls.map((url) => {
          const alt = verified.media?.find((image) => image.url === url)?.alt_text ?? "";
          const model = /\b(man|woman|model|wearing|person|girl|boy|modeling)\b/i.test(alt);
          return { url, originalUrl: url, kind: "original" as const,
            shotType: model ? "on_model" : /laid flat|flat lay/i.test(alt) ? "flat_lay" : null };
        }),
        domain: "zara.com", retailer: "Zara", brand: "Zara", title, description,
        color, displayColor: color, materials, material: materials.join(", ") || null,
        productId: variant, styleId: style[1], sku: verified.sku, availability: verified.availability?.status,
        canonicalUrl: lookupUrl, sourceUrl: url.href, adapterName: "channel3", extractionSource: "channel3",
        priceAmount: price, priceCurrency: "USD", currency: "USD", price: price?.toFixed(2) ?? null,
        priceDisplay: price ? "$" + price.toFixed(2) : null, priceUnavailable: price === null,
        imageConfidence: "high", titleConfidence: "high", brandConfidence: "high",
        colorConfidence: color ? "high" : "missing", priceConfidence: price !== null ? "high" : "missing",
      },
      imageUrls, imageCandidateCount: media.length, selectedImageReason: reviewOnly ? "exact_listing_preview" : "verified_variant_media",
      confidence: reviewOnly ? 0.7 : 0.95, status: !reviewOnly && color && price ? "ready" : "needs_review",
    };
  } catch (error) {
    if (error instanceof Channel3Limit && expectedProductId) throw error;
    return null;
  } finally {
    if (stage !== "verified") logger.info("catalog_recovery_unavailable", { stage });
  }
}
