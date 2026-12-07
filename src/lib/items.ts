import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  type Query,
  type QuerySnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "@/src/lib/mediaFirestore";
import { Alert } from "react-native";

import { auth, db } from "./firebase";
import { laundryRevision } from "../../shared/auraAvailability";
import { getFriendlyErrorMessage } from "./errors";
import { getCachedClosetItems, setCachedClosetItems } from "./localCache";
import type { ClothingItem, ClothingStatus, LaundryStatus } from "../types/ClothingItem";
import { Category } from "../shared/wardrobeTaxonomy";
import { SUPPORTED_WARDROBE_ITEMS } from "../../shared/wardrobeLimits";

export type { ClothingItem, ClothingStatus, LaundryStatus } from "../types/ClothingItem";

export type ClosetItem = ClothingItem;
export type ItemSort = "NEWEST" | "MOST_WORN";
export type StatusFilter = "ALL" | ClothingStatus;
export type CanonicalCategory =
  | "top"
  | "one_piece"
  | "bottom"
  | "shoes"
  | "outerwear"
  | "accessory";
export type CanonicalCategoryGroup =
  | "tops"
  | "one_piece"
  | "bottoms"
  | "footwear"
  | "outerwear"
  | "accessories"
  | "other";
export type CategoryFilter =
  | "ALL"
  | "TOP"
  | "ONE_PIECE"
  | "BOTTOM"
  | "SHOES"
  | "OUTERWEAR"
  | "ACCESSORY";
export const MAX_WEARS_BEFORE_WASH = 2;
export const LAUNDRY_STATUS_LABELS: Record<LaundryStatus, string> = {
  clean: "Clean",
  needs_wash: "Needs wash",
  in_laundry: "In laundry",
};
export type IngestionStatus = "pending" | "processing" | "done" | "failed" | "consent_required";
export type DraftState = "draft" | "awaiting_confirmation" | "photo_uploaded" | "ingesting" | "ready" | "failed" | "cancelled";
export type ItemLifecycleStatus =
  | "candidate"
  | "uploading"
  | "processing"
  | "needs_review"
  | "ready"
  | "failed"
  | "deleted";

const CATEGORY_MAP: Record<Exclude<CategoryFilter, "ALL">, string[]> = {
  TOP: ["top"],
  ONE_PIECE: ["one_piece"],
  BOTTOM: ["bottom"],
  SHOES: ["shoes"],
  OUTERWEAR: ["outerwear"],
  ACCESSORY: ["accessory"],
};
const LISTEN_TO_ITEMS_LIMIT = SUPPORTED_WARDROBE_ITEMS;

function alertItemMutationError(error: unknown) {
  if (__DEV__) console.log("[callable error]", error);
  Alert.alert("Hold on", getFriendlyErrorMessage(error));
}

function norm(v?: string | null) {
  return (v ?? "").trim().toLowerCase();
}

