import { assertAiConsent, setAiConsentUser } from "../shared/aiConsent";
import { logger, setLogContext, tracedHandler } from "../shared/logger";
import { HttpsError, onCall } from "../shared/stagingCallable";

import { channel3Secrets } from "../shared/channel3";
import { channel3ShoppingEnabled, getChannel3ShoppingProduct, searchChannel3Products } from "./channel3Provider";
import { buildAffiliateUrl } from "../affiliate/affiliateLinks";
import {
  buildProductSearchCacheKey,
  getCachedProductSearch,
  setCachedProductSearch,
} from "./productCache";
import { rankAndFilterProducts } from "./productRanking";
import { searchSerpApiProducts } from "./serpApiProvider";
import { assertFunctionRateLimit, RATE_LIMITS, redactUid } from "../shared/rateLimit";
import type {
  NormalizedSearchRequest,
  ProductCategory,
  ProductSourceScreen,
  ProductTier,
  SearchLiveProductsRequest,
  SearchLiveProductsResponse,
} from "./types";

const PRODUCT_CATEGORIES: ProductCategory[] = [
  "tops",
  "bottoms",
  "footwear",
  "outerwear",
  "accessories",
];
const PRODUCT_TIERS: ProductTier[] = ["budget", "mid", "premium"];
const SOURCE_SCREENS: ProductSourceScreen[] = ["home", "insights", "aura_chat", "outfit_card"];
const GENDER_PRESENTATIONS: NormalizedSearchRequest["genderPresentation"][] = [
  "mens",
  "womens",
  "unisex",
];

function envString(key: string, fallback: string) {
  const value = String(process.env[key] ?? "").trim();
  return value || fallback;
}

