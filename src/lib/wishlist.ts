import { useEffect, useSyncExternalStore } from "react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { useAuth } from "../hooks/useAuth";
import { app, auth, db } from "./firebase";
import {
  cleanProductReference,
  type ShoppingProductReference,
} from "../../shared/stylistShopping";
import type { ProductOption } from "../../shared/shoppingProducts";
import type { ShoppingProduct } from "../types/shoppingRecommendations";
import {
  normalizeWishlistIdentity,
  safeWishlistUrl,
  wishlistIdentityKey,
  type WishlistEvent,
  type WishlistIdentity,
  type WishlistItem,
} from "../../shared/wishlist";

type State = {
  uid: string | null;
  items: WishlistItem[];
  events: WishlistEvent[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
};
const empty: State = {
  uid: null,
  items: [],
  events: [],
  loading: false,
  error: null,
  hasMore: false,
};
let state: State = empty;
let stops: (() => void)[] = [];
let generation = 0;
let visibleLimit = 500;
const listeners = new Set<() => void>();
const pending = new Map<string, Promise<Record<string, unknown>>>();
const publish = (next: State) => {
  state = next;
  listeners.forEach((fn) => fn());
};
function switchAccount(uid: string | null) {
  if (state.uid === uid) return;
  stops.forEach((stop) => stop());
  stops = [];
  generation += 1;
  const epoch = generation;
  publish({ ...empty, uid, loading: !!uid });
  if (!uid) return;
  const current = () =>
    state.uid === uid && generation === epoch && auth.currentUser?.uid === uid;
  stops.push(
    onSnapshot(
      query(
        collection(db, "users", uid, "wishlist"),
        where("status", "in", ["saved", "purchased", "imported"]),
        orderBy("savedAt", "desc"),
        limit(visibleLimit + 1),
      ),
      (snap) => {
        if (current())
          publish({
            ...state,
            hasMore: snap.size > visibleLimit,
            items: snap.docs
              .slice(0, visibleLimit)
              .map((d) => ({ ...d.data(), id: d.id }) as WishlistItem)
              .filter((i) => i.ownerId === uid && i.status !== "removed"),
            loading: false,
            error: null,
          });
      },
      () => {
        if (current())
          publish({
            ...state,
            loading: false,
            error: "Your wishlist could not be loaded. Please try again.",
          });
      },
    ),
  );
  stops.push(
    onSnapshot(
      query(
        collection(db, "users", uid, "wishlistEvents"),
        orderBy("at", "desc"),
        limit(100),
      ),
      (snap) => {
        if (current())
          publish({
            ...state,
            events: snap.docs
              .map((d) => d.data() as WishlistEvent)
              .sort((a, b) => b.at - a.at),
          });
      },
      () => {
        if (current())
          publish({ ...state, error: "Shopping updates could not be loaded." });
      },
    ),
  );
  void (async () => {
    for (let page = 0; current(); page++) {
      const result = await wishlistAction({ op: "migrate" });
      if (result.complete) break;
      // Leave callable rate-limit headroom for user actions and allow cancellation.
      await new Promise((resolve) =>
        setTimeout(resolve, page % 40 === 39 ? 60000 : 1000),
      );
    }
  })().catch(() => {
    if (current())
      publish({
        ...state,
        error:
          "Some earlier saves could not be restored. Retry to finish restoring them.",
      });
  });
}
export function clearWishlistSession(expectedUid?: string | null) {
  if (expectedUid !== undefined && state.uid !== expectedUid) return;
  visibleLimit = 500;
  stops.forEach((stop) => stop());
  stops = [];
  generation += 1;
  publish(empty);
}
export function loadMoreWishlist() {
  const uid = auth.currentUser?.uid || null;
  const nextLimit = visibleLimit + 500;
  clearWishlistSession();
  visibleLimit = nextLimit;
  switchAccount(uid);
}
export function retryWishlist() {
  const uid = auth.currentUser?.uid || null;
  clearWishlistSession();
  switchAccount(uid);
}
export function useWishlist() {
  const { user } = useAuth();
  const uid = user?.uid || null;
  const snapshot = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => state,
    () => empty,
  );
  useEffect(() => {
    switchAccount(uid);
  }, [uid]);
  // Never expose a previous account's cached snapshot even for the render before effects.
  return snapshot.uid === uid ? snapshot : { ...empty, uid, loading: !!uid };
}
export async function wishlistAction(
  data: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in to use your wishlist.");
  const key = `${uid}:${JSON.stringify(data)}`;
  const running = pending.get(key);
  if (running) return running;
  const request = httpsCallable<
    Record<string, unknown>,
    Record<string, unknown>
  >(
    getFunctions(app),
    "wishlistAction",
  )(data)
    .then((response) => {
      if (auth.currentUser?.uid !== uid)
        throw new Error("Your account changed. Please try again.");
      return response.data;
    })
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
export function wishlistProductIdentity(
  product: ProductOption | ShoppingProduct,
): WishlistIdentity {
  const p = product as ProductOption & ShoppingProduct;
  const provider =
    p.sourceProvider ||
    (String(p.source) === "channel3" || p.id.startsWith("channel3-")
      ? "channel3"
      : p.id.startsWith("bookmark-")
        ? "bookmark"
        : p.source === "live"
          ? "serpapi"
          : "bookmark");
  const merchant =
    p.merchant ||
    p.retailer ||
    (() => {
      try {
        return new URL(p.merchantUrl || p.productUrl || p.url).hostname;
      } catch {
        return "unknown";
      }
    })();
  return normalizeWishlistIdentity({
    provider,
    productId: p.providerProductId || p.id.replace(/^channel3-/, ""),
    listingId: p.providerProductId || p.id.replace(/^channel3-/, ""),
    merchant,
    country: p.country || "US",
    currency: p.currency || "USD",
    selection:
      p.selectedOptions ||
      (p.colours?.length === 1 ? [{ name: "color", label: p.colours[0] }] : []),
  });
}
export function savedWishlistProduct(
  items: WishlistItem[],
  product: ProductOption | ShoppingProduct,
): WishlistItem | undefined {
  try {
    const key = wishlistIdentityKey(wishlistProductIdentity(product));
    return items.find(
      (i) =>
        i.identityKey === key ||
        ((i as WishlistItem & { legacy?: boolean }).legacy &&
          i.surfaceProductId === product.id),
    );
  } catch {
    return undefined;
  }
}
export async function saveWishlistProduct(
  product: ProductOption | ShoppingProduct,
) {
  const p = product as ProductOption & ShoppingProduct;
  const identity = wishlistProductIdentity(product);
  return wishlistAction({
    op: "save",
    identity,
    surfaceProductId: p.id,
    originalMerchantUrl: safeWishlistUrl(
      p.merchantUrl || p.productUrl || p.url,
    ),
    metadata: {
      name: p.title,
      brand: p.brand || "",
      category: p.category || "",
      colors: p.colours || [],
      imageUrl: p.imageUrl || null,
    },
  });
}
export async function toggleWishlistProduct(
  items: WishlistItem[],
  product: ProductOption | ShoppingProduct,
) {
  const existing = savedWishlistProduct(items, product);
  return existing
    ? wishlistAction({ op: "remove", id: existing.id })
    : saveWishlistProduct(product);
}

export function wishlistReferenceIdentity(
  reference: ShoppingProductReference,
): WishlistIdentity {
  const ref = cleanProductReference(reference);
  if (!ref) throw new Error("This product reference is incomplete.");
  return normalizeWishlistIdentity({
    ...ref,
    listingId: ref.productId,
    selection: ref.selectedOptions || [],
  });
}
export function savedWishlistReference(
  items: WishlistItem[],
  reference: ShoppingProductReference,
): WishlistItem | undefined {
  try {
    const key = wishlistIdentityKey(wishlistReferenceIdentity(reference));
    return items.find((i) => i.identityKey === key);
  } catch {
    return undefined;
  }
}
export async function toggleWishlistReference(
  items: WishlistItem[],
  reference: ShoppingProductReference,
) {
  const existing = savedWishlistReference(items, reference);
  return existing
    ? wishlistAction({ op: "remove", id: existing.id })
    : wishlistAction({
        op: "save",
        identity: wishlistReferenceIdentity(reference),
        surfaceProductId: `${reference.provider}-${reference.productId}`,
        originalMerchantUrl: safeWishlistUrl(reference.productUrl),
      });
}
