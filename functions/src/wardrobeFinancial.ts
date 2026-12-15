import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  assertAccountActive,
  assertActiveInTransaction,
} from "./shared/accountLifecycle";
import {
  assertFunctionRateLimit,
  dayLimit,
  minuteLimit,
} from "./shared/rateLimit";
import { tracedHandler } from "./shared/logger";
import {
  commitWardrobeWear,
  mergeLegacyWearDay,
  undoWardrobeWear,
} from "./shared/wardrobeWear";
import {
  calendarDate,
  financialDateKey,
  normalizePurchase,
  type PurchaseRecord,
} from "../../shared/wardrobeFinancial";
import {
  isAnalysisOwnedItem,
  millis,
  record,
} from "../../shared/wardrobeEvidence";

const idOf = (value: unknown) => {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,180}$/.test(value))
    throw new HttpsError("invalid-argument", "Invalid garment or record.");
  return value;
};
const userRef = (uid: string) => getFirestore().doc(`users/${uid}`);
function ownedContext(
  uid: string,
  itemId: string,
  raw: Record<string, unknown>,
  now: number,
  timezone: string,
) {
  return {
    ownerId: uid,
    itemId,
    name: String(raw.name || "Owned garment"),
    category: String(raw.category || "unknown"),
    brand: String(raw.brand || "Unknown brand"),
    now,
    today: financialDateKey(now, timezone),
  };
}
export async function mutateWardrobeFinancial(
  uid: string,
  data: unknown,
  now = Date.now(),
) {
  if (!uid || uid.includes("/"))
    throw new HttpsError(
      "unauthenticated",
      "Sign in to view purchase and wear information.",
    );
  const input = record(data),
    op = input.op;
  await assertAccountActive(uid);
  if (op === "migrate")
    return migrateFinancialPage(
      uid,
      now,
      typeof input.timezone === "string" ? input.timezone : "UTC",
    );
  if (op === "wear")
    return commitWardrobeWear(
      uid,
      {
        itemIds: input.itemIds as string[],
        dateKey: String(input.dateKey || ""),
        at: input.at as number | undefined,
        timezone: typeof input.timezone === "string" ? input.timezone : "UTC",
        actionId: input.actionId as string | undefined,
        source: typeof input.source === "string" ? input.source : "manual",
        title: typeof input.title === "string" ? input.title : undefined,
      },
      now,
    );
  if (op === "undoWear") return undoWardrobeWear(uid, idOf(input.id), now);
  if (op === "undoDay") {
    const day = calendarDate(input.dateKey);
    if (!day)
      throw new HttpsError("invalid-argument", "Choose a recorded day.");
    let daily = await userRef(uid).collection("outfits").doc(day).get();
    if (!daily.get("wearEventId") && daily.get("wornOutfit")) {
      const ids = [
        ...new Set([
          ...(daily.get("itemIds") || []),
          ...Object.values(
            record(daily.get("wornOutfit.itemsByCategory")),
          ).flatMap((v) => (Array.isArray(v) ? v : [v])),
        ]),
      ].filter(
        (id): id is string =>
          typeof id === "string" && /^[a-zA-Z0-9_-]{1,180}$/.test(id),
      );
      for (let n = 0; n < ids.length; n += 50)
        await mergeLegacyWearDay(uid, day, ids.slice(n, n + 50), now);
      daily = await daily.ref.get();
    }
    const id = daily.get("wearEventId");
    if (typeof id !== "string")
      throw new HttpsError(
        "failed-precondition",
        "Open purchase and wear history to restore earlier records before undoing this wear.",
      );
    return undoWardrobeWear(uid, id, now);
  }
  if (op === "settings") {
    if (typeof input.hideMoney !== "boolean")
      throw new HttpsError("invalid-argument", "Invalid privacy preference.");
    return getFirestore().runTransaction(async (tx) => {
      await assertActiveInTransaction(tx, uid, false);
      tx.set(
        userRef(uid).collection("financialState").doc("settings"),
        { hideMoney: input.hideMoney, updatedAt: now },
        { merge: true },
      );
      return { ok: true };
    });
  }
  if (op !== "purchase" && op !== "deletePurchase")
    throw new HttpsError(
      "invalid-argument",
      "Unknown purchase or wear action.",
    );
  const itemId = idOf(input.itemId),
    ref = userRef(uid).collection("purchases").doc(itemId),
    itemRef = userRef(uid).collection("items").doc(itemId);
  return getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const [item, prior, fence, tombstone] = await tx.getAll(
      itemRef,
      ref,
      userRef(uid).collection("itemDeletionJobs").doc(itemId),
      userRef(uid).collection("purchaseDeletions").doc(itemId),
    );
    if (op === "deletePurchase" && tombstone.exists && !prior.exists)
      return { ok: true };
    if (
      !prior.exists &&
      (!item.exists ||
        fence.exists ||
        !isAnalysisOwnedItem({ ...item.data(), id: itemId }, uid))
    )
      throw new HttpsError(
        "not-found",
        "Choose an owned garment or an existing purchase record.",
      );
    if (prior.exists && prior.get("ownerId") !== uid)
      throw new HttpsError("permission-denied", "Purchase record unavailable.");
    if (op === "deletePurchase") {
      const wishlistId =
        prior.get("wishlistItemId") || item.get("wishlistItemId");
      const wishlist =
        typeof wishlistId === "string" && /^[a-f0-9]{40}$/.test(wishlistId)
          ? await tx.get(userRef(uid).collection("wishlist").doc(wishlistId))
          : null;
      tx.delete(ref);
      tx.set(userRef(uid).collection("purchaseDeletions").doc(itemId), {
        deletedAt: now,
      });
      if (item.exists && !fence.exists && item.get("priceSource") === "manual")
        tx.update(itemRef, {
          priceAmount: null,
          price: null,
          purchasePrice: null,
          retailPrice: null,
          estimatedValue: null,
          priceSource: null,
          priceDisplay: null,
          purchaseDate: null,
          updatedAt: now,
        });
      if (wishlist?.exists && wishlist.get("purchase.importId") === itemId)
        tx.update(wishlist.ref, {
          "purchase.amountMinor": null,
          "purchase.date": "",
          "purchase.retailer": "",
          "purchase.confirmedAt": 0,
        });
      return { ok: true };
    }
    const previous = prior.exists ? (prior.data() as PurchaseRecord) : null;
    if (
      input.expectedRevision !== undefined &&
      input.expectedRevision !== (previous?.revision ?? 0)
    )
      throw new HttpsError(
        "aborted",
        "Purchase details changed. Reload before saving your correction.",
      );
    const owned = item.data() || previous || {};
    const next = normalizePurchase(
      input.purchase,
      previous,
      ownedContext(
        uid,
        itemId,
        record(owned),
        now,
        typeof input.timezone === "string" ? input.timezone : "UTC",
      ),
    );
    tx.set(ref, next);
    if (item.exists && !fence.exists && previous?.returned !== next.returned)
      tx.update(itemRef, { financialReturned: next.returned, updatedAt: now });
    tx.delete(userRef(uid).collection("purchaseDeletions").doc(itemId));
    return { ok: true, purchase: next };
  });
}
/** Only the already user-confirmed wishlist record can supply a legacy paid amount. */
export async function migrateConfirmedWishlistPurchase(
  uid: string,
  itemId: string,
  now: number,
) {
  const user = userRef(uid),
    target = user.collection("purchases").doc(itemId);
  await getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const [item, prior, deleted] = await tx.getAll(
      user.collection("items").doc(itemId),
      target,
      user.collection("purchaseDeletions").doc(itemId),
    );
    if (
      !item.exists ||
      prior.exists ||
      deleted.exists ||
      !isAnalysisOwnedItem({ ...item.data(), id: itemId }, uid)
    )
      return;
    const wishlistId = item.get("wishlistItemId");
    if (typeof wishlistId !== "string" || !/^[a-f0-9]{40}$/.test(wishlistId))
      return;
    const saved = await tx.get(user.collection("wishlist").doc(wishlistId)),
      info = saved.get("purchase");
    if (
      !info ||
      saved.get("ownerId") !== uid ||
      info.importId !== itemId ||
      saved.get("ownedItemId") !== itemId ||
      saved.get("status") !== "imported"
    )
      return;
    const next = normalizePurchase(
      {
        acquisition: "purchased",
        confirmation: info.amountMinor === null ? "unknown" : "confirmed",
        amountMinor: info.amountMinor,
        currency: info.currency,
        purchaseDate: info.date,
        retailer: info.retailer,
      },
      null,
      {
        ...ownedContext(uid, itemId, item.data() ?? {}, now, "UTC"),
        source: "wishlist_confirmed",
        wishlistItemId: wishlistId,
      },
    );
    tx.set(target, next);
  });
}
type MigrationState = {
  phase: "outfits" | "wearEvents" | "items" | "complete";
  cursor: string | null;
  startedAt: number;
  complete: boolean;
  timezone: string;
};
/** Small resumable pages, no unbounded history read and no scheduled scan. */
export async function migrateFinancialPage(
  uid: string,
  now = Date.now(),
  timezone = "UTC",
) {
  financialDateKey(now, timezone);
  const user = userRef(uid),
    ref = user.collection("financialState").doc("migration");
  const initial = await getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const snap = await tx.get(ref);
    if (snap.exists) return snap.data() as MigrationState;
    const state: MigrationState = {
      phase: "outfits",
      cursor: null,
      startedAt: now,
      complete: false,
      timezone,
    };
    tx.set(ref, state);
    return state;
  });
  if (initial.complete) return { complete: true };
  let query = user.collection(initial.phase).orderBy("__name__").limit(25);
  if (initial.cursor) query = query.startAfter(initial.cursor);
  const rows = await query.get();
  for (const row of rows.docs) {
    const d = row.data();
    if (initial.phase === "items") {
      await migrateConfirmedWishlistPurchase(uid, row.id, now);
      const at = millis(d.lastWornAt ?? d.lastWornDate);
      // A last-worn timestamp may duplicate a calendar day in another timezone.
      // Use it only when there is no explicit event history for this item.
      const summary = await user.collection("wearSummaries").doc(row.id).get();
      if (
        !summary.get("count") &&
        at &&
        at < initial.startedAt &&
        isAnalysisOwnedItem({ ...d, id: row.id }, uid)
      )
        await mergeLegacyWearDay(
          uid,
          financialDateKey(at, initial.timezone),
          [row.id],
          now,
        );
      continue;
    }
    if (
      d.version === 1 ||
      d.wearEventId ||
      d.wornOutfit?.wearEventId ||
      d.active === false ||
      d.deletedAt
    )
      continue;
    const worn = initial.phase === "outfits" ? record(d.wornOutfit) : d;
    if (initial.phase === "outfits" && !d.wornOutfit) continue;
    const at = millis(worn.wornAt ?? d.wornAtMs ?? d.wornAt);
    if (at && at >= initial.startedAt) continue;
    const day =
      typeof d.dateKey === "string"
        ? d.dateKey
        : initial.phase === "outfits"
          ? row.id
          : at
            ? financialDateKey(at, "UTC")
            : null;
    if (!day) continue;
    let validDate: string | null;
    try {
      validDate = calendarDate(day);
    } catch {
      continue;
    }
    if (!validDate || validDate > financialDateKey(now, "UTC")) continue;
    const categories = record(worn.itemsByCategory);
    const ids = [
      ...new Set(
        [
          ...(Array.isArray(d.itemIds) ? d.itemIds : []),
          ...Object.values(categories).flatMap((v) =>
            Array.isArray(v) ? v : [v],
          ),
        ].filter(
          (id): id is string =>
            typeof id === "string" && /^[a-zA-Z0-9_-]{1,180}$/.test(id),
        ),
      ),
    ];
    for (let n = 0; n < ids.length; n += 50)
      await mergeLegacyWearDay(uid, validDate, ids.slice(n, n + 50), now);
  }
  return getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const current = (await tx.get(ref)).data() as MigrationState;
    if (current.phase !== initial.phase || current.cursor !== initial.cursor)
      return { complete: current.complete };
    const phase =
      rows.size < 25
        ? initial.phase === "outfits"
          ? "wearEvents"
          : initial.phase === "wearEvents"
            ? "items"
            : "complete"
        : initial.phase;
    const next = {
      ...initial,
      phase,
      cursor:
        phase !== initial.phase ? null : rows.docs[rows.docs.length - 1].id,
      complete: phase === "complete",
    };
    tx.set(ref, next);
    return { complete: next.complete };
  });
}
export const wardrobeFinancialAction = onCall(
  { timeoutSeconds: 60 },
  tracedHandler(async (request) => {
    const uid = request.auth?.uid;
    if (!uid)
      throw new HttpsError(
        "unauthenticated",
        "Sign in to use purchase and wear history.",
      );
    await assertFunctionRateLimit(uid, "wardrobeFinancialAction", [
      minuteLimit(90),
      dayLimit(3000),
    ]);
    try {
      return await mutateWardrobeFinancial(uid, request.data);
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      throw new HttpsError(
        "invalid-argument",
        error instanceof Error &&
          /amount|currency|date|wear|refund|purchase|acquisition|status|target|record|garment/i.test(
            error.message,
          )
          ? error.message
          : "Unable to update purchase or wear information.",
      );
    }
  }),
);