const CANONICAL_CATEGORY_ALIASES: Record<Exclude<CanonicalCategoryGroup, "other">, readonly string[]> = {
  // Keep this alias table in sync with functions/src/shared/buildAuraContext.ts.
  one_piece: ["one piece", "dress", "jumpsuit", "romper", "set", "matching set"],
  tops: [
    "top",
    "tops",
    "tshirt",
    "t shirt",
    "t-shirt",
    "shirt",
    "tee",
    "polo",
    "sweater",
    "sweatshirt",
    "blouse",
    "crop top",
    "tank",
    "tank top",
    "kurta",
  ],
  outerwear: [
    "outerwear",
    "jacket",
    "jackets",
    "hoodie",
    "hoodies",
    "coat",
    "coats",
    "blazer",
    "blazers",
    "overshirt",
    "overshirts",
    "cardigan",
    "cardigans",
    "shacket",
    "trench",
    "parka",
    "bomber",
    "layer",
    "layers",
  ],
  bottoms: [
    "bottom",
    "bottoms",
    "pants",
    "trousers",
    "jeans",
    "shorts",
    "joggers",
    "skirt",
    "cargo",
    "cargos",
    "chinos",
    "trackpants",
    "track pants",
  ],
  footwear: [
    "shoes",
    "shoe",
    "footwear",
    "sneakers",
    "sneaker",
    "boots",
    "boot",
    "slides",
    "slide",
    "sandals",
    "sandal",
    "loafers",
    "loafer",
    "heel",
    "heels",
    "formal shoe",
    "formal shoes",
    "derby",
    "derbies",
    "oxford",
    "oxfords",
    "chelsea boot",
    "chelsea boots",
  ],
  accessories: [
    "accessory",
    "accessories",
    "cap",
    "hat",
    "watch",
    "sunglasses",
    "glasses",
    "belt",
    "handbag",
    "bag",
    "tote",
    "tote bag",
    "crossbody",
    "necklace",
    "bracelet",
    "ring",
    "earrings",
    "scarf",
    "perfume",
    "jewellery",
    "jewelry",
    "socks",
  ],
};

function normalizedCategoryToken(raw?: string | null) {
  return norm(raw)
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeLaundryStatus(item: Partial<ClosetItem> | null | undefined): LaundryStatus {
  const raw = String((item as any)?.laundryStatus ?? "").trim().toLowerCase();
  if (raw === "clean" || raw === "needs_wash" || raw === "in_laundry") return raw;
  const legacy = String((item as any)?.status ?? "").trim().toUpperCase();
  if (legacy === "IN_LAUNDRY") return "in_laundry";
  if (legacy === "WORN") return "needs_wash";
  const wears = Number((item as any)?.wearCountSinceWash ?? 0);
  if (Number.isFinite(wears) && wears >= 3) return "needs_wash";
  return "clean";
}

export function legacyStatusForLaundryStatus(status: LaundryStatus): ClothingStatus {
  if (status === "in_laundry") return "IN_LAUNDRY";
  if (status === "needs_wash") return "WORN";
  return "AVAILABLE";
}

export function isItemClean(item: Partial<ClosetItem> | null | undefined) {
  return normalizeLaundryStatus(item) === "clean";
}

export function isItemInLaundry(item: Partial<ClosetItem> | null | undefined) {
  return normalizeLaundryStatus(item) === "in_laundry";
}

export function getIngestionStatus(
  item: Partial<ClosetItem> | null | undefined
): IngestionStatus | null {
  const raw = String(
    (item as any)?.ingestion?.status ?? (item as any)?.ingestionStatus ?? ""
  )
    .trim()
    .toLowerCase();
  if (
    raw === "consent_required" ||
    raw === "pending" ||
    raw === "processing" ||
    raw === "done" ||
    raw === "failed"
  ) {
    return raw;
  }
  return null;
}

export function getDraftState(
  item: Partial<ClosetItem> | null | undefined
): DraftState | null {
  const raw = String((item as any)?.draftState ?? "")
    .trim()
    .toLowerCase();
  if (
    raw === "draft" ||
    raw === "awaiting_confirmation" ||
    raw === "photo_uploaded" ||
    raw === "ingesting" ||
    raw === "ready" ||
    raw === "failed" ||
    raw === "cancelled"
  ) {
    return raw;
  }

  if ((item as any)?.isDraft === true) {
    const ingestionStatus = getIngestionStatus(item);
    if (ingestionStatus === "processing" || ingestionStatus === "pending") {
      return "ingesting";
    }
    if (ingestionStatus === "failed") {
      return "failed";
    }
    return "draft";
  }

  return null;
}

export function isVisibleWardrobeItem(
  item: Partial<ClosetItem> | null | undefined
): boolean {
  if (!item) return false;
  const lifecycle = getItemLifecycleStatus(item);
  if (lifecycle === "candidate" || lifecycle === "deleted") return false;
  if ((item as any).isDraft === true || (item as any).financialReturned === true) return false;
  const draftState = getDraftState(item);
  if (draftState && draftState !== "ready") return false;
  return true;
}

function hasItemVisualSource(item: Partial<ClosetItem> | null | undefined): boolean {
  if (!item) return false;
  const candidate = item as any;
  return Boolean(
    candidate.photoUrl ||
      candidate.originalImageUrl ||
      candidate.cleanedImageUrl ||
      candidate.photos?.primaryUrl ||
      candidate.photos?.urls?.length ||
      candidate.images?.length ||
      candidate.sourceUrl
  );
}

const STALE_PROCESSING_MS = 10 * 60 * 1000;

function toMillisValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof (value as any).toMillis === "function") {
    const millis = Number((value as any).toMillis());
    return Number.isFinite(millis) ? millis : null;
  }
  return null;
}

