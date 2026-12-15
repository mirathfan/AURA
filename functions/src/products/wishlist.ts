import { normalizePurchase } from "../../../shared/wardrobeFinancial";
import { createHash } from "node:crypto";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  assertActiveInTransaction,
  assertAccountActive,
} from "../shared/accountLifecycle";
import {
  assertFunctionRateLimit,
  minuteLimit,
  dayLimit,
} from "../shared/rateLimit";
import { tracedHandler } from "../shared/logger";
import {
  applyWishlistObservation,
  createWishlistItem,
  normalizeWishlistIdentity,
  safeWishlistUrl,
  updateWishlistPreferences,
  validMinor,
  wishlistIdentityKey,
  wishlistSize,
  type WishlistEvent,
  type WishlistItem,
  type WishlistMetadata,
  type WishlistObservation,
} from "../../../shared/wishlist";
import { monitorPriority } from "../../../shared/wishlistMonitoring";
import { minorToMoney } from "../../../shared/stylistShopping";

export const wishlistHash = (value: string) =>
  createHash("sha256").update(value).digest("hex").slice(0, 40);
const object = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const string = (v: unknown, max = 160) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const itemRef = (uid: string, id: string) =>
  getFirestore().doc(`users/${uid}/wishlist/${id}`);
export function wishlistFixtureRights(): boolean {
  return (
    process.env.FUNCTIONS_EMULATOR === "true" &&
    process.env.WISHLIST_FIXTURES === "true"
  );
}
// Explicit legal review is required before retaining provider history. Images remain forbidden.
export function wishlistHistoryRights(): boolean {
  return (
    wishlistFixtureRights() ||
    process.env.WISHLIST_HISTORY_RIGHTS_CONFIRMED === "true"
  );
}
function permittedMetadata(raw: unknown): WishlistMetadata | null {
  if (!wishlistFixtureRights()) return null;
  const m = object(raw);
  const image = string(m.imageUrl, 2048);
  return {
    name: string(m.name || m.title),
    brand: string(m.brand),
    category: string(m.category),
    colors: Array.isArray(m.colors)
      ? m.colors.slice(0, 8).map((x) => string(x, 60))
      : [],
    // Local authorized fixtures only. No caller can opt a provider photo into retention.
    imageUrl:
      /^http:\/\/(127\.0\.0\.1|localhost):18088\/aura-fixture-[\w-]+\.png$/.test(
        image,
      )
        ? image
        : null,
    imageRetentionAllowed: false,
    merchantReference: string(m.merchantReference) || null,
  };
}
function assertId(id: string) {
  if (!/^[a-f0-9]{40}$/.test(id))
    throw new HttpsError("invalid-argument", "Invalid wishlist item.");
}
async function migrateLegacy(uid: string) {
  const db = getFirestore();
  const stateRef = db.doc(`users/${uid}/wishlistState/migration`);
  const state = (await stateRef.get()).data();
  if (state?.complete) return { complete: true };
  let query = db
    .collection(`users/${uid}/shoppingRecommendationFeedback`)
    .orderBy("createdAt", "desc")
    .orderBy("__name__", "desc")
    .limit(100);
  if (state?.cursorId) {
    const cursor = await db
      .doc(`users/${uid}/shoppingRecommendationFeedback/${state.cursorId}`)
      .get();
    if (cursor.exists) query = query.startAfter(cursor);
  }
  const rows = await query.get();
  await db.runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const currentState = (await tx.get(stateRef)).data();
    if (currentState?.cursorId !== state?.cursorId || currentState?.complete)
      return;
    const chosen = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
    for (const row of rows.docs) {
      const d = row.data();
      if (
        ["saved", "purchased", "dismissed", "unsaved"].includes(d.action) &&
        typeof d.productId === "string" &&
        d.productId.length <= 160 &&
        !d.productId.includes("/") &&
        ![...d.productId].some((c) => c.charCodeAt(0) < 32) &&
        (!d.userId || d.userId === uid) &&
        !chosen.has(d.productId)
      )
        chosen.set(d.productId, row);
    }
    const plans = [...chosen].map(([surfaceId, row]) => ({
      surfaceId,
      row,
      ref: itemRef(uid, wishlistHash(`legacy:${surfaceId}`)),
    }));
    const existing = plans.length
      ? await tx.getAll(...plans.map((p) => p.ref))
      : [];
    const canonicalSurfaces = new Set<string>();
    for (let start = 0; start < plans.length; start += 30) {
      const canonical = await tx.get(
        db.collection(`users/${uid}/wishlist`).where(
          "surfaceProductId",
          "in",
          plans.slice(start, start + 30).map((p) => p.surfaceId),
        ),
      );
      canonical.docs
        .filter((d) => !d.get("legacy"))
        .forEach((d) => canonicalSurfaces.add(d.get("surfaceProductId")));
    }
    plans.forEach((plan, index) => {
      if (existing[index].exists || canonicalSurfaces.has(plan.surfaceId))
        return;
      const d = plan.row.data();
      const snap = object(d.productSnapshot);
      const provider = /channel3/i.test(String(snap.source || plan.surfaceId))
        ? "channel3"
        : "bookmark";
      let identity;
      try {
        identity = normalizeWishlistIdentity({
          provider,
          productId:
            string(snap.providerProductId) ||
            plan.surfaceId.replace(/^channel3-/, ""),
          merchant: string(snap.retailer) || "unknown",
          country: /^[A-Z]{2}$/.test(String(snap.country))
            ? snap.country
            : "ZZ",
          currency: /^[A-Z]{3}$/.test(String(snap.currency))
            ? snap.currency
            : "XXX",
        });
      } catch {
        return;
      }
      const at = d.createdAt?.toMillis?.() || Date.now();
      const item = createWishlistItem({
        id: plan.ref.id,
        ownerId: uid,
        identity,
        surfaceProductId: plan.surfaceId,
        now: at,
      });
      item.status = ["dismissed", "unsaved"].includes(d.action)
        ? "removed"
        : d.action === "purchased"
          ? "purchased"
          : "saved";
      tx.set(plan.ref, {
        ...item,
        legacy: true,
        legacyFeedbackId: plan.row.id,
      });
    });
    tx.set(stateRef, {
      version: 1,
      cursorId: rows.docs.at(-1)?.id || state?.cursorId || null,
      complete: rows.size < 100,
    });
  });
  return { complete: rows.size < 100 };
}
export async function mutateWishlist(
  uid: string,
  raw: unknown,
): Promise<Record<string, unknown>> {
  const data = object(raw);
  const op = string(data.op);
  const now = Date.now();
  await assertAccountActive(uid);
  if (op === "migrate") return migrateLegacy(uid);
  if (op === "save") {
    const identity = normalizeWishlistIdentity(data.identity);
    const key = wishlistIdentityKey(identity);
    const id = wishlistHash(key);
    const ref = itemRef(uid, id);
    const metadata = permittedMetadata(data.metadata);
    return getFirestore().runTransaction(async (tx) => {
      await assertActiveInTransaction(tx, uid, false);
      const existing = (await tx.get(ref)).data() as WishlistItem | undefined;
      const legacy = await tx.get(
        getFirestore()
          .collection(`users/${uid}/wishlist`)
          .where("surfaceProductId", "==", string(data.surfaceProductId))
          .limit(30),
      );
      if (existing && existing.status !== "removed") return { item: existing };
      const item = createWishlistItem({
        id,
        ownerId: uid,
        identity,
        surfaceProductId: string(data.surfaceProductId) || identity.productId,
        now,
        name: string(data.name) || existing?.bookmark.name,
        url:
          string(data.originalMerchantUrl, 2048) ||
          existing?.bookmark.originalMerchantUrl ||
          undefined,
        metadata,
        permitted: wishlistHistoryRights(),
      });
      if (existing) {
        item.bookmark.notes = existing.bookmark.notes;
        item.targetMinor = existing.targetMinor;
        item.purchase = existing.purchase;
        item.ownedItemId = existing.ownedItemId;
        if (item.purchase)
          item.status = item.ownedItemId ? "imported" : "purchased";
      }
      tx.set(ref, item);
      tx.create(
        getFirestore()
          .collection(`users/${uid}/shoppingRecommendationFeedback`)
          .doc(),
        {
          userId: uid,
          productId: item.surfaceProductId,
          action: "saved",
          createdAt: Timestamp.fromMillis(now),
          sourceSurface: "item",
        },
      );
      for (const old of legacy.docs)
        if (old.id !== id && old.data().legacy)
          tx.update(old.ref, {
            status: "removed",
            migratedTo: id,
            updatedAt: now,
            "alerts.enabled": false,
          });
      return { item };
    });
  }
  if (op === "readEvent") {
    const eventId = string(data.id);
    assertId(eventId);
    await getFirestore().runTransaction(async (tx) => {
      await assertActiveInTransaction(tx, uid, false);
      const ref = getFirestore().doc(`users/${uid}/wishlistEvents/${eventId}`);
      if ((await tx.get(ref)).exists) tx.update(ref, { read: true });
    });
    return { ok: true };
  }
  const id = string(data.id);
  assertId(id);
  const ref = itemRef(uid, id);
  return getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const record = await tx.get(ref);
    const item = record.data() as WishlistItem | undefined;
    if (item?.ownerId === uid && item.status === "removed" && op === "remove")
      return { ok: true };
    if (!item || item.ownerId !== uid || item.status === "removed")
      throw new HttpsError(
        "not-found",
        "This saved product is no longer available.",
      );
    if (op === "remove") {
      const otherVariants = await tx.get(
        getFirestore()
          .collection(`users/${uid}/wishlist`)
          .where("surfaceProductId", "==", item.surfaceProductId)
          .limit(100),
      );
      if (
        !otherVariants.docs.some(
          (d) => d.id !== id && d.get("status") !== "removed",
        )
      )
        tx.create(
          getFirestore()
            .collection(`users/${uid}/shoppingRecommendationFeedback`)
            .doc(),
          {
            userId: uid,
            productId: item.surfaceProductId,
            action: "unsaved",
            createdAt: Timestamp.fromMillis(now),
            sourceSurface: "item",
          },
        );
      tx.update(ref, {
        status: "removed",
        updatedAt: now,
        alerts: { ...item.alerts, enabled: false },
        history: [],
        latest: null,
        metadata: null,
      });
      // Queued deliveries always re-read this state. No provider subscription survives removal.
      tx.delete(
        getFirestore().doc(
          `wishlistMonitors/${wishlistHash(item.identityKey)}/subscribers/${uid}-${id}`,
        ),
      );
      return { ok: true };
    }
    if (op === "edit") {
      const updated = updateWishlistPreferences(
        item,
        {
          ...(data.targetMinor !== undefined
            ? { targetMinor: data.targetMinor as number | null }
            : {}),
          ...(data.alerts !== undefined ? { alerts: object(data.alerts) } : {}),
          ...(typeof data.notes === "string" ? { notes: data.notes } : {}),
          ...(typeof data.name === "string" ? { name: data.name } : {}),
        },
        now,
      );
      const monitor = getFirestore().doc(
        `wishlistMonitors/${wishlistHash(item.identityKey)}`,
      );
      const existingMonitor = await tx.get(monitor);
      tx.set(ref, updated);
      if (
        updated.status === "saved" &&
        updated.alerts.enabled &&
        updated.retention === "permitted"
      ) {
        if (!existingMonitor.exists)
          tx.set(monitor, {
            key: monitor.id,
            identity: item.identity,
            nextAt: now,
            leaseUntil: 0,
            leaseOwner: null,
            failures: 0,
            circuitUntil: 0,
            lastSuccess: null,
            priority: monitorPriority(updated, now),
          });
        else
          tx.update(monitor, {
            priority: Math.max(
              existingMonitor.get("priority") || 0,
              monitorPriority(updated, now),
            ),
          });
      }
      const sub = getFirestore().doc(
        `wishlistMonitors/${wishlistHash(item.identityKey)}/subscribers/${uid}-${id}`,
      );
      if (
        updated.status === "saved" &&
        updated.alerts.enabled &&
        updated.retention === "permitted"
      )
        tx.set(sub, { ownerId: uid, itemId: id });
      else tx.delete(sub);
      return { item: updated };
    }
    if (op === "variant") {
      const identity = wishlistSelectionWithSize(item, string(data.size, 40));
      const identityKey = wishlistIdentityKey(identity);
      const nextId = wishlistHash(identityKey);
      const nextRef = itemRef(uid, nextId);
      const existing = (await tx.get(nextRef)).data() as
        WishlistItem | undefined;
      if (existing && existing.status !== "removed") return { item: existing };
      const next = createWishlistItem({
        id: nextId,
        ownerId: uid,
        identity,
        surfaceProductId: item.surfaceProductId,
        now,
        name: item.bookmark.name,
        url: item.bookmark.originalMerchantUrl || undefined,
        metadata: item.metadata,
        permitted: item.retention === "permitted" && wishlistHistoryRights(),
      });
      next.bookmark.notes = item.bookmark.notes;
      tx.set(nextRef, next);
      return { item: next };
    }
    if (op === "purchase") {
      if (item.purchase) return { item };
      const p = object(data.purchase);
      const date = string(p.date, 10);
      const currency = string(p.currency, 3).toUpperCase();
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        date > new Date(now + 86400000).toISOString().slice(0, 10) ||
        !/^[A-Z]{3}$/.test(currency) ||
        (p.amountMinor !== null && !validMinor(p.amountMinor))
      )
        throw new HttpsError(
          "invalid-argument",
          "Review the purchase date and actual amount paid.",
        );
      const updated: WishlistItem = {
        ...item,
        status: "purchased",
        updatedAt: now,
        alerts: { ...item.alerts, enabled: false },
        purchase: {
          confirmedAt: now,
          date,
          currency,
          amountMinor: p.amountMinor as number | null,
          retailer: string(p.retailer),
          size: string(p.size) || item.preferredSize,
          variant: string(p.variant),
          importId: `wishlist-${id}`,
        },
      };
      const purchase = updated.purchase!;
      const confirmed = normalizePurchase({ acquisition: "purchased", confirmation: purchase.amountMinor === null ? "unknown" : "confirmed", amountMinor: purchase.amountMinor, currency: purchase.currency, purchaseDate: purchase.date, retailer: purchase.retailer }, null, {
        ownerId: uid, itemId: purchase.importId, name: item.bookmark.name || item.metadata?.name || "Purchased item", category: item.metadata?.category || "unknown", brand: item.metadata?.brand || "Unknown brand", now, today: new Date(now + 86400000).toISOString().slice(0, 10), source: "wishlist_confirmed", wishlistItemId: id,
      });
      tx.set(getFirestore().doc(`users/${uid}/purchases/${purchase.importId}`), confirmed);
      tx.set(ref, updated);
      tx.delete(
        getFirestore().doc(
          `wishlistMonitors/${wishlistHash(item.identityKey)}/subscribers/${uid}-${id}`,
        ),
      );
      return { item: updated };
    }
    if (op === "linkOwned") {
      if (!item.purchase)
        throw new HttpsError(
          "failed-precondition",
          "Confirm the purchase first.",
        );
      const ownedId = string(data.ownedItemId);
      if (ownedId !== item.purchase.importId)
        throw new HttpsError("invalid-argument", "Invalid import identity.");
      const owned = await tx.get(
        getFirestore().doc(`users/${uid}/items/${ownedId}`),
      );
      if (
        !owned.exists ||
        owned.get("userId") !== uid ||
        owned.get("wishlistItemId") !== id ||
        owned.get("isDraft") !== false ||
        owned.get("deletedAt") ||
        ["deleted", "deleting"].includes(owned.get("itemLifecycleStatus"))
      )
        throw new HttpsError(
          "failed-precondition",
          "Finish reviewing and saving the garment first.",
        );
      tx.update(ref, {
        status: "imported",
        ownedItemId: ownedId,
        updatedAt: now,
      });
      return { ok: true };
    }
    if (op === "beginImport") {
      if (!item.purchase)
        throw new HttpsError(
          "failed-precondition",
          "Confirm your purchase before adding a garment.",
        );
      const ownedId = item.purchase.importId;
      const ownedRef = getFirestore().doc(`users/${uid}/items/${ownedId}`);
      const [owned, fence] = await tx.getAll(
        ownedRef,
        getFirestore().doc(`users/${uid}/itemDeletionJobs/${ownedId}`),
      );
      if (
        fence.exists ||
        owned.get("deletedAt") ||
        ["deleted", "deleting"].includes(owned.get("itemLifecycleStatus"))
      )
        throw new HttpsError(
          "failed-precondition",
          "This imported garment was deleted. Keep the purchase record or add a new garment separately.",
        );
      if (
        owned.exists &&
        owned.get("userId") === uid &&
        owned.get("wishlistItemId") === id &&
        owned.data()?.isDraft === false
      ) {
        tx.update(ref, {
          status: "imported",
          ownedItemId: ownedId,
          updatedAt: now,
        });
        return { ownedItemId: ownedId, imported: true };
      }
      if (!owned.exists) {
        const category = String(item.metadata?.category || "").toLowerCase();
        const storedCategory = /shoe|footwear/.test(category)
          ? "FOOTWEAR"
          : /bottom|trouser|pant/.test(category)
            ? "BOTTOM"
            : /outer|jacket|coat/.test(category)
              ? "OUTERWEAR"
              : /dress|one_piece/.test(category)
                ? "ONE_PIECE"
                : /accessor/.test(category)
                  ? "ACCESSORY"
                  : "TOP";
        tx.set(ownedRef, {
          userId: uid,
          name: item.bookmark.name || item.metadata?.name || "Purchased item",
          brand: item.metadata?.brand || "",
          category: storedCategory.toLowerCase(),
          subCategory: "",
          colors: item.metadata?.colors || [],
          size: item.purchase.size,
          notes: item.bookmark.notes,
          purchaseDate: item.purchase.date,
          priceAmount:
            item.purchase.amountMinor === null
              ? null
              : minorToMoney(item.purchase.amountMinor, item.purchase.currency),
          priceCurrency: item.purchase.currency,
          priceSource: "manual",
          retailer: item.purchase.retailer,
          sourceUrl: item.bookmark.originalMerchantUrl,
          wishlistItemId: item.id,
          purchaseProductReference: {
            provider:
              item.identity.provider === "bookmark"
                ? "serpapi"
                : item.identity.provider,
            productId: item.identity.productId,
            merchant: item.identity.merchant,
            currency: item.identity.currency,
            country: item.identity.country,
          },
          isDraft: true,
          draftState: "awaiting_confirmation",
          itemLifecycleStatus: "needs_confirmation",
          status: "AVAILABLE",
          createdAt: now,
          updatedAt: now,
        });
      }
      return { ownedItemId: ownedId, imported: false };
    }
    throw new HttpsError("invalid-argument", "Unknown wishlist action.");
  });
}
export const wishlistAction = onCall(
  { timeoutSeconds: 30 },
  tracedHandler(async (request) => {
    const uid = request.auth?.uid;
    if (!uid)
      throw new HttpsError("unauthenticated", "Sign in to use your wishlist.");
    await assertFunctionRateLimit(uid, "wishlistAction", [
      minuteLimit(90),
      dayLimit(2000),
    ]);
    try {
      return await mutateWishlist(uid, request.data);
    } catch (e) {
      if (e instanceof HttpsError) throw e;
      throw new HttpsError(
        "invalid-argument",
        e instanceof Error && /Invalid|Incomplete|Percentage/.test(e.message)
          ? e.message
          : "Unable to update your wishlist.",
      );
    }
  }),
);

