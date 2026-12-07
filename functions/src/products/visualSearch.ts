import { createHash } from "node:crypto";
import sharp from "sharp";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { assertAiConsent, setAiConsentUser } from "../shared/aiConsent";
import { channel3Secrets } from "../shared/channel3";
import { shareChannel3Result } from "../shared/channel3PreviewCache";
import { assertFunctionRateLimit, RATE_LIMITS } from "../shared/rateLimit";
import { logger, tracedHandler } from "../shared/logger";
import { getChannel3ShoppingProduct, normalizeChannel3ShoppingProduct, requestChannel3Json } from "./channel3Provider";
import { matchesVisualIntent, parseVisualIntent, VISUAL_SHARING_VERSION } from "../../../shared/visualSearch";
import type { VisualSearchInput, VisualSearchIntent, VisualSearchResult } from "../../../shared/visualSearch";
import type { NormalizedSearchRequest, ProductOption } from "./types";

export async function prepareVisualImage(value: unknown): Promise<Buffer> {
  if (typeof value !== "string" || value.length > 2796204 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new HttpsError("invalid-argument", "Choose a JPEG, PNG or WebP photo under 2 MB.");
  const bytes = Buffer.from(value, "base64");
  if (!bytes.length || bytes.length > 2 * 1024 * 1024 || bytes.toString("base64") !== value) throw new HttpsError("invalid-argument", "This image is invalid.");
  try {
    const image = sharp(bytes, { limitInputPixels: 16_000_000, animated: false });
    const meta = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "") || !meta.width || !meta.height || meta.width < 32 || meta.height < 32 || (meta.pages ?? 1) > 1) throw new Error();
    // Re-encoding strips EXIF/GPS/other metadata. No image is written to disk or Storage.
    return await image.rotate().resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toBuffer();
  } catch { throw new HttpsError("invalid-argument", "This photo cannot be read. Choose another image."); }
}
export function visualCacheIdentity(uid: string, revision: number, bytes: Buffer, intent: VisualSearchIntent) {
  return createHash("sha256").update(uid).update(String(revision)).update(bytes).update(JSON.stringify(intent)).digest("hex");
}
export function visualProviderBody(bytes: Buffer, intent: VisualSearchIntent) {
  const query = [intent.instruction, intent.brand && `brand ${intent.brand}`, intent.color && `${intent.color}`,
    ...intent.excludeBrands.map(brand => `exclude ${brand}`)].filter(Boolean).join(" ").slice(0, 400);
  return { path: query ? "/v1/search" : "/v1/image-search", body: {
    base64_image: bytes.toString("base64"), limit: 12, ...(query ? { query } : {}),
    filters: { availability: ["InStock"], conditions: ["new"], ...(intent.maxPrice !== undefined ? { price: { max_price: intent.maxPrice } } : {}) },
    config: { country: intent.country, currency: intent.currency, language: "en", ...(query ? { mode: "default" } : {}) },
  } };
}
export async function runVisualSearch(raw: Partial<VisualSearchInput>, uid: string): Promise<VisualSearchResult> {
  if (process.env.CHANNEL3_VISUAL_SEARCH_ENABLED !== "true") throw new HttpsError("unavailable", "Photo search is temporarily unavailable.");
  if (raw.sharingVersion !== VISUAL_SHARING_VERSION) throw new HttpsError("failed-precondition", "Confirm sharing this selected image before searching.");
  const consent = await assertAiConsent(uid);
  const intent = parseVisualIntent(raw);
  const bytes = await prepareVisualImage(raw.base64Image);
  const key = visualCacheIdentity(uid, consent.revision, bytes, intent);
  const normalized: NormalizedSearchRequest = { itemType: "clothing", query: "", category: undefined, styleTags: [], preferredColors: [],
    priceTiers: ["budget","mid","premium"], genderPresentation: "unisex", maxResults: 12, country: intent.country, currency: intent.currency,
    language: "en", preferredBrands: [], maxPrice: intent.maxPrice, condition: "new" };
  const started = Date.now();
  let fresh: ProductOption[] | undefined;
  try {
    const shared = await shareChannel3Result<{ ids: string[] }>(`visual-v1:${key}`, async () => {
      await assertFunctionRateLimit(uid, "productSearch", RATE_LIMITS.productSearch);
      const { path, body } = visualProviderBody(bytes, intent);
      const result = await requestChannel3Json(path, "visual", body);
      if (!Array.isArray(result?.products)) throw new Error("channel3_malformed");
      fresh = [];
      for (let i = 0; i < Math.min(result.products.length, 12); i += 4) {
        const batch = await Promise.all(result.products.slice(i, i + 4).map((p: unknown) => normalizeChannel3ShoppingProduct(p, normalized)));
        fresh.push(...batch.filter((p): p is ProductOption => !!p));
      }
      fresh = fresh.filter(p => matchesVisualIntent(p, intent));
      return { ids: [...new Set(fresh.flatMap(p => p.providerProductId ? [p.providerProductId] : []))] };
    }, 300_000, raw.cacheOnly === true, true);
    if (!shared.value && !fresh) throw new Error("cached_failure");
    let products = fresh;
    if (!products) {
      products = [];
      const ids = shared.value?.ids ?? [];
      for (let i = 0; i < ids.length; i += 4) {
        const batch = await Promise.all(ids.slice(i, i + 4).map(id => getChannel3ShoppingProduct(id, normalized)));
        products.push(...batch.filter((product): product is ProductOption => !!product && matchesVisualIntent(product, intent)));
      }
    }
    await assertAiConsent(uid); // Withdrawal/account deletion discards even a cached response.
    const latencyMs = Date.now() - started;
    logger.info("visual_search_completed", { cacheHit: shared.cacheHit, duplicatePrevented: shared.cacheHit, resultCount: products.length, latencyMs, openaiRequests: 0 });
    return { products, cacheHit: shared.cacheHit, status: products.length ? "ready" : "empty", latencyMs };
  } catch (error) {
    logger.warn("visual_search_failed", { latencyMs: Date.now() - started, openaiRequests: 0 });
    if (error instanceof HttpsError) throw error;
    const code = error instanceof Error ? error.message : "";
    throw new HttpsError(/budget|429|402|circuit/.test(code) ? "resource-exhausted" : "unavailable",
      /budget|429|402|circuit/.test(code) ? "Photo search has reached its limit. Try again later." : "Photo search could not finish. Please try again.");
  } finally { bytes.fill(0); }
}
export const searchVisualProducts = onCall({ secrets: channel3Secrets, timeoutSeconds: 60, memory: "512MiB" }, tracedHandler(async request => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Please sign in first.");
  setAiConsentUser(uid);
  return runVisualSearch(request.data ?? {}, uid);
}));
