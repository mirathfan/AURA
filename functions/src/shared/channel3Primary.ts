import { Channel3Limit } from "./channel3Limit";
import { reserveChannel3Request } from "./channel3Usage";
import { shareChannel3Preview } from "./channel3PreviewCache";
export { reserveChannel3Request } from "./channel3Usage";
import { logger } from "./logger";
import { safeFetch } from "./safeFetch";
import { normalizeProductUrl } from "./productExtractionPipeline";
import { recoverZaraCatalog, decodableChannel3Image } from "./channel3";
import type { ProductExtraction } from "./productLinkExtractor";
import type { ProductImportImage } from "../../../shared/productImportIdentity";

type ObjectValue = Record<string, unknown>;
const object = (v: unknown): ObjectValue => v && typeof v === "object" && !Array.isArray(v) ? v as ObjectValue : {};
const text = (v: unknown): string | null => typeof v === "string" && v.trim() ? v.trim().slice(0, 3000) : null;
const strings = (v: unknown): string[] => Array.isArray(v) ? v.map(text).filter((s): s is string => !!s).slice(0, 50) : [];
const number = (v: unknown): number | null => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
export function channel3PrimaryEnabled() {
  return process.env.CHANNEL3_ENABLED !== "false" && (process.env.PRODUCT_LINK_PRIMARY_PROVIDER ?? "channel3") === "channel3";
}
export type Channel3Outcome = "resolved" | "miss" | "credentials" | "quota" | "rate_limit" | "timeout" | "malformed" | "unverified" | "unavailable";
const cache = new Map<string, { until: number; value: ProductExtraction | null; limited?: boolean }>();
const pending = new Map<string, Promise<ProductExtraction | null>>();
let circuitUntil = 0;
let circuitLimited = false;
export function clearChannel3Cache() { cache.clear(); pending.clear(); circuitUntil = 0; circuitLimited = false; }