function isStaleProcessingItem(item: Partial<ClosetItem> | null | undefined): boolean {
  const candidate = item as any;
  const startedAt =
    toMillisValue(candidate?.ingestion?.startedAt) ??
    toMillisValue(candidate?.ingestion?.lastRunAt) ??
    toMillisValue(candidate?.updatedAt) ??
    toMillisValue(candidate?.createdAt);
  return !startedAt || Date.now() - startedAt >= STALE_PROCESSING_MS;
}

export function getItemLifecycleStatus(
  item: Partial<ClosetItem> | null | undefined
): ItemLifecycleStatus {
  if (!item) return "ready";
  const ingestionStatus = getIngestionStatus(item);
  const draftState = getDraftState(item);
  const explicit = String((item as any)?.itemLifecycleStatus ?? "")
    .trim()
    .toLowerCase();
  if (explicit === "candidate" || explicit === "deleted") return explicit;
  if (ingestionStatus === "failed" || draftState === "failed") return "failed";
  if (
    explicit === "uploading" ||
    explicit === "processing" ||
    explicit === "needs_review" ||
    explicit === "ready" ||
    explicit === "failed"
  ) {
    if (explicit === "processing" && isStaleProcessingItem(item)) return "failed";
    if (
      explicit === "needs_review" &&
      ingestionStatus === "done" &&
      draftState === "ready" &&
      (item as any)?.isDraft !== true
    ) {
      return "ready";
    }
    return explicit;
  }

  if (draftState === "awaiting_confirmation") return "candidate";
  if (draftState === "cancelled") return "deleted";
  if (draftState === "photo_uploaded" && ingestionStatus === "done") return "needs_review";
  if (ingestionStatus === "pending" || ingestionStatus === "processing") {
    return isStaleProcessingItem(item) ? "failed" : "processing";
  }
  if ((item as any)?.isDraft === true && hasItemVisualSource(item)) return "needs_review";
  return "ready";
}

export function isProcessingWardrobeItem(
  item: Partial<ClosetItem> | null | undefined
): boolean {
  if (!item || !hasItemVisualSource(item)) return false;
  const lifecycle = getItemLifecycleStatus(item);
  return lifecycle === "uploading" || lifecycle === "processing" || lifecycle === "needs_review" || lifecycle === "failed";
}

export function toCanonicalCategoryGroup(raw?: string | null): CanonicalCategoryGroup {
  const value = normalizedCategoryToken(raw);
  if (!value) return "other";

  for (const [category, aliases] of Object.entries(CANONICAL_CATEGORY_ALIASES) as [
    Exclude<CanonicalCategoryGroup, "other">,
    readonly string[],
  ][]) {
    if (aliases.includes(value)) return category;
  }

  return "other";
}

export function toCanonicalCategory(raw?: string | null): CanonicalCategory {
  const category = toCanonicalCategoryGroup(raw);
  if (category === "tops") return "top";
  if (category === "bottoms") return "bottom";
  if (category === "footwear") return "shoes";
  if (category === "accessories") return "accessory";
  if (category === "one_piece") return "one_piece";
  if (category === "outerwear") return "outerwear";
  return "accessory";
}

