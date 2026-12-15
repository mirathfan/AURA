import { financialAction } from "./wardrobeFinancial";
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from "@/src/lib/mediaFirestore";

import { db } from "@/src/lib/firebase";
import { logItemStyleEvent, logOutfitSnapshotWornStyleEvent } from "@/src/lib/auraMemory";
import { filterOutfitItemsToLiveCloset } from "@/src/lib/outfitLiveCloset";
import {
  buildOutfitSnapshot,
  getOwnedItemIdsFromOutfitSnapshot,
  outfitSnapshotToPlannedOutfit,
  type OutfitSnapshot,
  type OutfitSnapshotSource,
} from "@/src/lib/outfitSnapshot";
import type { AuraLook } from "@/src/types/aura";
import type { ClothingItem } from "@/src/types/ClothingItem";
import { toDayKey } from "@/src/utils/date";
import type { PlannedOutfit } from "@/src/utils/dailyOutfits";

export type WearSource =
  | "aura"
  | "calendar"
  | "home"
  | "item_detail"
  | "studio"
  | "saved_look";

type OutfitInput =
  | AuraLook
  | PlannedOutfit
  | {
      look?: AuraLook | null;
      outfitSnapshot?: OutfitSnapshot | null;
      itemIds?: string[] | null;
      title?: string | null;
    }
  | null
  | undefined;

export type WearOutfitParams = {
  uid: string;
  source: WearSource;
  outfitId?: string;
  title?: string;
  itemIds?: string[];
  look?: OutfitInput;
  wornAt?: Date;
  updateItemWearCounts?: boolean;
};

export type PlanOutfitParams = {
  uid: string;
  source: WearSource;
  outfitId?: string;
  title?: string;
  itemIds?: string[];
  look?: OutfitInput;
  date?: Date;
};

export type MarkItemWornParams = {
  uid: string;
  source: WearSource;
  itemId: string;
  wornAt?: Date;
};

export type WearResult = {
  dateKey: string;
  itemIds: string[];
  updatedItemIds: string[];
  skippedItemIds: string[];
  missingItemIds: string[];
  alreadyMarked: boolean;
  outfitSnapshot?: OutfitSnapshot;
};

function cleanString(value: unknown) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function uniqueStrings(values: unknown[]) {
  const seen = new Set<string>();
  const next: string[] = [];
  values.forEach((value) => {
    const cleaned = cleanString(value);
    if (!cleaned || seen.has(cleaned)) return;
    seen.add(cleaned);
    next.push(cleaned);
  });
  return next;
}

function toSnapshotSource(source: WearSource): OutfitSnapshotSource {
  if (source === "studio") return "studio";
  if (source === "saved_look") return "saved_look";
  if (source === "item_detail") return "item_detail";
  if (source === "aura") return "aura";
  return "planner";
}

function toMemorySource(source: WearSource) {
  if (source === "aura" || source === "saved_look") return "aura" as const;
  if (source === "studio") return "manual" as const;
  return "planner" as const;
}

function itemDocRef(uid: string, itemId: string) {
  return doc(db, "users", uid, "items", itemId);
}

function outfitDocRef(uid: string, dateKey: string) {
  return doc(db, "users", uid, "outfits", dateKey);
}

async function loadOwnedItems(uid: string, itemIds: string[]) {
  const ids = uniqueStrings(itemIds);
  const snaps = await Promise.all(ids.map((itemId) => getDoc(itemDocRef(uid, itemId))));
  const items = new Map<string, ClothingItem>();
  const missingItemIds: string[] = [];
  snaps.forEach((snap, index) => {
    const itemId = ids[index];
    if (!itemId) return;
    if (!snap.exists()) {
      missingItemIds.push(itemId);
      return;
    }
    items.set(itemId, { ...(snap.data() as ClothingItem), id: itemId });
  });
  return { items, missingItemIds };
}

function buildSnapshot(params: {
  look?: OutfitInput;
  itemIds?: string[];
  title?: string;
  source: WearSource;
}) {
  return buildOutfitSnapshot(params.look, {
    source: toSnapshotSource(params.source),
    title: params.title,
    itemIds: params.itemIds,
  });
}

function plannedOutfitOptions(input: OutfitInput) {
  if (
    input &&
    typeof input === "object" &&
    (input as PlannedOutfit).itemsByCategory &&
    typeof (input as PlannedOutfit).itemsByCategory === "object"
  ) {
    const planned = input as PlannedOutfit;
    return {
      score: planned.score,
      reasons: planned.reasons,
      createdAt: planned.createdAt,
    };
  }
  return undefined;
}

function plannedOutfitMetadata(input: OutfitInput) {
  if (
    input &&
    typeof input === "object" &&
    (input as PlannedOutfit).itemsByCategory &&
    typeof (input as PlannedOutfit).itemsByCategory === "object"
  ) {
    const planned = input as PlannedOutfit;
    return {
      source: planned.source,
      title: planned.title,
      outfitId: planned.outfitId,
      outfitFingerprint: planned.outfitFingerprint,
      weatherContext: planned.weatherContext,
      weatherWarnings: planned.weatherWarnings,
    };
  }
  return {};
}

