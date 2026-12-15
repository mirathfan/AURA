import { createHash } from "node:crypto";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { assertActiveInTransaction } from "./accountLifecycle";
import {
  calendarDate,
  financialDateKey,
  type WardrobeWearEvent,
  type WearSummary,
} from "../../../shared/wardrobeFinancial";
import {
  isAnalysisOwnedItem,
  millis,
  normalizeWardrobeItem,
  record,
} from "../../../shared/wardrobeEvidence";
import { ownedWearIds, wearActionKey } from "../../../shared/wardrobeWear";

export const wearHash = (key: string) =>
  createHash("sha256").update(key).digest("hex").slice(0, 40);
type ItemBeforeWear = {
  status: unknown;
  laundryStatus: unknown;
  wearCountSinceWash: number;
  lastWashedAt: number | null;
};
export type StoredWearEvent = WardrobeWearEvent & {
  title: string;
  laundryItemIds: string[];
  before: Record<string, ItemBeforeWear>;
  requestedItemIds?: string[];
};
export type CommitWearInput = {
  itemIds: string[];
  dateKey: string;
  at?: number;
  timezone?: string;
  actionId?: string;
  source?: string;
  title?: string;
};
export type CommitWearResult = {
  id: string;
  alreadyLogged: boolean;
  active: boolean;
  dateKey: string;
  itemIds: string[];
};
const userRef = (uid: string) => getFirestore().doc(`users/${uid}`);
const summaryRef = (uid: string, id: string) =>
  userRef(uid).collection("wearSummaries").doc(id);
const eventRef = (uid: string, id: string) =>
  userRef(uid).collection("wearEvents").doc(id);
const title = (value: unknown) =>
  typeof value === "string" ? value.trim().slice(0, 160) : "Recorded outfit";
