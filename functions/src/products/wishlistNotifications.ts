import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { assertActiveInTransaction } from "../shared/accountLifecycle";
import {
  assertFunctionRateLimit,
  minuteLimit,
  dayLimit,
} from "../shared/rateLimit";
import { tracedHandler } from "../shared/logger";
import { wishlistHash, wishlistFixtureRights } from "./wishlist";
import {
  wishlistEventMessage,
  verifiedWishlistObservation,
  type WishlistEvent,
  type WishlistItem,
} from "../../../shared/wishlist";

export function wishlistPushEligible(
  item: WishlistItem | undefined,
  event: WishlistEvent,
  settings: Record<string, unknown>,
  device: { active?: boolean; expiresAt?: number; ownerId?: string },
  uid: string,
  now: number,
): boolean {
  if (
    !item?.latest ||
    !verifiedWishlistObservation(item, item.latest, now) ||
    event.itemId !== item.id ||
    event.currency !== item.identity.currency
  )
    return false;
  const current = item.latest.priceMinor;
  const condition =
    event.type === "restock"
      ? item.latest.stock === "available"
      : event.type === "size_restock"
        ? !!item.preferredSize &&
          item.latest.selectedSize === item.preferredSize &&
          item.latest.sizeStock === "available"
        : current !== null &&
          current === event.currentMinor &&
          (event.type === "target"
            ? item.targetMinor !== null && current <= item.targetMinor
            : event.type === "percentage"
              ? item.priceAtSaveMinor !== null &&
                item.alerts.percent !== null &&
                (item.priceAtSaveMinor - current) * 100 >=
                  item.priceAtSaveMinor * item.alerts.percent
              : event.previousMinor !== null && current < event.previousMinor);
  if (!condition) return false;
  const selectedType =
    item &&
    (event.type === "target"
      ? item.alerts.target
      : event.type === "price_drop"
        ? item.alerts.priceDrop
        : event.type === "percentage"
          ? item.alerts.percent !== null
          : event.type === "size_restock"
            ? item.alerts.sizeRestock
            : item.alerts.restock);
  return (
    !!selectedType &&
    !!item &&
    item.ownerId === uid &&
    item.status === "saved" &&
    item.alerts.enabled &&
    item.alerts.snoozedUntil <= now &&
    event.delivery === "pending" &&
    now - event.at <= 900000 &&
    now >= event.at &&
    device.ownerId === uid &&
    device.active === true &&
    (device.expiresAt || 0) > now &&
    settings.shoppingEnabled !== false &&
    settings.shoppingPush === true &&
    (event.type === "target"
      ? settings.shoppingTargets !== false
      : event.type.includes("restock")
        ? settings.shoppingRestocks !== false
        : settings.shoppingPriceDrops !== false)
  );
}
export const wishlistDevice = onCall(
  {},
  tracedHandler(async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
    await assertFunctionRateLimit(uid, "wishlistDevice", [
      minuteLimit(10),
      dayLimit(100),
    ]);
    const data = request.data as {
      op?: string;
      token?: string;
      deviceId?: string;
    };
    const deviceId = data?.deviceId;
    if (
      !["register", "revoke"].includes(data?.op || "") ||
      !deviceId ||
      !/^[a-f0-9-]{20,80}$/.test(deviceId)
    )
      throw new HttpsError("invalid-argument", "Invalid device.");
    const db = getFirestore(),
      ref = db.doc(`users/${uid}/wishlistDevices/${deviceId}`),
      now = Date.now();
    await db.runTransaction(async (tx) => {
      await assertActiveInTransaction(tx, uid, false);
      const old = (await tx.get(ref)).data();
      if (data.op === "revoke") {
        if (old?.tokenHash)
          tx.delete(db.doc(`wishlistDeviceOwners/${old.tokenHash}`));
        tx.delete(ref);
        return;
      }
      if (
        process.env.WISHLIST_PUSH_ENABLED !== "true" &&
        !wishlistFixtureRights()
      )
        throw new HttpsError(
          "failed-precondition",
          "Push delivery is not available yet.",
        );
      const token = data.token;
      if (
        typeof token !== "string" ||
        token.length > 512 ||
        !(
          /^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/.test(token) ||
          (wishlistFixtureRights() && /^mock:[a-zA-Z0-9_-]+$/.test(token))
        )
      )
        throw new HttpsError("invalid-argument", "Invalid push token.");
      const tokenHash = wishlistHash(token),
        ownerRef = db.doc(`wishlistDeviceOwners/${tokenHash}`),
        owner = (await tx.get(ownerRef)).data();
      if (
        owner?.ownerId &&
        owner?.deviceId &&
        (owner.ownerId !== uid || owner.deviceId !== deviceId)
      )
        tx.delete(
          db.doc(`users/${owner.ownerId}/wishlistDevices/${owner.deviceId}`),
        );
      if (old?.tokenHash && old.tokenHash !== tokenHash)
        tx.delete(db.doc(`wishlistDeviceOwners/${old.tokenHash}`));
      tx.set(ref, {
        ownerId: uid,
        token,
        tokenHash,
        active: true,
        updatedAt: now,
        expiresAt: now + 7 * 86400000,
      });
      tx.set(ownerRef, { ownerId: uid, deviceId });
    });
    return { ok: true };
  }),
);

/** Only a mock sink is wired. No provider send function exists in this release. */
export async function deliverWishlistEventMock(
  uid: string,
  eventId: string,
  now = Date.now(),
) {
  if (!wishlistFixtureRights()) return { delivered: 0 };
  const db = getFirestore();
  return db.runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const ref = db.doc(`users/${uid}/wishlistEvents/${eventId}`),
      event = (await tx.get(ref)).data() as WishlistEvent | undefined;
    if (!event || event.delivery !== "pending") return { delivered: 0 };
    const [itemDoc, profile] = await tx.getAll(
      db.doc(`users/${uid}/wishlist/${event.itemId}`),
      db.doc(`users/${uid}`),
    );
    const devices = await tx.get(
      db.collection(`users/${uid}/wishlistDevices`).limit(10),
    );
    const item = itemDoc.data() as WishlistItem | undefined,
      settings = profile.data()?.profilePreferences?.notifications || {};
    const eligible = devices.docs.filter((d) =>
      wishlistPushEligible(item, event, settings, d.data(), uid, now),
    );
    for (const device of eligible)
      tx.set(
        db.doc(
          `users/${uid}/wishlistMockDeliveries/${wishlistHash(`${event.id}:${device.id}`)}`,
        ),
        {
          eventId: event.id,
          itemId: event.itemId,
          body: wishlistEventMessage(event),
          data: { itemId: event.itemId },
          url: `aura://wishlist?id=${event.itemId}`,
          at: now,
        },
      );
    tx.update(ref, { delivery: eligible.length ? "mocked" : "suppressed" });
    return { delivered: eligible.length };
  });
}
export async function cleanupWishlistSubscriptions(uid: string) {
  const db = getFirestore();
  for (const [collection, field] of [
    ["subscribers", "ownerId"],
    ["wishlistDeviceOwners", "ownerId"],
  ] as const) {
    for (let page = 0; page < 100; page++) {
      const query =
        collection === "subscribers"
          ? db.collectionGroup(collection)
          : db.collection(collection);
      const rows = await query.where(field, "==", uid).limit(200).get();
      if (rows.empty) break;
      const batch = db.batch();
      rows.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (rows.size < 200) break;
      if (page === 99)
        throw new Error(
          "Wishlist cleanup has more work; retry account deletion.",
        );
    }
  }
}
