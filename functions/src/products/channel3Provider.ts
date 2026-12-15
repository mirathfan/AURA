import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { safeFetch } from "../shared/safeFetch";
import { consentedProviderFetch } from "../shared/aiConsent";
import { reserveChannel3Request } from "../shared/channel3Usage";
import { shareChannel3Result } from "../shared/channel3PreviewCache";
import { normalizeChannel3Images } from "../shared/channel3Primary";
import { logger } from "../shared/logger";
import type { NormalizedSearchRequest, ProductOption, LiveProductProviderResult } from "./types";

const object = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, max = 240) => typeof v === "string" ? v.trim().slice(0, max) : "";
const list = (v: unknown): string[] => Array.isArray(v) ? v.map((x) => text(x)).filter(Boolean).slice(0, 20) : [];
const array = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
let circuitUntil = 0;
export function resetChannel3ShoppingCircuit() { circuitUntil = 0; }
export function channel3ShoppingEnabled() {
  return process.env.CHANNEL3_ENABLED !== "false" && Boolean(process.env.CHANNEL3_API_KEY?.trim());
}
function publicUrl(value: unknown): URL | null {
  try {
    const url = new URL(text(value, 6000));
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".") ||
      /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.)/.test(url.hostname) || /\.(local|internal)$/.test(url.hostname)) return null;
    return url;
  } catch { return null; }
}
function merchantDomain(value: unknown) {
  const domain = text(value).toLowerCase().replace(/^www\./, "");
  return /^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}$/.test(domain) ? domain : "";
}
export function isChannel3BuyUrl(value: string) {
  const url = publicUrl(value);
  return !!url && /^(www\.)?buy\.trychannel3\.com$/.test(url.hostname);
}
function categoryFor(value: string): string | undefined {
  const v = value.toLowerCase();
  if (/\b(overshirts?|jackets?|coats?|blazers?|outerwear|cardigans?)\b/.test(v)) return "outerwear";
  if (/\b(trousers?|pants?|jeans?|shorts?|skirts?|bottoms)\b/.test(v)) return "bottoms";
  if (/\b(sneakers?|shoes?|boots?|sandals?|loafers?|footwear)\b/.test(v)) return "footwear";
  if (/\b(shirts?|t-shirts?|sweatshirts?|tees?|tops?|sweaters?|knitwear|hoodies?|blouses?|polos?)\b/.test(v)) return "tops";
  if (/\b(handbags?|purses?|totes?|eyewear|bags?|belts?|hats?|scarves|watches|jewelry|sunglasses|accessories)\b/.test(v)) return "accessories";
  if (/\b(dresses|dress|minidress(?:es)?|maxidress(?:es)?|jumpsuits?|rompers?|bodysuits?)\b/.test(v)) return "one_piece";
  return undefined;
}

