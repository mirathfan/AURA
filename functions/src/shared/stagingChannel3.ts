import { getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { AI_CONSENT_DOCUMENT, isCurrentAiConsent } from "../../../shared/aiConsent";
import { assertActiveInTransaction } from "./accountLifecycle";
import { verifyStagingPrincipal } from "./personalStaging";

function unavailable(): never {
  throw new HttpsError("resource-exhausted", "Shopping is unavailable. You can still style your own closet.");
}

export function catalogCost(url: URL, method: string, body: unknown) {
  if (url.href === "https://ucp.trychannel3.com/mcp" && method === "POST" && typeof body === "string") {
    const rpc = JSON.parse(body);
    const args = rpc?.params?.arguments;
    const catalog = args?.catalog;
    if (rpc?.jsonrpc !== "2.0" || rpc.method !== "tools/call" || !catalog || args.meta !== null ||
      Object.keys(args).some(k => !["meta", "catalog"].includes(k))) unavailable();
    const { urls, ids, query, filters, pagination } = catalog;
    // Anonymous catalog requests cannot bill the token account. Still debit
    // one authorization unit per call, including the exact alias cross-check.
    if (rpc.params.name === "lookup_catalog" && Object.keys(catalog).length === 1 &&
      ((Array.isArray(urls) && urls.length === 1 && /^https:\/\/www\.zara\.com\/us\/en\/[\w-]+\.html\?v1=[1-9]\d{8}$/.test(urls[0])) ||
      (Array.isArray(ids) && ids.length === 2 && typeof ids[0] === "string" && typeof ids[1] === "string" &&
        /^[\w:-]{1,160}\?Size=[a-z0-9.-]{1,32}$/i.test(ids[0]) && ids[0].split("?")[0] === ids[1]))) return 1;
    if (rpc.params.name === "search_catalog" && Object.keys(catalog).length === 3 &&
      typeof query === "string" && query.length <= 500 && JSON.stringify(filters) === JSON.stringify({ website_ids: ["zara.com"] }) &&
      JSON.stringify(pagination) === JSON.stringify({ limit: 30 })) return 1;
    unavailable();
  }
  if (url.origin !== "https://api.trychannel3.com" || url.username || url.password || url.hash) unavailable();
  if (method === "GET" && /^\/v1\/products\/[\w-]+$/.test(url.pathname) && body == null &&
    [...url.searchParams.keys()].every(k => /^(country|currency|language|website_ids|option_.+)$/.test(k))) return 0;
  if (method !== "POST" || url.search || typeof body !== "string" ||
    !["/v1/search", "/v1/image-search", "/v1/lookup"].includes(url.pathname)) unavailable();
  const data = JSON.parse(body);
  if (!data || typeof data !== "object" || Array.isArray(data) ||
    (url.pathname === "/v1/lookup" && data.realtime_fetch !== false) ||
    Object.keys(data).some(k => /segment|sticker|realtime|enrich/i.test(k) && data[k] !== false)) unavailable();
  return 1;
}

export function nextUsage(data: FirebaseFirestore.DocumentData | undefined, kind: unknown, cost: number, now: number) {
  if (!data || data.enabled !== true || data.pricing !== "catalog-v1" ||
    !Number.isSafeInteger(data.expiresMs) || data.expiresMs <= now ||
    (kind !== "qa" && kind !== "personal") || ![0,1].includes(cost)) unavailable();
  const { cap, used, qaUsed } = data;
  if (![cap,used,qaUsed].every(Number.isSafeInteger) || cap > 100 || cap < 1 || used < 0 ||
    qaUsed < 0 || qaUsed > used || used + cost > cap || qaUsed + (kind === "qa" ? cost : 0) > 15) unavailable();
  return { used: used + cost, qaUsed: qaUsed + (kind === "qa" ? cost : 0) };
}

// A dispatched request remains charged against authorization even on a timeout.
// No query, photo, product URL or user identifier is copied into this ledger.
export async function reserveCatalog(owner: string, revision: number, url: URL, init: RequestInit) {
  await verifyStagingPrincipal();
  const key = process.env.CHANNEL3_API_KEY?.trim();
  if (!key || process.env.CHANNEL3_ENABLED !== "true" || process.env.CHANNEL3_USE_API_KEY !== "true" ||
    (url.hostname === "ucp.trychannel3.com" ?
      [...new Headers(init.headers).keys()].some(h => !["content-type", "accept"].includes(h)) :
      new Headers(init.headers).get("x-api-key") !== key)) unavailable();
  const cost = catalogCost(url, init.method ?? "GET", init.body);
  const db = getFirestore();
  const ledger = db.doc("releaseControl/channel310c5");
  const entry = ledger.collection("requests").doc();
  await db.runTransaction(async tx => {
    await assertActiveInTransaction(tx, owner, false);
    const [balance, member, consent, ai] = await tx.getAll(ledger, db.doc("stagingMembers/" + owner),
      db.doc("users/" + owner + "/" + AI_CONSENT_DOCUMENT), db.doc("releaseControl/ai"));
    if (member.get("enabled") !== true || ai.get("enabled") !== true ||
      !isCurrentAiConsent(consent.data()) || consent.get("revision") !== revision) unavailable();
    const now = Date.now();
    const usage = nextUsage(balance.data(), member.get("kind"), cost, now);
    tx.update(ledger, usage);
    tx.create(entry, { cost, at: now, operation: cost ? url.pathname : "detail" });
  });
}
