import { assertActiveInTransaction } from "./accountLifecycle";
import { currentAiConsentUid, assertAiConsent } from "./aiConsent";
import { getFirestore } from "firebase-admin/firestore";

function limit(name: string, fallback: number, maximum: number) {
  const n = Number(process.env[name] ?? fallback);
  return Number.isSafeInteger(n) && n >= 0 ? Math.min(n, maximum) : fallback;
}
// Global reservations fail closed. A reservation counts even when upstream fails:
// never retry a possibly billable POST automatically. No URLs or user IDs stored.
export async function reserveChannel3Request(operation: "lookup" | "catalog" | "search" | "detail" | "visual" = "lookup"): Promise<boolean> {
  const uid = currentAiConsentUid();
  await assertAiConsent(uid);
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  const ref = getFirestore().doc(`providerUsage/channel3-${day}`);
  return getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid);
    const data = (await tx.get(ref)).data() ?? {};
    const minute = Math.floor(now / 60000);
    const minuteRequests = data.minute === minute ? Number(data.minuteRequests ?? 0) : 0;
    const requests = Number(data.requests ?? 0);
    const second = Math.floor(now / 1000);
    const secondRequests = data.second === second ? Number(data.secondRequests ?? 0) : 0;
    const lookupSecondRequests = data.second === second ? Number(data.lookupSecondRequests ?? 0) : 0;
    // Existing ledgers already include catalog traffic in requests. Subtract
    // only recorded catalog calls when the separate allowance is configured.
    const requestLimit = limit("CHANNEL3_DAILY_REQUEST_LIMIT", 100, 10000);
    const catalogLimit = limit("CHANNEL3_DAILY_CATALOG_LIMIT", 0, 10000);
    const usedCatalog = Math.min(requests, Number(data.catalogRequests ?? 0));
    const exhausted = catalogLimit && operation === "catalog"
      ? usedCatalog >= catalogLimit
      : requests - (catalogLimit ? usedCatalog : 0) >= requestLimit;
    if (!requestLimit || exhausted || (operation === "lookup" && lookupSecondRequests >= 5) || secondRequests >= 10 ||
        minuteRequests >= limit("CHANNEL3_REQUESTS_PER_MINUTE", 20, 100)) return false;
    const catalogRequests = Number(data.catalogRequests ?? 0) + (operation === "catalog" ? 1 : 0);
    const lookupRequests = Number(data.lookupRequests ?? data.requests ?? 0) + (operation === "lookup" ? 1 : 0);
    const searchRequests = Number(data.searchRequests ?? 0) + (operation === "search" ? 1 : 0);
    const detailRequests = Number(data.detailRequests ?? 0) + (operation === "detail" ? 1 : 0);
    const visualRequests = Number(data.visualRequests ?? 0) + (operation === "visual" ? 1 : 0);
    if (operation === "visual" && visualRequests > limit("CHANNEL3_VISUAL_DAILY_CREDIT_LIMIT", 20, 1000)) return false;
    const credits = lookupRequests + searchRequests + visualRequests;
    if (operation !== "detail" && credits > limit("CHANNEL3_DAILY_CREDIT_LIMIT", 100, 10000)) return false;
    tx.set(ref, { requests: requests + 1, second, secondRequests: secondRequests + 1, lookupSecondRequests: lookupSecondRequests + (operation === "lookup" ? 1 : 0), minute, minuteRequests: minuteRequests + 1,
      lookupRequests, catalogRequests, searchRequests, detailRequests, visualRequests, estimatedCreditsReserved: credits, updatedAt: now });
    return true;
  });
}