export async function normalizeChannel3ShoppingProduct(raw: unknown, request: NormalizedSearchRequest): Promise<ProductOption | null> {
  const p = object(raw), id = text(p.id, 120), title = text(p.title);
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !title || p.age === "child" || p.age === "baby") return null;
  // Some catalog offers omit age even when the retailer explicitly marks youth sizing.
  if (/\b(?:kids?|youth|childrens?|toddlers?|baby|infants?|boys|girls)\b/i.test(title)) return null;
  if ((request.genderPresentation === "mens" && p.gender === "female") ||
      (request.genderPresentation === "womens" && p.gender === "male")) return null;
  const attrs = object(p.structured_attributes);
  const providerCategory = object(p.category);
  const category = categoryFor(text(providerCategory.title)) ??
    array(providerCategory.path).map(object).reverse().map((entry) => categoryFor(text(entry.title))).find(Boolean) ?? categoryFor(title);
  if (!category || (request.category && category !== request.category)) return null;
  if (/\b(toy|doll|costume|sewing pattern|replica)\b/i.test(title)) return null;
  const offers = array(p.offers).map(object).flatMap((offer) => {
    const url = publicUrl(offer.url), domain = merchantDomain(offer.domain), price = object(offer.price);
    if (!url || !domain || offer.availability === "OutOfStock" ||
      !(url.hostname.replace(/^www\./, "") === domain || isChannel3BuyUrl(url.href))) return [];
    if (typeof price.price !== "number" || !Number.isFinite(price.price) || price.price <= 0 ||
      price.currency !== request.currency || (request.maxPrice != null && price.price > request.maxPrice)) return [];
    if (request.condition === "used" && offer.condition !== "used") return [];
    if (request.condition === "new" && offer.condition === "used") return [];
    return [{ url: url.href, domain, amount: price.price, condition: offer.condition, availability: offer.availability }];
  }).sort((a, b) => a.amount - b.amount || a.domain.localeCompare(b.domain));
  const offer = offers[0];
  if (!offer) return null;
  const variants = object(p.variants);
  const selected = array(variants.selected).map(object).map((o) => ({ name: text(o.name), label: text(o.label) })).filter((o) => o.name && o.label);
  const selectedColor = selected.find((o) => /^colou?r$/i.test(o.name))?.label;
  const colors = list(attrs.color);
  // Product-level pictures stay bound to the returned product. Never substitute
  // a sibling variant thumbnail or guess a merchant SKU from a search query.
  if (selectedColor && colors.length && !colors.some((c) => c.toLowerCase() === selectedColor.toLowerCase())) return null;
  const images = await normalizeChannel3Images(array(p.images), undefined, undefined, 2);
  if (!images.length) return null;
  const sizes = array(variants.options).map(object).filter((o) => /^size$/i.test(text(o.name)))
    .flatMap((o) => array(o.values).map(object).filter((v) => v.exists === true && v.available === "InStock" && (!v.product_id || v.product_id === id)).map((v) => text(v.label))).filter(Boolean);
  const brand = array(p.brands).map(object).map((b) => text(b.name, 120)).find(Boolean) ?? "";
  return {
    id: `channel3-${id}`, providerProductId: id, sourceProvider: "channel3", title, brand,
    merchant: offer.domain, productUrl: offer.url, affiliateUrl: offer.url,
    ...(!isChannel3BuyUrl(offer.url) ? { merchantUrl: offer.url } : {}),
    price: offer.amount, currency: request.currency, country: request.country, imageUrl: images[0].url,
    tier: offer.amount <= 75 ? "budget" : offer.amount <= 200 ? "mid" : "premium",
    source: "live", affiliateEligible: isChannel3BuyUrl(offer.url), category,
    colours: selectedColor ? [selectedColor] : colors, sizesAvailable: sizes,
    material: [...new Set([...list(p.materials), ...list(attrs.material), ...list(attrs.fabric)])].join(", "),
    fit: [...new Set(Object.entries(attrs).filter(([key]) => /^(?:.*-)?fit$/.test(key)).flatMap(([, value]) => list(value)))].join(", "),
    styleTags: list(attrs.style), seasonTags: list(attrs.season),
    occasionTags: [...new Set(Object.entries(attrs).filter(([key]) => /^(?:.*-)?occasion$/.test(key)).flatMap(([, value]) => list(value)))],
    ...(offer.condition === "new" || offer.condition === "used" ? { condition: offer.condition } : {}),
    selectedOptions: selected, imageQuality: images[0].shotType === "flat_lay" || images[0].kind === "cleaned" ? 1 : 0.7,
    imageRetentionAllowed: false, confidenceScore: 80, lastUpdatedAt: new Date().toISOString(),
    offerEvidence: { price: "listed", availability: offer.availability === "InStock" ? "listed_in_stock" : "unknown", source: "provider", retrievedAt: new Date().toISOString() },
  };
}