export function categoryValuesFor(filter: CategoryFilter) {
  if (filter === "ALL") return [];
  return CATEGORY_MAP[filter];
}

export function normalizeCategoryForStorage(raw?: string | null): Category {
  const category = toCanonicalCategoryGroup(raw);
  if (category === "tops") return Category.TOP;
  if (category === "bottoms") return Category.BOTTOM;
  if (category === "footwear") return Category.FOOTWEAR;
  if (category === "outerwear") return Category.OUTERWEAR;
  if (category === "one_piece") return Category.ONE_PIECE;
  if (category === "accessories") return Category.ACCESSORY;
  const v = normalizedCategoryToken(raw);
  if (Object.values(Category).includes(v as Category)) return v as Category;
  return Category.TOP;
}

export function isInCategory(item: ClosetItem, filter: CategoryFilter) {
  if (filter === "ALL") return true;
  const category = toCanonicalCategory(item.category);
  return categoryValuesFor(filter).includes(category);
}

export type ClosetItemsSourceMeta = {
  truncated?: boolean;
  source: "cache" | "firestore";
  stale?: boolean;
  updatedAt?: number;
};

function applyItemOptions(
  items: ClosetItem[],
  options?: {
    status?: StatusFilter;
    sort?: ItemSort;
    includeDrafts?: boolean;
  }
) {
  const status = options?.status ?? "ALL";
  const sort = options?.sort ?? "NEWEST";
  const visible = options?.includeDrafts ? items : items.filter((item) => isVisibleWardrobeItem(item));
  const filtered =
    status === "ALL"
      ? visible
      : visible.filter((item) => item.status === status || legacyStatusForLaundryStatus(normalizeLaundryStatus(item)) === status);

  return [...filtered].sort((left, right) => {
    if (sort === "MOST_WORN") {
      return Number(right.wearCountSinceWash ?? 0) - Number(left.wearCountSinceWash ?? 0);
    }
    return toTimestampNumber(right.createdAt) - toTimestampNumber(left.createdAt);
  });
}

function toTimestampNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value === "object") {
    const maybeTimestamp = value as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof maybeTimestamp.toMillis === "function") {
      const millis = maybeTimestamp.toMillis();
      return Number.isFinite(millis) ? millis : 0;
    }
    if (typeof maybeTimestamp.seconds === "number") {
      return maybeTimestamp.seconds * 1000 + Math.floor((maybeTimestamp.nanoseconds ?? 0) / 1000000);
    }
  }
  return 0;
}

type InventoryObserver = {next: (value: QuerySnapshot) => void; error: (error: unknown) => void};
type InventoryWatch = {observers: Set<InventoryObserver>; last?: QuerySnapshot; stop?: () => void};
const inventoryWatches = new Map<string, InventoryWatch>();

// Mounted tabs can request the same inventory at the same time. Share only
// the SDK watch. Each screen retains its own filtering, cache and render queue.
function watchInventory(key: string, q: Query, next: InventoryObserver["next"], error: InventoryObserver["error"]) {
  const observer = {next, error};
  let watch = inventoryWatches.get(key);
  if (watch) {
    watch.observers.add(observer);
    if (watch.last) next(watch.last);
  } else {
    const entry: InventoryWatch = {observers: new Set([observer])};
    watch = entry;
    inventoryWatches.set(key, entry);
    try {
      entry.stop = onSnapshot(q, {includeMetadataChanges: true}, snap => {
        if (inventoryWatches.get(key) !== entry) return;
        entry.last = snap;
        for (const o of entry.observers) o.next(snap);
      }, err => {
        if (inventoryWatches.get(key) !== entry) return;
        inventoryWatches.delete(key);
        entry.last = undefined;
        for (const o of entry.observers) o.error(err);
        entry.observers.clear();
      });
    } catch (err) {
      inventoryWatches.delete(key);
      throw err;
    }
  }
  const entry = watch;
  return () => {
    if (!entry.observers.delete(observer) || entry.observers.size) return;
    if (inventoryWatches.get(key) === entry) inventoryWatches.delete(key);
    entry.last = undefined;
    entry.stop?.();
  };
}

