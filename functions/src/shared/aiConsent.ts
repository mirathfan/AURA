import { reserveCatalog } from "./stagingChannel3";
import { isPersonalStaging } from "./personalStaging";
import { priceStagingRequest, reserveStagingRequest } from "./stagingBudget";
import { checkCatalogDispatch } from "./catalogAuthority";
import { logger as providerLogger } from "firebase-functions";
import { assertActiveInTransaction, assertAccountActive, deletionRef } from "./accountLifecycle";
import { AsyncLocalStorage } from "node:async_hooks";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { AI_CONSENT_DOCUMENT, AI_CONSENT_MESSAGE, AI_CONSENT_REQUIRED, AI_CONSENT_VERSION, isCurrentAiConsent, type AiConsentRecord, type AiConsentStatus } from "../../../shared/aiConsent";

type ConsentScope = { uid?: string; revision?: number };
const scope = new AsyncLocalStorage<ConsentScope>();

// Shared by raw fetch callers and SDK callers, including legacy chat routes.
// This includes reasoning tokens; caller-supplied smaller limits are retained.
const MAX_OPENAI_OUTPUT_TOKENS = 8192;
const PROVIDER_TIMEOUT_MS = 60_000;
function boundedOutputTokens(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? Math.min(value, MAX_OPENAI_OUTPUT_TOKENS) : MAX_OPENAI_OUTPUT_TOKENS;
}

export function runWithAiConsentScope<T>(operation: () => T): T {
  return scope.run({}, operation);
}

// Called only with a verified callable/HTTP UID or a trusted Firestore path UID.
export function setAiConsentUser(uid: string) {
  const current = scope.getStore();
  if (!current) return; // Transport still fails closed without a request scope.
  if (!uid || (current.uid && current.uid !== uid)) throw consentRequired();
  current.uid = uid;
}

export function currentAiConsentUid(): string {
  const uid = scope.getStore()?.uid;
  if (!uid) throw consentRequired();
  return uid;
}

export function consentRequired() {
  return new HttpsError("failed-precondition", AI_CONSENT_MESSAGE, { code: AI_CONSENT_REQUIRED });
}

export function isAiConsentError(error: unknown): boolean {
  const candidate = error as { details?: { code?: string }; cause?: unknown } | null;
  return candidate?.details?.code === AI_CONSENT_REQUIRED ||
    (!!candidate?.cause && candidate.cause !== error && isAiConsentError(candidate.cause));
}

export function aiConsentRef(uid: string) {
  return getFirestore().doc(`users/${uid}/${AI_CONSENT_DOCUMENT}`);
}

export async function assertAiConsent(uid?: string): Promise<AiConsentRecord> {
  const context = scope.getStore();
  const owner = uid ?? context?.uid;
  if (!owner || (context?.uid && context.uid !== owner)) throw consentRequired();
  await assertAccountActive(owner);
  if ((await getFirestore().doc("releaseControl/ai").get()).data()?.enabled === false) {
    throw new HttpsError("unavailable", "AURA AI is temporarily unavailable. Your manual wardrobe and account settings remain available.", { code: "AI_MAINTENANCE" });
  }
  const snapshot = await aiConsentRef(owner).get();
  const record = snapshot.data() as AiConsentRecord | undefined;
  if (!isCurrentAiConsent(record) || !(record?.updatedAt instanceof Timestamp)) throw consentRequired();
  if (context) {
    if (context.revision !== undefined && context.revision !== record.revision) throw consentRequired();
    context.revision = record.revision;
  }
  return record;
}

export async function updateAiConsent(uid: string, input: {
  status?: unknown; policyVersion?: unknown; expectedRevision?: unknown;
}) {
  if (!uid) throw new HttpsError("unauthenticated", "Sign in to manage privacy.");
  const { status, policyVersion, expectedRevision } = input;
  if (!["accepted", "declined", "revoked"].includes(String(status)) || policyVersion !== AI_CONSENT_VERSION) {
    throw new HttpsError("invalid-argument", "Review the current privacy disclosure before choosing.");
  }
  const ref = aiConsentRef(uid);
  return getFirestore().runTransaction(async (transaction) => {
    // Privacy decisions contain no media and must remain available during cleanup.
    await assertActiveInTransaction(transaction, uid, false);
    const previous = await transaction.get(ref);
    const revision = Number(previous.get("revision") ?? 0);
    // A delayed Accept must not undo a newer revocation from another device.
    if (status === "accepted" && expectedRevision !== revision) {
      throw new HttpsError("failed-precondition", "Your privacy choice changed. Review it again.");
    }
    transaction.set(ref, {
      status: status as AiConsentStatus, policyVersion: AI_CONSENT_VERSION,
      revision: revision + 1, updatedAt: FieldValue.serverTimestamp(),
    });
    if (status === "accepted") {
      transaction.create(getFirestore().doc(`users/${uid}/aiConsentJobs/${revision + 1}-start`), {
        revision: revision + 1, cursor: null, completed: false,
      });
    }
    return { status: status as AiConsentStatus, policyVersion: AI_CONSENT_VERSION, revision: revision + 1 };
  });
}