function summary(uid: string, id: string, raw: unknown): WearSummary {
  const r = record(raw);
  return {
    itemId: id,
    ownerId: uid,
    count:
      Number.isSafeInteger(r.count) && Number(r.count) >= 0
        ? Number(r.count)
        : 0,
    legacyCount:
      Number.isSafeInteger(r.legacyCount) && Number(r.legacyCount) >= 0
        ? Number(r.legacyCount)
        : 0,
    firstAt: millis(r.firstAt),
    lastAt: millis(r.lastAt),
    updatedAt: millis(r.updatedAt) ?? 0,
  };
}
function dailyPayload(
  ids: string[],
  items: Map<string, Record<string, unknown>>,
  event: WardrobeWearEvent,
  name: string,
) {
  const slots: Record<string, string | string[]> = {};
  for (const id of ids) {
    const role = normalizeWardrobeItem({ ...items.get(id), id }).role;
    const slot = role === "footwear" ? "shoes" : role;
    if (slot === "accessory")
      slots.accessories = [
        ...(Array.isArray(slots.accessories) ? slots.accessories : []),
        id,
      ];
    else if (!slots[slot]) slots[slot] = id;
  }
  return {
    dateKey: event.dateKey,
    itemIds: ids,
    planned: false,
    wearEventId: event.id,
    wornOutfit: {
      itemsByCategory: slots,
      wornAt: event.at,
      source: event.source,
      title: name,
      wearEventId: event.id,
    },
    wornAtMs: event.at,
    updatedAt: Timestamp.now(),
  };
}
/** Event, per-item counts and calendar projection commit atomically. */
export async function commitWardrobeWear(
  uid: string,
  input: CommitWearInput,
  now = Date.now(),
): Promise<CommitWearResult> {
  const ids = ownedWearIds(input.itemIds),
    date = calendarDate(input.dateKey);
  const today = financialDateKey(now, input.timezone || "UTC");
  if (!date || date > today)
    throw new HttpsError(
      "invalid-argument",
      "Record a wear today or in the past; future outfits are plans.",
    );
  const key = wearActionKey(date, ids, input.actionId),
    id = wearHash(key);
  const at =
    input.at ?? (date === today ? now : Date.parse(date + "T12:00:00Z"));
  if (
    !Number.isSafeInteger(at) ||
    at < 0 ||
    at > now + 60000 ||
    (input.at !== undefined &&
      financialDateKey(at, input.timezone || "UTC") !== date)
  )
    throw new HttpsError(
      "invalid-argument",
      "Invalid wear timestamp or local date.",
    );
  return getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const existing = await tx.get(eventRef(uid, id));
    if (existing.exists) {
      const e = existing.data() as StoredWearEvent;
      if (
        e.actionKey !== key ||
        JSON.stringify(e.requestedItemIds ?? e.itemIds) !==
          JSON.stringify(ids) ||
        e.dateKey !== date
      )
        throw new HttpsError(
          "already-exists",
          "This wear action was already used for a different record.",
        );
      return {
        id,
        alreadyLogged: true,
        active: e.active,
        dateKey: e.dateKey,
        itemIds: e.itemIds,
      };
    }
    if (!input.actionId) {
      const legacy = await tx.get(eventRef(uid, wearHash(`legacy:${date}`)));
      if (
        legacy.exists &&
        ids.every((itemId) => (legacy.get("itemIds") || []).includes(itemId))
      )
        return {
          id: legacy.id,
          alreadyLogged: true,
          active: legacy.get("active") === true,
          dateKey: date,
          itemIds: ids,
        };
    }
    const claims = input.actionId
      ? []
      : await tx.getAll(
          ...ids.map((itemId) =>
            userRef(uid)
              .collection("wearDayClaims")
              .doc(wearHash(`${date}:${itemId}`)),
          ),
        );
    const unclaimed = input.actionId
      ? ids
      : ids.filter((_, n) => !claims[n].exists);
    if (!unclaimed.length) {
      const prior = await tx.get(eventRef(uid, claims[0].get("eventId")));
      return {
        id: prior.id,
        alreadyLogged: true,
        active: prior.get("active") === true,
        dateKey: date,
        itemIds: ids,
      };
    }
    const refs = ids.flatMap((itemId) => [
      userRef(uid).collection("items").doc(itemId),
      userRef(uid).collection("itemDeletionJobs").doc(itemId),
      summaryRef(uid, itemId),
      userRef(uid).collection("purchases").doc(itemId),
    ]);
    const rows = await tx.getAll(...refs);
    const itemMap = new Map<string, Record<string, unknown>>(),
      before: Record<string, ItemBeforeWear> = {},
      laundryItemIds: string[] = [];
    const summaries: WearSummary[] = [];
    for (let n = 0; n < ids.length; n++) {
      const [item, fence, prior, purchase] = rows.slice(n * 4, n * 4 + 4),
        itemId = ids[n],
        data = item.data() ?? {};
      if (
        !item.exists ||
        fence.exists ||
        !isAnalysisOwnedItem({ ...data, id: itemId }, uid) ||
        purchase.get("returned") === true
      )
        throw new HttpsError(
          "failed-precondition",
          "Only current owned garments can be marked worn.",
        );
      if (!unclaimed.includes(itemId)) continue;
      const status = String(
          data.laundryStatus ?? data.status ?? "",
        ).toLowerCase(),
        washes = Math.max(0, Number(data.wearCountSinceWash) || 0);
      if (
        date === today &&
        (status === "in_laundry" || status === "in laundry")
      )
        throw new HttpsError("failed-precondition", "An item is in laundry.");
      if (date === today && washes >= 3)
        throw new HttpsError(
          "failed-precondition",
          "Wash required before wearing again.",
        );
      itemMap.set(itemId, data);
      summaries.push(summary(uid, itemId, prior.data()));
      if (date === today) {
        laundryItemIds.push(itemId);
        before[itemId] = {
          status: data.status ?? "AVAILABLE",
          laundryStatus: data.laundryStatus ?? "clean",
          wearCountSinceWash: washes,
          lastWashedAt: millis(data.lastWashedAt ?? data.lastWashedDate),
        };
      }
    }
    const event: StoredWearEvent = {
      version: 1,
      id,
      ownerId: uid,
      actionKey: key,
      itemIds: unclaimed,
      requestedItemIds: ids,
      dateKey: date,
      at,
      active: true,
      source: title(input.source || "manual"),
      title: title(input.title),
      createdAt: now,
      undoneAt: null,
      laundryItemIds,
      before,
    };
    tx.create(eventRef(uid, id), event);
    if (!input.actionId)
      for (const itemId of unclaimed)
        tx.set(
          userRef(uid)
            .collection("wearDayClaims")
            .doc(wearHash(`${date}:${itemId}`)),
          { eventId: id, itemId, dateKey: date },
        );
    for (const prior of summaries) {
      const next = {
        ...prior,
        count: prior.count + 1,
        firstAt: Math.min(prior.firstAt ?? at, at),
        lastAt: Math.max(prior.lastAt ?? at, at),
        updatedAt: now,
      };
      tx.set(summaryRef(uid, prior.itemId), next);
      const data = itemMap.get(prior.itemId) ?? {};
      const last = Math.max(
        millis(data.lastWornAt ?? data.lastWornDate) ?? 0,
        at,
      );
      tx.update(userRef(uid).collection("items").doc(prior.itemId), {
        lastWornAt: Timestamp.fromMillis(last),
        lastWornDate: Timestamp.fromMillis(last),
        updatedAt: now,
        ...(laundryItemIds.includes(prior.itemId)
          ? {
              status: "WORN",
              laundryStatus: "needs_wash",
              wearCountSinceWash: before[prior.itemId].wearCountSinceWash + 1,
              laundryUpdatedAt: Timestamp.fromMillis(now),
            }
          : {}),
      });
    }
    tx.set(
      userRef(uid).collection("outfits").doc(date),
      dailyPayload(unclaimed, itemMap, event, event.title),
      { merge: true },
    );
    tx.set(userRef(uid).collection("outfitEvents").doc(id), {
      id,
      userId: uid,
      type: "worn",
      status: "worn",
      source: event.source,
      itemIds: unclaimed,
      dateKey: date,
      wornAt: at,
      title: event.title,
      createdAt: Timestamp.fromMillis(now),
    });
    return {
      id,
      alreadyLogged: false,
      active: true,
      dateKey: date,
      itemIds: ids,
    };
  });
}
export async function undoWardrobeWear(
  uid: string,
  id: string,
  now = Date.now(),
) {
  if (!/^[a-zA-Z0-9_-]{1,180}$/.test(id))
    throw new HttpsError("invalid-argument", "Invalid wear record.");
  return getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const snap = await tx.get(eventRef(uid, id));
    if (
      !snap.exists ||
      snap.get("ownerId") !== uid ||
      snap.get("version") !== 1
    )
      throw new HttpsError("not-found", "This wear record is unavailable.");
    const e = snap.data() as StoredWearEvent;
    if (!e.active) return { ok: true, alreadyUndone: true };
    const refs = e.itemIds.flatMap((itemId) => [
      userRef(uid).collection("items").doc(itemId),
      userRef(uid).collection("itemDeletionJobs").doc(itemId),
      summaryRef(uid, itemId),
    ]);
    const rows = await tx.getAll(...refs),
      daily = await tx.get(userRef(uid).collection("outfits").doc(e.dateKey));
    const otherDayRows = await tx.get(
      userRef(uid)
        .collection("wearEvents")
        .where("version", "==", 1)
        .where("active", "==", true)
        .where("dateKey", "==", e.dateKey)
        .orderBy("at", "desc")
        .limit(2),
    );
    const otherDay = otherDayRows.docs.find((d) => d.id !== id)?.data() as
      StoredWearEvent | undefined;
    const otherItems = otherDay?.itemIds.length
      ? await tx.getAll(
          ...otherDay.itemIds.map((itemId) =>
            userRef(uid).collection("items").doc(itemId),
          ),
        )
      : [];
    const remaining = await Promise.all(
      e.itemIds.map(async (itemId) => {
        const q = userRef(uid)
          .collection("wearEvents")
          .where("version", "==", 1)
          .where("active", "==", true)
          .where("itemIds", "array-contains", itemId);
        const [first, last] = await Promise.all([
          tx.get(q.orderBy("at", "asc").limit(2)),
          tx.get(q.orderBy("at", "desc").limit(2)),
        ]);
        return {
          first: first.docs.find((d) => d.id !== id)?.get("at") as
            number | undefined,
          last: last.docs.find((d) => d.id !== id)?.get("at") as
            number | undefined,
        };
      }),
    );
    tx.update(eventRef(uid, id), { active: false, undoneAt: now });
    tx.set(
      userRef(uid).collection("outfitEvents").doc(id),
      { status: "undone", active: false, deletedAt: now },
      { merge: true },
    );
    for (let n = 0; n < e.itemIds.length; n++) {
      const [item, fence, previous] = rows.slice(n * 3, n * 3 + 3),
        itemId = e.itemIds[n];
      const prior = summary(uid, itemId, previous.data());
      tx.set(summaryRef(uid, itemId), {
        ...prior,
        count: Math.max(0, prior.count - 1),
        legacyCount: Math.max(
          0,
          prior.legacyCount - (e.source === "legacy" ? 1 : 0),
        ),
        firstAt: remaining[n].first ?? null,
        lastAt: remaining[n].last ?? null,
        updatedAt: now,
      });
      if (!item.exists || fence.exists || item.get("deletedAt")) continue;
      const patch: Record<string, unknown> = {
        lastWornAt: remaining[n].last
          ? Timestamp.fromMillis(remaining[n].last as number)
          : null,
        lastWornDate: remaining[n].last
          ? Timestamp.fromMillis(remaining[n].last as number)
          : null,
        updatedAt: now,
      };
      const before = e.before?.[itemId];
      if (
        before &&
        e.laundryItemIds?.includes(itemId) &&
        millis(item.get("lastWashedAt") ?? item.get("lastWashedDate")) ===
          before.lastWashedAt
      ) {
        const count = Math.max(
          0,
          Number(item.get("wearCountSinceWash") || 0) - 1,
        );
        patch.wearCountSinceWash = count;
        if (count === 0 && item.get("laundryStatus") !== "in_laundry") {
          patch.status = "AVAILABLE";
          patch.laundryStatus = "clean";
        }
      }
      tx.update(item.ref, patch);
    }
    if (daily.get("wearEventId") === id) {
      const stillOwned = otherItems.filter(
        (item) =>
          item.exists &&
          isAnalysisOwnedItem({ ...item.data(), id: item.id }, uid),
      );
      if (otherDay && stillOwned.length)
        tx.set(
          daily.ref,
          dailyPayload(
            stillOwned.map((d) => d.id),
            new Map(stillOwned.map((d) => [d.id, d.data() ?? {}])),
            otherDay,
            otherDay.title,
          ),
          { merge: true },
        );
      else
        tx.update(daily.ref, {
          wornOutfit: FieldValue.delete(),
          wornAtMs: FieldValue.delete(),
          wearEventId: FieldValue.delete(),
          itemIds: [
            ...new Set(
              Object.values(record(daily.get("plannedOutfit.itemsByCategory")))
                .flatMap((v) => (Array.isArray(v) ? v : [v]))
                .filter((v) => typeof v === "string"),
            ),
          ],
          planned: !!daily.get("plannedOutfit"),
          updatedAt: Timestamp.fromMillis(now),
        });
    }
    return { ok: true, alreadyUndone: false };
  });
}
/** Backfill one legacy day with set-union semantics across older sources. */
export async function mergeLegacyWearDay(
  uid: string,
  date: string,
  candidateIds: string[],
  now: number,
) {
  if (!candidateIds.length || !calendarDate(date)) return;
  const ids = ownedWearIds(candidateIds),
    id = wearHash(`legacy:${date}`),
    at = Date.parse(date + "T12:00:00Z");
  return getFirestore().runTransaction(async (tx) => {
    await assertActiveInTransaction(tx, uid, false);
    const event = await tx.get(eventRef(uid, id)),
      old = event.data() as StoredWearEvent | undefined;
    const daily = await tx.get(userRef(uid).collection("outfits").doc(date));
    if (old && !old.active) return;
    const newIds = ids.filter((itemId) => !old?.itemIds.includes(itemId));
    if (!newIds.length) return;
    const refs = newIds.flatMap((itemId) => [
        userRef(uid).collection("items").doc(itemId),
        summaryRef(uid, itemId),
      ]),
      rows = await tx.getAll(...refs);
    const accepted: string[] = [];
    for (let n = 0; n < newIds.length; n++) {
      const [item, priorDoc] = rows.slice(n * 2, n * 2 + 2),
        itemId = newIds[n];
      if (
        !item.exists ||
        !isAnalysisOwnedItem({ ...item.data(), id: itemId }, uid)
      )
        continue;
      const prior = summary(uid, itemId, priorDoc.data());
      accepted.push(itemId);
      tx.set(summaryRef(uid, itemId), {
        ...prior,
        count: prior.count + 1,
        legacyCount: prior.legacyCount + 1,
        firstAt: Math.min(prior.firstAt ?? at, at),
        lastAt: Math.max(prior.lastAt ?? at, at),
        updatedAt: now,
      });
    }
    if (!accepted.length) return;
    tx.set(eventRef(uid, id), {
      version: 1,
      id,
      ownerId: uid,
      actionKey: `legacy:${date}`,
      itemIds: [...new Set([...(old?.itemIds ?? []), ...accepted])].sort(),
      dateKey: date,
      at,
      active: true,
      source: "legacy",
      title: "Earlier recorded wear",
      createdAt: now,
      undoneAt: null,
      laundryItemIds: [],
      before: {},
    } satisfies StoredWearEvent);
    if (daily.exists && daily.get("wornOutfit") && !daily.get("wearEventId"))
      tx.update(daily.ref, { wearEventId: id, "wornOutfit.wearEventId": id });
  });
}
