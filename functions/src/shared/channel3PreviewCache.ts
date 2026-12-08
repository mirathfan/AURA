import { createHash, randomUUID } from "node:crypto";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { assertActiveInTransaction } from "./accountLifecycle";
import { assertAiConsent, currentAiConsentUid } from "./aiConsent";
import { logger } from "./logger";
import type { ProductExtraction } from "./productLinkExtractor";

const COLLECTION = "channel3PreviewCache";
const LEASE_MS = 60_000;
// Temporary metadata only; never downloads/copies image bytes. An expiry is
// enforced on every read and the scheduled sweeper physically removes records.
export async function shareChannel3Preview(key: string, resolve: () => Promise<ProductExtraction | null>): Promise<ProductExtraction | null> {
  return (await shareChannel3Result(key, resolve)).value;
}

// Search stores stable IDs here, never durable product/offer snapshots.
export async function shareChannel3Result<T>(key: string, resolve: () => Promise<T | null>, ttlMs = 300_000, readOnly = false, privateScope = false): Promise<{ value: T | null; cacheHit: boolean }> {
  const uid = currentAiConsentUid();
  await assertAiConsent(uid);
  const db = getFirestore();
  const ref = db.collection(privateScope ? `users/${uid}/visualSearchCache` : COLLECTION).doc(createHash("sha256").update(`v1:${key}`).digest("hex"));
  const lease = randomUUID();
  const deadline = Date.now() + 55_000;
  while (Date.now() < deadline) {
    const state = await db.runTransaction(async (tx) => {
      await assertActiveInTransaction(tx, uid);
      const previous = (await tx.get(ref)).data();
      if (previous && previous.expiresAt.toMillis() > Date.now()) {
        if (previous.state === "ready") return { kind: "hit" as const, value: JSON.parse(previous.resultJson) as T | null };
        return { kind: "wait" as const };
      }
      if (readOnly) return { kind: "empty" as const };
      tx.set(ref, { state: "pending", lease, expiresAt: Timestamp.fromMillis(Date.now() + LEASE_MS) });
      return { kind: "owner" as const };
    });
    if (state.kind === "empty") return { value: null, cacheHit: false };
    if (state.kind === "hit") {
      logger.info("channel3_shared_cache_hit");
      return { value: state.value, cacheHit: true };
    }
    if (state.kind === "wait") {
      await new Promise((done) => setTimeout(done, 250));
      continue;
    }
    let value: T | null = null;
    try {
      value = await resolve();
      return { value, cacheHit: false };
    } finally {
      await db.runTransaction(async (tx) => {
        await assertActiveInTransaction(tx, uid);
        const current = await tx.get(ref);
        if (current.get("lease") !== lease) return;
        tx.set(ref, { state: "ready", resultJson: JSON.stringify(value),
          expiresAt: Timestamp.fromMillis(Date.now() + (value ? ttlMs : 30_000)) });
      });
    }
  }
  logger.info("channel3_shared_cache_wait_timeout");
  return { value: null, cacheHit: true }; // Never race another worker with a second paid request.
}

export async function purgeExpiredChannel3Previews() {
  const db = getFirestore();
  const batches = await Promise.all([db.collection(COLLECTION), db.collectionGroup("visualSearchCache")].map(query => query.where("expiresAt", "<=", Timestamp.now()).limit(500).get()));
  const stale = { docs: batches.flatMap(batch => batch.docs), size: batches.reduce((n, batch) => n + batch.size, 0) };
  // A server-only global cache has no account owner. Conditional deletes keep
  // the sweeper from removing a refreshed lease/result without a user fence.
  await Promise.all(stale.docs.map(async (doc) => {
    try { await doc.ref.delete({ lastUpdateTime: doc.updateTime }); }
    catch (error) { if (![5, 9].includes((error as { code?: number }).code ?? 0)) throw error; }
  }));
  return stale.size;
}