// All external AI/search transmissions, including SDK retries, enter here.
// Watch consent until the response body is consumed; discard/abort on revocation.
export const consentedProviderFetch: typeof fetch = async (input, init) => {
  // Never let a missing fixture fall through to a paid provider, even on a consented account.
  if (process.env.AURA_INTERNAL_STYLIST) {
    throw new HttpsError("failed-precondition", "Internal stylist rehearsal is offline.", { code: "INTERNAL_OFFLINE" });
  }
  const context = scope.getStore();
  if (!context?.uid) throw consentRequired();
  const owner = context.uid;
  const record = await assertAiConsent(owner);
  const recheck = async () => {
    const latest = await assertAiConsent(owner);
    if (latest.revision !== record.revision) throw consentRequired();
  };
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.protocol !== "https:" || !["api.openai.com", "serpapi.com", "api.trychannel3.com", ...(isPersonalStaging() ? ["ucp.trychannel3.com"] : [])].includes(url.hostname)) {
    throw new HttpsError("failed-precondition", "Unapproved AI provider endpoint.");
  }
  const controller = new AbortController();
  const sourceSignal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const abort = () => controller.abort();
  if (sourceSignal?.aborted) controller.abort();
  sourceSignal?.addEventListener("abort", abort, { once: true });
  let denied = false;
  const unsubscribe = aiConsentRef(context.uid).onSnapshot((snapshot) => {
    const current = snapshot.data() as AiConsentRecord | undefined;
    if (!isCurrentAiConsent(current) || !(current?.updatedAt instanceof Timestamp) || current?.revision !== record.revision) {
      denied = true;
      controller.abort();
    }
  }, () => { denied = true; controller.abort(); });
  const unsubscribeDeletion = deletionRef(owner).onSnapshot((snapshot) => {
    if (snapshot.exists) { denied = true; controller.abort(); }
  }, () => { denied = true; controller.abort(); });
  let timedOut = false;
  const cleanup = () => {
    clearTimeout(timeout);
    unsubscribeDeletion();
    unsubscribe();
    sourceSignal?.removeEventListener("abort", abort);
  };
  // Bound the full response lifetime, including slow/stalled streaming bodies.
  // Cleanup also runs if a caller abandons a response without consuming it.
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
    cleanup();
  }, PROVIDER_TIMEOUT_MS);
  const transportError = (error: unknown) => denied ? consentRequired() : timedOut
    ? new HttpsError("deadline-exceeded", "The provider request timed out. Try again.") : error;
  try {
    let body = init?.body;
    // Responses must not retain application state at OpenAI by default.
    if (url.hostname === "api.openai.com" && /\/v1\/(responses|chat\/completions)$/.test(url.pathname) && typeof body === "string") {
      const payload = { ...JSON.parse(body), store: false };
      if (url.pathname.endsWith("/responses")) {
        payload.max_output_tokens = boundedOutputTokens(payload.max_output_tokens);
      } else {
        payload.max_completion_tokens = Math.min(
          boundedOutputTokens(payload.max_completion_tokens), boundedOutputTokens(payload.max_tokens),
        );
        delete payload.max_tokens;
      }
      body = JSON.stringify(payload);
    }
    if (denied || timedOut) throw transportError(new Error("Provider request aborted"));
    let settle: Awaited<ReturnType<typeof reserveStagingRequest>> | undefined;
    if (isPersonalStaging()) {
      if (url.hostname === "api.trychannel3.com" || url.hostname === "ucp.trychannel3.com") {
        await reserveCatalog(owner, record.revision, url, { ...init, body });
      } else {
        if (url.hostname !== "api.openai.com") throw new HttpsError("failed-precondition","Unsupported staging provider.");
        settle = await reserveStagingRequest(owner, priceStagingRequest(url,body), record.revision);
      }
      await recheck();
    }
    if (url.hostname === "api.openai.com") providerLogger.info("openai_request", { requests: 1 });
    if (url.hostname !== "api.openai.com") await checkCatalogDispatch(owner);
    const response = await fetch(input, { ...init, body, signal: controller.signal, redirect: "error" });
    if (denied) throw consentRequired();
    if (!response.body) { await recheck(); cleanup(); return response; }
    const reader = response.body.getReader();
    const capture: Buffer[] = [];
    let captureSize = 0;
    const reconcile = async () => {
      if (!settle || !response.ok || captureSize > 2_000_000) return;
      try {
        const raw = Buffer.concat(capture).toString("utf8");
        if (response.headers.get("content-type")?.includes("text/event-stream")) {
          for (const line of raw.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const json=line.slice(5).trim(); if (!json || json==="[DONE]") continue;
            const event=JSON.parse(json); if (event.type==="response.completed") await settle(event.response);
          }
        } else await settle(JSON.parse(raw));
      } catch { /* Unknown or incomplete usage keeps the full durable reservation. */ }
    };
    const guardedBody = new ReadableStream<Uint8Array>({
      async pull(stream) {
        try {
          const next = await reader.read();
          if (denied || timedOut) throw transportError(new Error("Provider response aborted"));
          if (next.done) {
            await recheck();
            await reconcile();
            cleanup();
            stream.close();
          } else {
            if (settle) { captureSize+=next.value.length; if (captureSize<=2_000_000) capture.push(Buffer.from(next.value)); else capture.length=0; }
            stream.enqueue(next.value);
          }
        } catch (error) {
          cleanup();
          controller.abort();
          void reader.cancel().catch(() => undefined);
          stream.error(transportError(error));
        }
      },
      async cancel() { cleanup(); controller.abort(); await reader.cancel(); },
    });
    return new Response(guardedBody, { status: response.status, statusText: response.statusText, headers: response.headers });
  } catch (error) {
    cleanup();
    controller.abort();
    throw transportError(error);
  }
};