export function listenToItems(
  uid: string,
  cb: (items: ClosetItem[], meta?: ClosetItemsSourceMeta) => void,
  options?: {
    status?: StatusFilter;
    sort?: ItemSort;
    includeDrafts?: boolean;
    hydrateFromCache?: boolean;
    maxItems?: number;
    onError?: (message: string) => void;
    onCacheStatus?: (meta: ClosetItemsSourceMeta) => void;
  }
) {
  const constraints: QueryConstraint[] = [];
  const status = options?.status ?? "ALL";
  const sort = options?.sort ?? "NEWEST";

  if (status !== "ALL") {
    constraints.push(where("status", "==", status));
  }

  constraints.push(
    sort === "MOST_WORN"
      ? orderBy("wearCountSinceWash", "desc")
      : orderBy("createdAt", "desc")
  );

  const itemsRef = collection(db, "users", uid, "items");
  // One extra document distinguishes an exact full inventory from a truncated one.
  // Pagination beyond the supported bound remains a separate release requirement.
  const maxItems = Math.max(1, Math.min(SUPPORTED_WARDROBE_ITEMS, options?.maxItems ?? LISTEN_TO_ITEMS_LIMIT));
  const q = query(itemsRef, ...constraints, limit(maxItems + 1));
  let active = true;
  let receivedSnapshot = false;
  let hasDisplayedItems = false;
  let pendingSnapshot: QuerySnapshot | null = null;
  let scheduled: ReturnType<typeof setTimeout> | null = null;

  // Watch can deliver hundreds of complete snapshots in one event-loop turn.
  // Consumers need the latest state, not a serialization/render of every
  // intermediate full inventory. One queued flush never postpones itself.
  const flushSnapshot = () => {
    scheduled = null;
    const snap = pendingSnapshot;
    pendingSnapshot = null;
    if (!active || !snap) return;
    const cached = snap.metadata.fromCache;
    // The memory-only SDK starts offline with an empty, incomplete snapshot.
    // It is not evidence that the user's durable inventory was deleted.
    if (cached && snap.size === 0 && !snap.metadata.hasPendingWrites) {
      if (!hasDisplayedItems) cb([], { source: "cache", truncated: true });
      return;
    }
    const next: ClosetItem[] = snap.docs.slice(0, maxItems).map((d) => ({
      ...(d.data() as any), id: d.id,
    }));
    hasDisplayedItems = next.length > 0;
    // A filtered/limited query must not replace the user's whole-closet cache.
    if (!cached && status === "ALL" && maxItems === SUPPORTED_WARDROBE_ITEMS) {
      void setCachedClosetItems(uid, next);
    }
    cb(applyItemOptions(next, options), { source: cached ? "cache" : "firestore", truncated: cached || snap.size > maxItems });
  };

  if (options?.hydrateFromCache !== false) {
    void getCachedClosetItems(uid).then((cached) => {
      if (!active || receivedSnapshot || !cached?.data?.length) return;
      const meta: ClosetItemsSourceMeta = {
        source: "cache",
        truncated: true,
        stale: cached.stale,
        updatedAt: cached.updatedAt,
      };
      hasDisplayedItems = true;
      options?.onCacheStatus?.(meta);
      cb(applyItemOptions(cached.data as ClosetItem[], options), meta);
    });
  }

  const unsubscribe = watchInventory(
    JSON.stringify([uid, status, sort, maxItems]), q,
    (snap) => {
      if (!active) return;
      if (!snap.metadata.fromCache || snap.size > 0 || snap.metadata.hasPendingWrites) receivedSnapshot = true;
      pendingSnapshot = snap;
      if (scheduled === null) scheduled = setTimeout(flushSnapshot, 0);
    },
    (err) => {
      if (!active) return;
      if (__DEV__) {
        console.warn("[Items] listenToItems failed", err);
      }
      options?.onError?.("We couldn't load your closet. Please try again.");
    }
  );

  return () => {
    active = false;
    if (scheduled !== null) clearTimeout(scheduled);
    pendingSnapshot = null;
    unsubscribe();
  };
}