function canonicalKey(url: URL) {
  const normalized = normalizeProductUrl(url).url;
  normalized.searchParams.sort();
  return normalized.href;
}
function sameListing(requested: URL, value: unknown) {
  try {
    const offered = new URL(String(value));
    return offered.protocol === "https:" && !offered.username && !offered.password &&
      canonicalKey(offered) === canonicalKey(requested);
  } catch { return false; }
}
function imageUrl(value: unknown) {
  try {
    const url = new URL(String(value));
    return url.origin === "https://cdn.trychannel3.com" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export async function normalizeChannel3Images(raw: unknown[], stickerValue?: unknown, verifiedOriginals?: Set<string>, maxImages = 8): Promise<ProductImportImage[]> {
  const images = raw.map(object).filter((i) =>
    (!verifiedOriginals || verifiedOriginals.has(imageUrl(i.url) ?? "")) &&
    !["size_chart", "detail", "packaging", "merchant_information", "product_information", "scale_reference"].includes(String(i.shot_type)));
  const score = (i: ObjectValue) => (i.shot_type === "flat_lay" ? 6 : i.shot_type === "hero" ? 4 : 0) + (i.is_main_image === true ? 1 : 0);
  images.sort((a, b) => score(b) - score(a));
  const candidates = new Map<string, ProductImportImage>();
  for (const item of images) {
    const originalUrl = imageUrl(item.url), cleanedUrl = imageUrl(item.cleaned_url);
    for (const [url, kind] of [[cleanedUrl, "cleaned"], [originalUrl, "original"]] as const) {
      if (url && !candidates.has(url)) candidates.set(url, { url, originalUrl, kind, shotType: text(item.shot_type) });
    }
  }
  const bounded = [...candidates.values()].slice(0, maxImages);
  const valid: ProductImportImage[] = [];
  for (let i = 0; i < bounded.length; i += 4) {
    const batch = bounded.slice(i, i + 4);
    const checked = await Promise.all(batch.map((image) =>
      verifiedOriginals?.has(image.url) ? true : decodableChannel3Image(image.url)));
    valid.push(...batch.filter((_, n) => checked[n]));
  }
  const sticker = imageUrl(stickerValue);
  if (sticker && await decodableChannel3Image(sticker, true)) {
    valid.unshift({ url: sticker, originalUrl: null, kind: "transparent", shotType: "flat_lay" });
  }
  return valid;
}

export async function normalizeChannel3Product(raw: unknown, url: URL, colorFromText?: (text: string) => string | null): Promise<ProductExtraction | null> {
  const p = object(raw);
  const id = text(p.id), title = text(p.title);
  if (!id || !title || !Array.isArray(p.offers) || !Array.isArray(p.images)) return null;
  const attributes = object(p.structured_attributes);
  const color = strings(attributes.color)[0] ?? null;
  // REST variant state has no merchant SKU crosswalk. Preserve the existing
  // independently checked product/listing/SKU/MPN/media chain for Zara.
  if (/(^|\.)zara\.com$/.test(url.hostname) && url.searchParams.has("v1")) {
    const verified = await recoverZaraCatalog(url, (description) => colorFromText?.(description) ?? color, id);
    if (!verified || (color && verified.metadata.color?.toLowerCase() !== color.toLowerCase())) return null;
    const materials = strings(p.materials);
    if (!verified.metadata.material && materials.length) {
      verified.metadata.materials = materials;
      verified.metadata.material = materials.join(", ");
    }
    verified.metadata.gender = text(p.gender);
    verified.metadata.fit = strings(attributes.fit)[0] ?? verified.metadata.fit;
    verified.metadata.pattern = strings(attributes.pattern)[0] ?? verified.metadata.pattern;
    verified.metadata.colorFamily = strings(attributes.color_family)[0] ?? null;
    // Attach a cleaned alternative only when its original is one of the exact
    // listing's verified images. A shared product ID alone cannot bind media.
    const linkedImages = await normalizeChannel3Images(p.images, undefined, new Set(verified.imageUrls));
    if (linkedImages.length) {
      const linkedUrls = new Set(linkedImages.map((image) => image.url));
      verified.metadata.providerImages = [...linkedImages,
        ...(verified.metadata.providerImages ?? []).filter((image) => !linkedUrls.has(image.url))].slice(0, 8);
      verified.imageUrls = verified.metadata.providerImages.map((image) => image.url);
    }
    return verified;
  }
  const offers = p.offers.map(object).filter((o) => sameListing(url, o.url) &&
    typeof o.domain === "string" && o.domain.replace(/^www\./, "") === url.hostname.replace(/^www\./, ""));
  if (offers.length !== 1) return null;
  const selected = object(p.variants).selected;
  const explicitSelection = [...url.searchParams.keys()].some((key) => !/^(utm_|gclid|fbclid)/i.test(key));
  // Exact merchant offer plus selected option state; never accept a default
  // product with missing variants for a URL carrying an explicit selection.
  if (explicitSelection) {
    if (!Array.isArray(selected) || !selected.length) return null;
    const names = selected.map(object).map((s) => text(s.name)?.toLowerCase().replace("colour", "color"));
    if (names.some((name) => !name) || new Set(names).size !== names.length) return null;
    // Selected labels are post-relaxation. Opaque merchant IDs need a crosswalk.
    for (const [key, value] of url.searchParams) {
      if (/^(utm_|gclid|fbclid)/i.test(key)) continue;
      if (!["color", "colour", "size"].includes(key.toLowerCase()) ||
          !selected.map(object).some((s) => text(s.name)?.toLowerCase().replace("colour", "color") === key.toLowerCase().replace("colour", "color") &&
            text(s.label)?.toLowerCase() === value.toLowerCase())) return null;
    }
    const selectedColor = selected.map(object).find((s) => /^(color|colour)$/i.test(String(s.name)));
    if (selectedColor && color && text(selectedColor.label)?.toLowerCase() !== color.toLowerCase()) return null;
  }
  const providerImages = await normalizeChannel3Images(p.images, p.sticker_url);
  const imageUrls = providerImages.map((image) => image.url);
  if (!imageUrls.length) return null;
  const price = object(offers[0].price);
  const amount = number(price.price), currency = text(price.currency);
  const materials = strings(p.materials);
  const brand = Array.isArray(p.brands) ? text(object(p.brands[0]).name) : null;
  const category = text(object(p.category).title);
  const options = object(p.variants).options;
  const sizeOption = Array.isArray(options) ? options.map(object).find((o) => /^size$/i.test(String(o.name))) : null;
  const sizeValues = Array.isArray(sizeOption?.values) ? sizeOption.values.map(object).filter((v) => v.exists === true) : [];
  const sizeOptions = sizeValues.length ? sizeValues.map((v) => text(v.label)).filter((v): v is string => !!v) : strings(attributes.size);
  const availableSizes = sizeValues.filter((v) => v.available === "in_stock").map((v) => text(v.label)).filter((v): v is string => !!v);
  const selectedOptions = [...url.searchParams].filter(([name]) => /^(color|colour|size)$/i.test(name)).map(([name, label]) => ({ name, label }));
  return { metadata: {
    sourceUrl: url.href, canonicalUrl: url.href, domain: url.hostname, retailer: String(offers[0].domain),
    title, brand, description: text(p.description), categoryHints: category ? [category] : [],
    color, displayColor: color, colorFamily: strings(attributes.color_family)[0] ?? null,
    materials, material: materials.join(", ") || null,
    fit: strings(attributes.fit)[0] ?? null, pattern: strings(attributes.pattern)[0] ?? null,
    sizeOptions, availableSizes, selectedSize: selectedOptions.find((s) => /^size$/i.test(s.name))?.label ?? null,
    selectedOptions, providerImages, productId: id, providerProductId: id,
    gender: text(p.gender), providerVerified: true,
    availability: text(offers[0].availability), priceAmount: amount,
    priceCurrency: currency, currency, price: amount === null ? null : String(amount),
    originalPrice: number(price.compare_at_price),
    salePrice: amount !== null && (number(price.compare_at_price) ?? 0) > amount ? amount : null,
    priceDisplay: amount !== null && currency ? `${currency} ${amount.toFixed(2)}` : null,
    adapterName: "channel3", extractionSource: "channel3",
    titleConfidence: "high", brandConfidence: brand ? "high" : "missing", imageConfidence: "high",
    colorConfidence: color ? "high" : "missing", priceConfidence: amount !== null ? "high" : "missing",
  }, imageUrls, selectedImageReason: "verified_provider_media", confidence: 0.95,
  status: brand && color && category ? "ready" : "needs_review" };
}

export async function lookupChannel3(url: URL, reserve = reserveChannel3Request, colorFromText?: (text: string) => string | null, onLimit?: () => void): Promise<ProductExtraction | null> {
  if (!channel3PrimaryEnabled()) return null;
  const key = process.env.CHANNEL3_API_KEY;
  if (!key) { logger.info("channel3_resolution", { outcome: "credentials" }); return null; }
  const normalized = canonicalKey(url);
  const hit = cache.get(normalized);
  if (hit && hit.until > Date.now()) { if (hit.limited) onLimit?.(); logger.info("channel3_cache_hit"); return structuredClone(hit.value); }
  const inFlight = pending.get(normalized);
  if (inFlight) {
    const result = await inFlight;
    if (cache.get(normalized)?.limited) onLimit?.();
    return structuredClone(result);
  }
  if (Date.now() < circuitUntil) {
    if (circuitLimited) onLimit?.();
    return null;
  }
  const task = shareChannel3Preview(normalized, async () => {
    const started = Date.now();
    let outcome: Channel3Outcome = "unavailable";
    let value: ProductExtraction | null = null;
    try {
      if (!await reserve()) { outcome = "quota"; return null; }
      logger.info("channel3_request", { endpoint: "lookup", realtimeFetch: false, estimatedCredits: 1 });
      const response = await safeFetch("https://api.trychannel3.com/v1/lookup", {
        method: "POST", expectedKind: "jsonrpc", timeoutMs: 6500, maxRedirects: 0,
        headers: { "Content-Type": "application/json", "x-api-key": key },
        body: JSON.stringify({ url: normalized, realtime_fetch: false }),
      });
      if (!response.ok) {
        outcome = response.status === 404 ? "miss" : [401, 403].includes(response.status) ? "credentials" :
          response.status === 402 ? "quota" : response.status === 429 ? "rate_limit" : response.status === 504 ? "timeout" : "unavailable";
        if (["credentials", "quota", "rate_limit"].includes(outcome)) {
          circuitUntil = Date.now() + 60000;
          circuitLimited = outcome !== "credentials";
        }
        return null;
      }
      let payload: unknown;
      try { payload = JSON.parse(response.text); } catch { outcome = "malformed"; return null; }
      if (!text(object(object(payload).product).id)) { outcome = "malformed"; return null; }
      value = await normalizeChannel3Product(object(payload).product, new URL(normalized), colorFromText);
      outcome = value ? "resolved" : "unverified";
      return value;
    } catch (error) {
      if (error instanceof Channel3Limit) { outcome = "quota"; return null; }
      outcome = /timeout|abort/i.test(error instanceof Error ? error.message : "") ? "timeout" : "unavailable";
      return null;
    } finally {
      const oldest = cache.keys().next().value;
      if (cache.size >= 200 && oldest) cache.delete(oldest);
      const limited = outcome === "quota" || outcome === "rate_limit";
      if (limited) onLimit?.();
      cache.set(normalized, { value, limited, until: Date.now() + (value ? 300000 : 30000) });
      logger.info("channel3_resolution", { outcome, durationMs: Date.now() - started });
    }
  }).catch(() => {
    logger.info("channel3_resolution", { outcome: "cache_unavailable" });
    return null;
  });
  pending.set(normalized, task);
  try { return structuredClone(await task); } finally { pending.delete(normalized); }
}