export async function markOutfitWorn({
  uid,
  source,
  outfitId,
  title,
  itemIds,
  look,
  wornAt,
}: WearOutfitParams): Promise<WearResult> {
  const wornDate = wornAt ?? new Date();
  const dateKey = toDayKey(wornDate);
  const wornAtMs = wornDate.getTime();
  const snapshot = buildSnapshot({ look, itemIds, title, source });
  if (snapshot.slots.some(slot => slot.source !== "closet")) throw new Error("Replace suggested purchases with items you own before marking the full outfit worn.");
  const plannedMeta = plannedOutfitMetadata(look);
  const requestedItemIds = getOwnedItemIdsFromOutfitSnapshot(snapshot);

  if (!requestedItemIds.length) {
    throw new Error("This look has no closet items to mark as worn.");
  }

  const { items, missingItemIds } = await loadOwnedItems(uid, requestedItemIds);
  const ownedItemIds = requestedItemIds.filter((itemId) => items.has(itemId));

  if (!ownedItemIds.length) {
    throw new Error("This look has no closet items to mark as worn.");
  }
  const liveSnapshot = filterOutfitItemsToLiveCloset(snapshot, new Set(ownedItemIds));

  const result = await financialAction({ op: "wear", itemIds: ownedItemIds, dateKey, at: wornAtMs, source: plannedMeta.source ?? source, title: cleanString(title ?? plannedMeta.title ?? liveSnapshot.title) }, uid);
  const alreadyMarked = result.alreadyLogged === true;
  const updatedItemIds = alreadyMarked ? [] : ownedItemIds;
  const skippedItemIds = alreadyMarked ? ownedItemIds : [];
  if (result.active === false) throw new Error("This wear was reversed. Record a new wear from purchase and wear history.");
  if (!alreadyMarked) {
  void logOutfitSnapshotWornStyleEvent(uid, liveSnapshot, {
    source: toMemorySource(source),
    wornAt: wornAtMs,
  }).catch((error) => {
    if (__DEV__) {
      console.warn("[wearOutfit] Failed to log style event", error);
    }
  });

  }
  return {
    dateKey,
    itemIds: ownedItemIds,
    updatedItemIds,
    skippedItemIds,
    missingItemIds,
    alreadyMarked,
    outfitSnapshot: liveSnapshot,
  };
}

export async function markItemWorn({
  uid,
  source,
  itemId,
  wornAt,
}: MarkItemWornParams): Promise<WearResult> {
  const date = wornAt ?? new Date(), dateKey = toDayKey(date);
  const result = await financialAction({ op: "wear", itemIds: [itemId], dateKey, at: date.getTime(), source }, uid);
  if (result.active === false) throw new Error("This wear was reversed. Record a new wear from purchase and wear history.");
  if (!result.alreadyLogged) { void getDoc(itemDocRef(uid, itemId)).then(snap => { if (snap.exists()) return logItemStyleEvent(uid, "item_worn", { ...snap.data(), id: itemId } as ClothingItem); }).catch(() => undefined); }
  return { dateKey, itemIds: [itemId], updatedItemIds: result.alreadyLogged ? [] : [itemId], skippedItemIds: result.alreadyLogged ? [itemId] : [], missingItemIds: [], alreadyMarked: result.alreadyLogged === true };
}

export async function planOutfitForToday({
  uid,
  source,
  outfitId,
  title,
  itemIds,
  look,
  date,
}: PlanOutfitParams) {
  const planDate = date ?? new Date();
  const dateKey = toDayKey(planDate);
  const snapshot = buildSnapshot({ look, itemIds, title, source });
  if (snapshot.slots.some(slot => slot.source !== "closet")) throw new Error("Replace suggested purchases with items you own before planning the full outfit.");
  const requestedItemIds = getOwnedItemIdsFromOutfitSnapshot(snapshot);

  if (!requestedItemIds.length) {
    throw new Error("This look has no closet items to plan.");
  }
  const { items } = await loadOwnedItems(uid, requestedItemIds);
  const ownedItemIds = requestedItemIds.filter((itemId) => items.has(itemId));
  if (!ownedItemIds.length) {
    throw new Error("This look has no closet items to plan.");
  }
  const liveSnapshot = filterOutfitItemsToLiveCloset(snapshot, new Set(ownedItemIds));

  const plannedOutfit = outfitSnapshotToPlannedOutfit(liveSnapshot, plannedOutfitOptions(look));
  const batch = writeBatch(db);
  batch.set(
    outfitDocRef(uid, dateKey),
    {
      dateKey,
      itemIds: ownedItemIds,
      planned: true,
      plannedOutfit,
      plannedSource: source,
      ...(cleanString(title ?? liveSnapshot.title) ? { title: cleanString(title ?? liveSnapshot.title) } : {}),
      ...(cleanString(outfitId) ? { outfitId: cleanString(outfitId) } : {}),
      outfitSnapshot: liveSnapshot,
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    },
    { merge: true },
  );
  await batch.commit();

  return {
    dateKey,
    itemIds: ownedItemIds,
    plannedOutfit,
    outfitSnapshot: liveSnapshot,
  };
}