export async function safeMarkWorn(uid: string, itemId: string) {
  const { markItemWorn } = await import("./wearOutfit");
  const result = await markItemWorn({ uid, itemId, source: "item_detail" });
  if (result.alreadyMarked) throw new Error("Item already worn for this day.");
  return result;
}

export async function markWorn(uid: string, itemId: string) {
  return safeMarkWorn(uid, itemId);
}

export async function sendToLaundry(uid: string, itemId: string) {
  const ref = doc(db, "users", uid, "items", itemId);
  try {
    await updateDoc(ref, {
      status: "IN_LAUNDRY",
      laundryStatus: "in_laundry",
      laundryUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    alertItemMutationError(error);
    throw error;
  }
}

export async function markWashed(uid: string, itemId: string) {
  const ref = doc(db, "users", uid, "items", itemId);
  try {
    await updateDoc(ref, {
      status: "AVAILABLE",
      laundryStatus: "clean",
      wearCountSinceWash: 0,
      lastWashedDate: serverTimestamp(),
      lastWashedAt: serverTimestamp(),
      laundryUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    alertItemMutationError(error);
    throw error;
  }
}

export async function markNeedsWash(uid: string, itemId: string) {
  const ref = doc(db, "users", uid, "items", itemId);
  try {
    await updateDoc(ref, {
      status: "WORN",
      laundryStatus: "needs_wash",
      laundryUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    alertItemMutationError(error);
    throw error;
  }
}

function laundryStatusUpdatePayload(laundryStatus: LaundryStatus) {
  return {
    status: legacyStatusForLaundryStatus(laundryStatus),
    laundryStatus,
    ...(laundryStatus === "clean"
      ? {
          wearCountSinceWash: 0,
          lastWashedDate: serverTimestamp(),
          lastWashedAt: serverTimestamp(),
        }
      : {}),
    laundryUpdatedAt: serverTimestamp(),
  };
}

export async function confirmChatLaundry(uid: string, itemId: string, status: LaundryStatus, revision: string, current: () => boolean) {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || !itemId || itemId.includes("/") || !current()) throw new Error("Invalid request");
  const ref = doc(db, "users", uid, "items", itemId);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    const item = snap.data();
    if (auth.currentUser !== user || !current() || !snap.exists() || !item || item.deletedAt ||
        (item.userId && item.userId !== uid) || (item.ownerId && item.ownerId !== uid) ||
        laundryRevision(item) !== revision) throw new Error("This item changed. Ask again before updating it.");
    if (item.laundryStatus !== status) tx.update(ref, laundryStatusUpdatePayload(status));
  });
}

export async function updateLaundryStatus(uid: string, itemId: string, laundryStatus: LaundryStatus) {
  const ref = doc(db, "users", uid, "items", itemId);
  try {
    await updateDoc(ref, laundryStatusUpdatePayload(laundryStatus));
  } catch (error) {
    alertItemMutationError(error);
    throw error;
  }
}

export async function updateLaundryStatuses(uid: string, itemIds: string[], laundryStatus: LaundryStatus) {
  const uniqueItemIds = Array.from(new Set(itemIds.filter(Boolean)));
  if (!uniqueItemIds.length) return;

  const batch = writeBatch(db);
  uniqueItemIds.forEach((itemId) => {
    batch.update(doc(db, "users", uid, "items", itemId), laundryStatusUpdatePayload(laundryStatus));
  });
  try {
    await batch.commit();
  } catch (error) {
    alertItemMutationError(error);
    throw error;
  }
}