function searchIdentity(request: NormalizedSearchRequest) {
  return createHash("sha256").update(JSON.stringify({ query: request.query.toLowerCase(), category: request.category,
    country: request.country, currency: request.currency, language: request.language, maxPrice: request.maxPrice,
    condition: request.condition, maxResults: request.maxResults })).digest("hex");
}
function signature(payload: string) { return createHmac("sha256", process.env.CHANNEL3_API_KEY ?? "").update(payload).digest("base64url"); }
export function sealChannel3PageToken(token: string, request: NormalizedSearchRequest) {
  const body = Buffer.from(JSON.stringify({ token, key: searchIdentity(request), expires: Date.now() + 300_000 })).toString("base64url");
  return `${body}.${signature(body)}`;
}
export function openChannel3PageToken(cursor: string, request: NormalizedSearchRequest): string {
  try {
    if (cursor.length > 16000) throw new Error();
    const [body, sig] = cursor.split(".");
    const a = Buffer.from(sig ?? ""), b = Buffer.from(signature(body));
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error();
    const value = JSON.parse(Buffer.from(body, "base64url").toString());
    if (value.key !== searchIdentity(request) || value.expires < Date.now() || typeof value.token !== "string") throw new Error();
    return value.token;
  } catch { throw new Error("invalid_page_token"); }
}
export async function requestChannel3Json(path: string, operation: "search" | "detail" | "visual", body?: unknown) {
  if (!channel3ShoppingEnabled()) throw new Error("channel3_credentials");
  if (Date.now() < circuitUntil) throw new Error("channel3_circuit");
  if (!await reserveChannel3Request(operation)) throw new Error("channel3_budget");
  logger.info("channel3_shopping_request", { operation, estimatedCredits: operation === "detail" ? 0 : 1 });
  const response = await safeFetch(`https://api.trychannel3.com${path}`, {
    transport: consentedProviderFetch,
    method: body ? "POST" : "GET", headers: { "x-api-key": (process.env.CHANNEL3_API_KEY ?? "").trim(), "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}), timeoutMs: 8000, maxRedirects: 0, expectedKind: "jsonrpc",
  });
  if (!response.ok) {
    if ([401, 402, 403, 429].includes(response.status)) circuitUntil = Date.now() + 60_000;
    throw new Error(`channel3_http_${response.status}`);
  }
  return JSON.parse(response.text);
}
export async function getChannel3ShoppingProduct(id: string, request: NormalizedSearchRequest, merchant?: string, selection: { name: string; label: string }[] = []) {
  if (!/^[a-zA-Z0-9_-]{1,120}$/.test(id)) return null;
  const params = new URLSearchParams({ country: request.country.toUpperCase(), currency: request.currency, language: request.language });
  if (merchant && merchantDomain(merchant)) params.set("website_ids", merchantDomain(merchant));
  if (selection.length > 12 || selection.some(s => !/^[a-zA-Z][a-zA-Z0-9 _-]{0,79}$/.test(s.name) || !s.label || s.label.length > 100)) return null;
  for (const option of selection) params.set(`option_${option.name}`, option.label);
  const product = await normalizeChannel3ShoppingProduct(await requestChannel3Json(`/v1/products/${encodeURIComponent(id)}?${params}`, "detail"), request);
  if (selection.length && (!product || product.providerProductId !== id || !selection.every(s => product.selectedOptions?.some(o => o.name.toLowerCase() === s.name.toLowerCase() && o.label.toLowerCase() === s.label.toLowerCase())))) return null;
  if (merchant && merchantDomain(merchant) && product?.merchant !== merchantDomain(merchant)) return null;
  return product;
}
async function mapBounded<T, R>(values: T[], fn: (value: T) => Promise<R>) {
  const output: R[] = [];
  // Each product validates up to two images. Bound simultaneous native decodes.
  const batchSize = 2;
  for (let i = 0; i < values.length; i += batchSize) {
    output.push(...await Promise.all(values.slice(i, i + batchSize).map(fn)));
  }
  return output;
}
export async function searchChannel3Products(request: NormalizedSearchRequest, onSearch?: () => Promise<void>): Promise<LiveProductProviderResult> {
  const token = request.pageToken ? openChannel3PageToken(request.pageToken, request) : undefined;
  const key = `shopping-ids-v1:${searchIdentity(request)}:${token ?? "first"}`;
  let fresh: ProductOption[] | undefined;
  const shared = await shareChannel3Result<{ ids: string[]; next?: string }>(key, async () => {
    await onSearch?.();
    const body = token ? { page_token: token } : { query: request.query, limit: request.maxResults,
      filters: { availability: ["InStock"], conditions: request.condition === "either" ? ["new", "used"] : [request.condition],
        ...(request.maxPrice != null ? { price: { max_price: request.maxPrice } } : {}) },
      config: { country: request.country.toUpperCase(), currency: request.currency, language: request.language, mode: "default" } };
    const result = object(await requestChannel3Json("/v1/search", "search", body));
    if (!Array.isArray(result.products)) throw new Error("channel3_malformed");
    const normalized = await mapBounded(result.products.slice(0, request.maxResults), (p) => normalizeChannel3ShoppingProduct(p, request));
    fresh = normalized.filter((p): p is ProductOption => !!p);
    return { ids: [...new Set(fresh.map((p) => p.providerProductId ?? p.id.replace(/^channel3-/, "")))],
      ...(typeof result.next_page_token === "string" ? { next: result.next_page_token } : {}) };
  }, 300_000, request.cacheOnly);
  const reference = shared.value;
  if (!reference) return { products: [], provider: "channel3", cacheHit: shared.cacheHit, status: "empty" };
  const products = fresh ?? (await mapBounded(reference.ids, (id) => getChannel3ShoppingProduct(id, request).catch(() => null)))
    .filter((p): p is ProductOption => !!p);
  return { products, provider: "channel3", cacheHit: shared.cacheHit, status: products.length ? "ready" : "empty",
    ...(reference.next ? { nextPageToken: sealChannel3PageToken(reference.next, request) } : {}) };
}