function envNumber(key: string, fallback: number, min: number, max: number) {
  const parsed = Number(process.env[key]);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

function productSearchEnabled() {
  return String(process.env.PRODUCT_SEARCH_ENABLED ?? "").trim().toLowerCase() === "true";
}

function productSearchConfigured() {
  return Boolean(String(process.env.SERPAPI_API_KEY ?? "").trim());
}

function stripControlCharacters(value: string) {
  return value
    .split("")
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("");
}

function sanitizeText(value: unknown, max = 80) {
  return stripControlCharacters(String(value ?? ""))
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
    .replace(/[a-f0-9]{8}-[a-f0-9-]{27,}/gi, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[^a-zA-Z0-9\s'&.-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function normalizeList(values: unknown, maxItems: number, maxLength: number) {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  values.forEach((value) => {
    const next = sanitizeText(value, maxLength).toLowerCase();
    if (!next || seen.has(next)) return;
    seen.add(next);
    out.push(next);
  });
  return out.slice(0, maxItems);
}

function normalizeEnum<T extends string>(value: unknown, allowed: readonly T[]) {
  const text = String(value ?? "").trim().toLowerCase();
  return allowed.includes(text as T) ? (text as T) : undefined;
}

function categoryHint(category?: ProductCategory) {
  if (category === "footwear") return "shoes";
  if (category === "outerwear") return "jacket";
  if (category === "bottoms") return "pants";
  if (category === "tops") return "shirt";
  if (category === "accessories") return "accessory";
  return "";
}

function buildSearchQuery(request: {
  itemType: string;
  category?: ProductCategory;
  preferredColors: string[];
  styleTags: string[];
  genderPresentation: NormalizedSearchRequest["genderPresentation"];
}) {
  const itemLower = request.itemType.toLowerCase();
  const color = request.preferredColors.find((entry) => !itemLower.includes(entry.toLowerCase()));
  const styleTerms = request.styleTags
    .filter((tag) => !/shopping|outfit|closet|wardrobe|piece|base/i.test(tag))
    .slice(0, 2);
  const gender = request.genderPresentation === "unisex" ? "unisex" : request.genderPresentation;
  const category = categoryHint(request.category);
  const suffix = request.category === "accessories" ? "fashion" : "clothing fashion";
  return [color, request.itemType, ...styleTerms, gender, category, suffix]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
}

export function normalizeShoppingRequest(data: unknown): NormalizedSearchRequest {
  const raw = (data ?? {}) as Partial<SearchLiveProductsRequest>;
  if (raw.maxPrice !== undefined && (typeof raw.maxPrice !== "number" || !Number.isFinite(raw.maxPrice) || raw.maxPrice <= 0 || raw.maxPrice > 100000)) {
    throw new HttpsError("invalid-argument", "A positive maximum price is required.");
  }
  if (raw.pageToken !== undefined && (typeof raw.pageToken !== "string" || raw.pageToken.length > 16000)) {
    throw new HttpsError("invalid-argument", "This page is invalid. Refresh the search.");
  }
  const itemType = sanitizeText(raw.itemType, 80);
  if (!itemType) {
    throw new HttpsError("invalid-argument", "A wardrobe suggestion item type is required.");
  }

  const category = normalizeEnum(raw.category, PRODUCT_CATEGORIES);
  const priceTiers = normalizeList(raw.priceTiers, 3, 12)
    .map((tier) => normalizeEnum(tier, PRODUCT_TIERS))
    .filter((tier): tier is ProductTier => !!tier);
  const genderPresentation =
    normalizeEnum(raw.genderPresentation, GENDER_PRESENTATIONS) ?? "unisex";
  const preferredColors = normalizeList(raw.preferredColors, 3, 24);
  const styleTags = normalizeList(raw.styleTags, 3, 28);
  const maxResults = Math.max(
    1,
    Math.min(
      envNumber("MAX_LIVE_SEARCH_RESULTS", 12, 1, 20),
      typeof raw.maxResults === "number" && Number.isFinite(raw.maxResults)
        ? Math.round(raw.maxResults)
        : 3,
    ),
  );
  const normalized = {
    itemType,
    category,
    styleTags,
    preferredColors,
    priceTiers: priceTiers.length ? priceTiers : PRODUCT_TIERS,
    budgetPreference: normalizeEnum(raw.budgetPreference, PRODUCT_TIERS),
    genderPresentation,
    sourceScreen: normalizeEnum(raw.sourceScreen, SOURCE_SCREENS),
    maxResults,
    country: /^[a-z]{2}$/i.test(String(raw.country ?? "")) ? String(raw.country).toLowerCase() : envString("PRODUCT_SEARCH_COUNTRY", "us").toLowerCase(),
    currency: /^[A-Z]{3}$/.test(String(raw.currency ?? "")) ? String(raw.currency) : envString("PRODUCT_SEARCH_CURRENCY", "USD"),
    preferredBrands: normalizeList(raw.preferredBrands, 2, 40),
    maxPrice: typeof raw.maxPrice === "number" && Number.isFinite(raw.maxPrice) && raw.maxPrice > 0 ? Math.min(raw.maxPrice, 100000) : undefined,
    condition: (raw.condition === "used" || raw.condition === "either" ? raw.condition : "new") as "used" | "either" | "new",
    pageToken: typeof raw.pageToken === "string" && raw.pageToken.length <= 16000 ? raw.pageToken : undefined,
    cacheOnly: raw.cacheOnly === true,
    language: envString("PRODUCT_SEARCH_LANGUAGE", "en").toLowerCase().slice(0, 5) || "en",
  };

  return {
    ...normalized,
    query: buildSearchQuery(normalized),
  };
}

function emptyResponse(cacheHit = false): SearchLiveProductsResponse {
  return {
    ok: true,
    products: [],
    provider: "serpapi",
    cacheHit,
  };
}

export async function runShoppingSearch(normalized: NormalizedSearchRequest, uid: string): Promise<SearchLiveProductsResponse> {
  const provider = envString("PRODUCT_SEARCH_PROVIDER", "channel3").toLowerCase();
  if (!productSearchEnabled()) return { ...emptyResponse(), disabled: true };
  const started = Date.now();
  const cacheKey = buildProductSearchCacheKey(normalized);
  const cached = await getCachedProductSearch(cacheKey, uid);
  if (cached) return { ok: true, ...cached, products: cached.products.slice(0, normalized.maxResults), cacheHit: true };
  let failed = false;
  if (provider === "channel3" && channel3ShoppingEnabled()) {
    try {
      const result = await searchChannel3Products(normalized, () => assertFunctionRateLimit(uid, "productSearch", RATE_LIMITS.productSearch));
      logger.info("shopping_search_completed", { provider: "channel3", cacheHit: !!result.cacheHit,
        resultCount: result.products.length, latencyMs: Date.now() - started, openaiRequests: 0 });
      if (result.products.length || normalized.pageToken || normalized.cacheOnly) return { ok: true, ...result };
    } catch (error) {
      const code = error instanceof Error ? error.message : "unknown";
      if (code === "invalid_page_token") throw new HttpsError("invalid-argument", "This page has expired. Refresh the search.");
      logger.warn("shopping_primary_failed", { code: /^channel3_[a-z_0-9]+$/.test(code) ? code : "unavailable" });
      failed = true;
    }
  }
  if (normalized.cacheOnly || normalized.pageToken || !productSearchConfigured() || process.env.PRODUCT_SEARCH_SERPAPI_FALLBACK === "false") {
    return { ...emptyResponse(), provider: provider === "channel3" ? "channel3" : "serpapi", status: failed ? "unavailable" : "empty" };
  }
  await assertFunctionRateLimit(uid, "productSearch", RATE_LIMITS.productSearch);
  try {
    const raw = await searchSerpApiProducts(normalized);
    const products = rankAndFilterProducts(raw, normalized).map((p) => ({ ...p, sourceProvider: "serpapi" as const,
      affiliateUrl: p.affiliateEligible ? buildAffiliateUrl(p.productUrl) : p.productUrl }));
    await setCachedProductSearch({ uid, key: cacheKey, request: normalized, products,
      ttlHours: envNumber("PRODUCT_SEARCH_CACHE_TTL_HOURS", 24, 1, 168) });
    logger.info("shopping_search_completed", { provider: "serpapi", cacheHit: false, resultCount: products.length,
      latencyMs: Date.now() - started, openaiRequests: 0 });
    return { ok: true, provider: "serpapi", products, cacheHit: false, status: products.length ? "ready" : "empty" };
  } catch {
    logger.warn("shopping_fallback_failed");
    return { ...emptyResponse(), status: "unavailable" };
  }
}

export const searchLiveProducts = onCall({ secrets: channel3Secrets, memory: "512MiB", concurrency: 1, timeoutSeconds: 60 },
  tracedHandler(async (request): Promise<SearchLiveProductsResponse> => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Please sign in first.");
    setLogContext({ uidHash: redactUid(uid) });
    setAiConsentUser(uid);
    await assertAiConsent(uid);
    return runShoppingSearch(normalizeShoppingRequest(request.data), uid);
  }),
);

// Free refresh keeps the offer's current destination and attribution.
export const refreshShoppingProduct = onCall({ secrets: channel3Secrets, timeoutSeconds: 30 }, tracedHandler(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Please sign in first.");
  setAiConsentUser(uid);
  await assertAiConsent(uid);
  const normalized = normalizeShoppingRequest({ ...request.data, itemType: "clothing" });
  await assertFunctionRateLimit(uid, "refreshShoppingProduct", RATE_LIMITS.refreshShoppingProduct);
  const selection = request.data?.selectedOptions;
  if (selection !== undefined && (!Array.isArray(selection) || selection.some((s: unknown) => !s || typeof s !== "object" || typeof (s as {name?: unknown}).name !== "string" || typeof (s as {label?: unknown}).label !== "string"))) throw new HttpsError("invalid-argument", "Invalid variant selection.");
  const product = await getChannel3ShoppingProduct(String(request.data?.productId ?? ""), normalized, String(request.data?.merchant ?? ""), selection || []);
  return { product };
}));
