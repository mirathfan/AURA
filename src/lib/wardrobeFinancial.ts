import { cacheKey } from "./personalStaging";
import { useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { app, auth, db } from "./firebase";
import { useAuth } from "../hooks/useAuth";
import {
  clearFinancialAnalysisCache,
  type PurchaseRecord,
  type WardrobeWearEvent,
  type WearSummary,
} from "../../shared/wardrobeFinancial";
import { ownedWearIds } from "../../shared/wardrobeWear";

type FinancialState = {
  uid: string | null;
  purchases: PurchaseRecord[];
  wears: WearSummary[];
  hideMoney: boolean;
  migrationComplete: boolean;
  loading: boolean;
  error: string | null;
  hasMore: boolean;
};
const empty: FinancialState = {
  uid: null,
  purchases: [],
  wears: [],
  hideMoney: false,
  migrationComplete: false,
  loading: true,
  error: null,
  hasMore: false,
};
let state = empty,
  epoch = 0,
  visibleLimit = 500;
let stops: (() => void)[] = [];
const additionalWears = new Map<string, Promise<Record<string, unknown>>>();
const listeners = new Set<() => void>(),
  inFlight = new Map<string, Promise<Record<string, unknown>>>();
const publish = (value: FinancialState) => {
  state = value;
  listeners.forEach((fn) => fn());
};
export const financialTimezone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export async function financialAction(
  data: Record<string, unknown>,
  expectedUid = auth.currentUser?.uid,
): Promise<Record<string, unknown>> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== expectedUid)
    throw new Error(
      "Sign in to your account to update purchase and wear information.",
    );
  const key = `${uid}:${JSON.stringify(data)}`,
    pending = inFlight.get(key);
  if (pending) return pending;
  const request = httpsCallable<
    Record<string, unknown>,
    Record<string, unknown>
  >(
    getFunctions(app, "us-central1"),
    "wardrobeFinancialAction",
  )({ ...data, timezone: financialTimezone() })
    .then((result) => {
      if (auth.currentUser?.uid !== uid)
        throw new Error("Account changed. Reopen your wardrobe.");
      return result.data;
    })
    .finally(() => {
      if (inFlight.get(key) === request) inFlight.delete(key);
    });
  inFlight.set(key, request);
  return request;
}
export function clearFinancialSession(expectedUid?: string | null) {
  if (expectedUid !== undefined && state.uid !== expectedUid) return;
  const previous = state.uid;
  stops.forEach((stop) => stop());
  stops = [];
  epoch++;
  visibleLimit = 500;
  inFlight.clear();
  additionalWears.clear();
  clearFinancialAnalysisCache(previous || undefined);
  publish({ ...empty, loading: false });
}
function switchFinancialAccount(uid: string | null, force = false) {
  if (!force && state.uid === uid) return;
  stops.forEach((stop) => stop());
  stops = [];
  const generation = ++epoch;
  clearFinancialAnalysisCache();
  publish({ ...empty, uid, loading: !!uid });
  if (!uid) return;
  const current = () =>
    state.uid === uid && epoch === generation && auth.currentUser?.uid === uid;
  const loaded = new Set<string>(),
    more = new Set<string>();
  const failure = () => {
    if (current())
      publish({
        ...state,
        loading: false,
        error: "Purchase and wear information could not be loaded. Try again.",
      });
  };
  for (const kind of ["purchases", "wearSummaries"] as const)
    stops.push(
      onSnapshot(
        query(
          collection(db, "users", uid, kind),
          orderBy("__name__"),
          limit(visibleLimit + 1),
        ),
        (snap) => {
          if (!current()) return;
          loaded.add(kind);
          if (snap.size > visibleLimit) more.add(kind);
          else more.delete(kind);
          const rows = snap.docs
            .slice(0, visibleLimit)
            .map((d) => ({
              ...d.data(),
              ...(kind === "purchases" ? { id: d.id } : { itemId: d.id }),
            }));
          publish({
            ...state,
            ...(kind === "purchases"
              ? { purchases: rows as PurchaseRecord[] }
              : { wears: rows as WearSummary[] }),
            hasMore: more.size > 0,
            loading: loaded.size < 2,
            error: null,
          });
        },
        failure,
      ),
    );
  stops.push(
    onSnapshot(
      collection(db, "users", uid, "financialState"),
      (snap) => {
        if (!current()) return;
        publish({
          ...state,
          hideMoney:
            snap.docs.find((d) => d.id === "settings")?.get("hideMoney") ===
            true,
          migrationComplete:
            snap.docs.find((d) => d.id === "migration")?.get("complete") ===
            true,
        });
      },
      failure,
    ),
  );
  void (async () => {
    let page = 0;
    while (current()) {
      const result = await financialAction({ op: "migrate" }, uid);
      if (result.complete) break;
      page++;
      await new Promise((resolve) =>
        setTimeout(resolve, page % 35 === 0 ? 60000 : 1200),
      );
    }
  })().catch(() => {
    if (current())
      publish({
        ...state,
        error:
          "Earlier wear records need another attempt to finish restoring. Current purchases remain available.",
      });
  });
}
export function loadMoreFinancialRecords() {
  visibleLimit += 500;
  switchFinancialAccount(state.uid, true);
}
export function retryFinancialRecords() {
  switchFinancialAccount(state.uid, true);
}
export function useFinancialState() {
  const uid = useAuth().user?.uid || null;
  useEffect(() => {
    switchFinancialAccount(uid);
  }, [uid]);
  const value = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
    () => empty,
  );
  return value.uid === uid ? value : { ...empty, uid };
}
export function subscribeGarmentWears(
  uid: string,
  itemId: string,
  count: number,
  update: (events: WardrobeWearEvent[], hasMore: boolean) => void,
  error: () => void,
) {
  let active = true;
  const stop = onSnapshot(
    query(
      collection(db, "users", uid, "wearEvents"),
      where("version", "==", 1),
      where("itemIds", "array-contains", itemId),
      orderBy("at", "desc"),
      limit(count + 1),
    ),
    (snap) => {
      if (active && auth.currentUser?.uid === uid)
        update(
          snap.docs
            .slice(0, count)
            .map((d) => ({ ...d.data(), id: d.id }) as WardrobeWearEvent),
          snap.size > count,
        );
    },
    () => {
      if (active && auth.currentUser?.uid === uid) error();
    },
  );
  return () => {
    active = false;
    stop();
  };
}
/** Extra wears retain a small operation ID across an ambiguous network result or relaunch. No financial data is cached. */
export function recordAdditionalWear(
  uid: string,
  itemIds: string[],
  dateKey: string,
) {
  const ids = ownedWearIds(itemIds),
    storageKey = cacheKey(`aura.pendingWear.${uid}.${dateKey}.${ids.join(",")}`);
  const pending = additionalWears.get(storageKey);
  if (pending) return pending;
  const request = (async () => {
    let id = await AsyncStorage.getItem(storageKey);
    if (!id) {
      id = `wear-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      await AsyncStorage.setItem(storageKey, id);
    }
    const result = await financialAction(
      {
        op: "wear",
        itemIds: ids,
        dateKey,
        actionId: id,
        source: "purchase_history",
      },
      uid,
    );
    await AsyncStorage.removeItem(storageKey);
    return result;
  })().finally(() => {
    if (additionalWears.get(storageKey) === request)
      additionalWears.delete(storageKey);
  });
  additionalWears.set(storageKey, request);
  return request;
}

/** Permanent account deletion removes remaining non-financial retry receipts. */
export async function deleteFinancialDeviceReceipts(uid: string) {
  clearFinancialSession(uid);
  const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(cacheKey(`aura.pendingWear.${uid}.`)));
  await AsyncStorage.multiRemove(keys);
}