/** Trusted worker boundary, never exported as a callable. Clients cannot submit observations. */
export async function recordWishlistObservation(
  uid: string,
  id: string,
  observation: WishlistObservation,
  now = Date.now(),
): Promise<WishlistEvent[]> {
  assertId(id);
  if (
    !wishlistHistoryRights() ||
    (observation.source === "fixture" && !wishlistFixtureRights())
  )
    return [];
  return getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const ref = itemRef(uid, id);
    const item = (await tx.get(ref)).data() as WishlistItem | undefined;
    const settings = (await tx.get(getFirestore().doc(`users/${uid}`))).data()
      ?.profilePreferences?.notifications;
    if (!item || item.ownerId !== uid) return [];
    const result = applyWishlistObservation(item, observation, now);
    if (result.item === item) return [];
    tx.set(ref, result.item);
    const events = result.events.filter(
      (e) =>
        settings?.shoppingEnabled !== false &&
        (e.type === "target"
          ? settings?.shoppingTargets !== false
          : e.type.includes("restock")
            ? settings?.shoppingRestocks !== false
            : settings?.shoppingPriceDrops !== false),
    );
    for (const event of events) {
      const eventId = wishlistHash(event.id);
      tx.create(getFirestore().doc(`users/${uid}/wishlistEvents/${eventId}`), {
        ...event,
        id: eventId,
      });
    }
    return events;
  });
}

export function wishlistSelectionWithSize(item: WishlistItem, size: string) {
  return normalizeWishlistIdentity({
    ...item.identity,
    selection: [
      ...item.identity.selection.filter(
        (s) => !/^(size|shoe size|waist)$/.test(s.name),
      ),
      ...(size.trim() ? [{ name: "size", label: size }] : []),
    ],
  });
}
export { safeWishlistUrl, wishlistSize };
