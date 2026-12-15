/** Private bookmark state and deterministic, provider-neutral observation rules. */
import { currencyDigits, moneyToMinor } from "./stylistShopping";

export type WishlistIdentity = {
  provider: "channel3" | "serpapi" | "bookmark";
  productId: string;
  merchant: string;
  listingId: string;
  country: string;
  currency: string;
  selection: { name: string; label: string }[];
};
export type WishlistStock =
  | "available"
  | "out_of_stock"
  | "unknown"
  | "region_unavailable"
  | "removed"
  | "unverified";
export type WishlistObservation = {
  id: string;
  identityKey: string;
  at: number;
  priceMinor: number | null;
  currency: string;
  stock: WishlistStock;
  sizeStock: WishlistStock;
  selectedSize: string | null;
  reliability: "verified" | "listed" | "unknown";
  source: "merchant" | "provider" | "fixture";
};
export type WishlistAlerts = {
  enabled: boolean;
  priceDrop: boolean;
  target: boolean;
  percent: number | null;
  restock: boolean;
  sizeRestock: boolean;
  snoozedUntil: number;
  cooldownMs: number;
};
export type WishlistEventType =
  "price_drop" | "target" | "percentage" | "restock" | "size_restock";
export type WishlistEvent = {
  id: string;
  itemId: string;
  type: WishlistEventType;
  at: number;
  observationId: string;
  previousMinor: number | null;
  currentMinor: number | null;
  currency: string;
  size: string | null;
  read: boolean;
  delivery: "pending" | "mocked" | "suppressed";
};
export type WishlistMetadata = {
  name: string;
  brand: string;
  category: string;
  colors: string[];
  imageUrl: string | null;
  imageRetentionAllowed: boolean;
  merchantReference: string | null;
};
export type WishlistItem = {
  id: string;
  ownerId: string;
  identity: WishlistIdentity;
  identityKey: string;
  surfaceProductId: string;
  status: "saved" | "purchased" | "imported" | "removed";
  savedAt: number;
  updatedAt: number;
  bookmark: { name: string; notes: string; originalMerchantUrl: string | null };
  metadata: WishlistMetadata | null;
  retention: "bookmark_only" | "permitted";
  preferredSize: string | null;
  targetMinor: number | null;
  alerts: WishlistAlerts;
  history: WishlistObservation[];
  latest: WishlistObservation | null;
  priceAtSaveMinor: number | null;
  firstObservedMinor: number | null;
  lowestMinor: number | null;
  highestMinor: number | null;
  lastPriceObservation?: WishlistObservation | null;
  previousEligibleMinor?: number | null;
  lastCheckedAt: number | null;
  lastVerifiedAt: number | null;
  alertState: {
    targetArmed: boolean;
    percentArmed: boolean;
    lastEventAt: Partial<Record<WishlistEventType, number>>;
  };
  purchase: {
    confirmedAt: number;
    date: string;
    amountMinor: number | null;
    currency: string;
    retailer: string;
    size: string | null;
    variant: string;
    importId: string;
  } | null;
  ownedItemId: string | null;
};
export const DEFAULT_WISHLIST_ALERTS: WishlistAlerts = {
  enabled: false,
  priceDrop: false,
  target: false,
  percent: null,
  restock: false,
  sizeRestock: false,
  snoozedUntil: 0,
  cooldownMs: 6 * 3600000,
};
export const WISHLIST_HISTORY_LIMIT = 96;
export const WISHLIST_FRESH_MS = 15 * 60000;
const text = (x: unknown, max = 160) =>
  typeof x === "string" ? x.trim().slice(0, max) : "";
export function safeWishlistUrl(value: unknown): string | null {
  try {
    const u = new URL(String(value));
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      !u.hostname.includes(".") ||
      /(^|\.)(localhost|local|internal|test|invalid)$/.test(u.hostname) ||
      /^\d|:/.test(u.hostname)
    )
      return null;
    // A bookmark is an original merchant URL, never a provider redirect or credential-bearing link.
    if (/(^|\.)(trychannel3\.com|channel3\.ai)$/.test(u.hostname)) return null;
    for (const key of [...u.searchParams.keys()])
      if (/token|secret|password|api.?key|^utm_|^fbclid$|^gclid$/i.test(key))
        u.searchParams.delete(key);
    u.hash = "";
    return u.toString().length <= 2048 ? u.toString() : null;
  } catch {
    return null;
  }
}
/** Only an explicit regional URL segment establishes a bookmark's storefront. */
export function wishlistStorefrontCountry(url: string): string {
  try {
    const u = new URL(url);
    const first = u.pathname.split("/").filter(Boolean)[0] || "";
    const locale = /^[a-z]{2}-([a-z]{2})$/i.exec(first)?.[1];
    const candidates = [
      locale || first,
      u.hostname.split(".")[0],
      u.hostname.split(".").at(-1),
    ];
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    for (const value of candidates) {
      const code = value?.toUpperCase() === "UK" ? "GB" : value?.toUpperCase();
      if (
        code &&
        /^[A-Z]{2}$/.test(code) &&
        !["ZZ", "EU", "UN", "AC", "TA"].includes(code) &&
        names.of(code) !== code
      )
        return code;
    }
  } catch {
    /* Unknown market remains explicit instead of assuming US. */
  }
  return "ZZ";
}
export function normalizeWishlistIdentity(value: unknown): WishlistIdentity {
  const v = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  if (!["channel3", "serpapi", "bookmark"].includes(String(v.provider)))
    throw new Error("Invalid provider.");
  const identityText = (x: unknown) => (typeof x === "string" ? x.trim() : "");
  const productId = identityText(v.productId);
  const listingId = identityText(v.listingId) || productId;
  const merchant = identityText(v.merchant).toLowerCase();
  const country = text(v.country).toUpperCase();
  const currency = text(v.currency).toUpperCase();
  if (
    !productId ||
    productId.length > 160 ||
    listingId.length > 160 ||
    merchant.length > 160 ||
    /[\u0000-\u001f/]/.test(productId) ||
    !merchant ||
    !/^[A-Z]{2}$/.test(country) ||
    !/^[A-Z]{3}$/.test(currency)
  )
    throw new Error("Incomplete product identity.");
  if (
    v.selection !== undefined &&
    (!Array.isArray(v.selection) || v.selection.length > 12)
  )
    throw new Error("Invalid variant selection.");
  const selection = Array.isArray(v.selection)
    ? v.selection
        .slice(0, 12)
        .map((raw) => {
          const x = raw as Record<string, unknown>;
          return {
            name: identityText(x?.name).toLowerCase(),
            label: identityText(x?.label).toLowerCase(),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];
  if (
    selection.some(
      (s, i) =>
        !s.name ||
        !s.label ||
        s.name.length > 80 ||
        s.label.length > 100 ||
        (i > 0 && s.name === selection[i - 1].name),
    )
  )
    throw new Error("Invalid variant selection.");
  return {
    provider: v.provider as WishlistIdentity["provider"],
    productId,
    merchant,
    listingId,
    country,
    currency,
    selection,
  };
}
export function wishlistIdentityKey(identity: WishlistIdentity): string {
  return JSON.stringify(normalizeWishlistIdentity(identity));
}
export function wishlistSize(identity: WishlistIdentity): string | null {
  return (
    identity.selection.find((s) => /^(size|shoe size|waist)$/.test(s.name))
      ?.label || null
  );
}
export function wishlistMinor(value: unknown, currency: string): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1e9
  )
    return null;
  const minor = moneyToMinor(value, currency);
  return typeof minor === "number" && Number.isSafeInteger(minor)
    ? minor
    : null;
}
export function wishlistMoney(
  minor: number | null | undefined,
  currency: string,
): string {
  if (minor == null || !Number.isSafeInteger(minor)) return "Price unknown";
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(
      minor / 10 ** (currencyDigits(currency) ?? 2),
    );
  } catch {
    return `${minor / 10 ** (currencyDigits(currency) ?? 2)} ${currency}`;
  }
}
export function validMinor(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 1e11
  );
}
export function normalizeWishlistAlerts(
  raw: unknown,
  previous = DEFAULT_WISHLIST_ALERTS,
): WishlistAlerts {
  if (!raw || typeof raw !== "object") return { ...previous };
  const v = raw as Record<string, unknown>;
  for (const key of Object.keys(v))
    if (!(key in DEFAULT_WISHLIST_ALERTS))
      throw new Error("Invalid alert preference.");
  const result = { ...previous, ...v } as WishlistAlerts;
  for (const key of [
    "enabled",
    "priceDrop",
    "target",
    "restock",
    "sizeRestock",
  ] as const)
    if (typeof result[key] !== "boolean")
      throw new Error("Invalid alert setting.");
  if (
    result.percent !== null &&
    (!Number.isInteger(result.percent) ||
      result.percent < 1 ||
      result.percent > 99)
  )
    throw new Error("Percentage must be 1–99.");
  if (
    !Number.isSafeInteger(result.snoozedUntil) ||
    result.snoozedUntil < 0 ||
    !Number.isSafeInteger(result.cooldownMs) ||
    result.cooldownMs < 0 ||
    result.cooldownMs > 30 * 86400000
  )
    throw new Error("Invalid alert timing.");
  return result;
}
export function createWishlistItem(input: {
  id: string;
  ownerId: string;
  identity: WishlistIdentity;
  surfaceProductId: string;
  now: number;
  name?: string;
  url?: string;
  metadata?: WishlistMetadata | null;
  permitted?: boolean;
}): WishlistItem {
  const identity = normalizeWishlistIdentity(input.identity);
  return {
    id: input.id,
    ownerId: input.ownerId,
    identity,
    identityKey: wishlistIdentityKey(identity),
    surfaceProductId: text(input.surfaceProductId),
    status: "saved",
    savedAt: input.now,
    updatedAt: input.now,
    bookmark: {
      name: text(input.name, 160),
      notes: "",
      originalMerchantUrl: safeWishlistUrl(input.url),
    },
    metadata: input.permitted ? input.metadata || null : null,
    retention: input.permitted ? "permitted" : "bookmark_only",
    preferredSize: wishlistSize(identity),
    targetMinor: null,
    alerts: { ...DEFAULT_WISHLIST_ALERTS },
    history: [],
    latest: null,
    lastPriceObservation: null,
    previousEligibleMinor: null,
    priceAtSaveMinor: null,
    firstObservedMinor: null,
    lowestMinor: null,
    highestMinor: null,
    lastCheckedAt: null,
    lastVerifiedAt: null,
    alertState: { targetArmed: true, percentArmed: true, lastEventAt: {} },
    purchase: null,
    ownedItemId: null,
  };
}
export function verifiedWishlistObservation(
  item: WishlistItem,
  o: WishlistObservation,
  now: number,
): boolean {
  const stocks: WishlistStock[] = [
    "available",
    "out_of_stock",
    "unknown",
    "region_unavailable",
    "removed",
    "unverified",
  ];
  return (
    o.identityKey === item.identityKey &&
    o.currency === item.identity.currency &&
    o.reliability === "verified" &&
    ["merchant", "fixture"].includes(o.source) &&
    Number.isSafeInteger(o.at) &&
    now - o.at <= WISHLIST_FRESH_MS &&
    o.at <= now + 60000 &&
    (o.priceMinor === null || validMinor(o.priceMinor)) &&
    typeof o.id === "string" &&
    !!o.id &&
    o.id.length <= 160 &&
    stocks.includes(o.stock) &&
    stocks.includes(o.sizeStock) &&
    o.selectedSize === wishlistSize(item.identity)
  );
}
export function wishlistPriceHistory(
  item: WishlistItem,
): WishlistObservation[] {
  return item.history
    .filter((o) => o.priceMinor !== null)
    .filter(
      (o, index, rows) =>
        index === 0 || o.priceMinor !== rows[index - 1].priceMinor,
    );
}
export function wishlistSizeLabel(size: string | null): string {
  return size && /^(xxxs|xxs|xs|s|m|l|xl|xxl|xxxl|[2-6]xl)$/i.test(size)
    ? size.toUpperCase()
    : size || "";
}
export function wishlistPriceStatus(
  item: WishlistItem,
  now = Date.now(),
): "verified" | "listed" | "stale" | "unknown" {
  if (!item.latest || item.latest.priceMinor === null) return "unknown";
  if (now - item.latest.at > WISHLIST_FRESH_MS) return "stale";
  return verifiedWishlistObservation(item, item.latest, now)
    ? "verified"
    : "listed";
}
export function applyWishlistObservation(
  item: WishlistItem,
  observation: WishlistObservation,
  now: number,
): { item: WishlistItem; events: WishlistEvent[] } {
  if (
    item.status !== "saved" ||
    item.retention !== "permitted" ||
    observation.identityKey !== item.identityKey ||
    observation.currency !== item.identity.currency ||
    (item.latest && observation.at <= item.latest.at) ||
    !verifiedWishlistObservation(item, observation, now)
  )
    return { item, events: [] };
  const previous = item.latest;
  const price = observation.priceMinor;
  const eligiblePrevious =
    previous && verifiedWishlistObservation(item, previous, previous.at)
      ? previous
      : null;
  const lastPrice =
    item.lastPriceObservation ||
    [...item.history]
      .reverse()
      .find(
        (o) =>
          o.priceMinor !== null && verifiedWishlistObservation(item, o, o.at),
      ) ||
    null;
  const state = {
    ...item.alertState,
    lastEventAt: { ...item.alertState.lastEventAt },
  };
  const result: WishlistItem = {
    ...item,
    latest: observation,
    lastCheckedAt: now,
    lastVerifiedAt: observation.at,
    alertState: state,
  };
  const changed =
    !previous ||
    previous.priceMinor !== price ||
    previous.stock !== observation.stock ||
    previous.sizeStock !== observation.sizeStock;
  result.history = changed
    ? [...item.history, observation].slice(-WISHLIST_HISTORY_LIMIT)
    : item.history;
  if (price !== null) {
    result.previousEligibleMinor = lastPrice?.priceMinor ?? null;
    result.lastPriceObservation = observation;
    result.firstObservedMinor = item.firstObservedMinor ?? price;
    result.priceAtSaveMinor =
      item.priceAtSaveMinor ??
      (observation.at >= item.savedAt &&
      observation.at - item.savedAt <= WISHLIST_FRESH_MS
        ? price
        : null);
    result.lowestMinor = Math.min(item.lowestMinor ?? price, price);
    result.highestMinor = Math.max(item.highestMinor ?? price, price);
  }
  const events: WishlistEvent[] = [];
  const enabled = item.alerts.enabled && now >= item.alerts.snoozedUntil;
  const emit = (type: WishlistEventType) => {
    const last = state.lastEventAt[type];
    if (!enabled || (last !== undefined && now - last < item.alerts.cooldownMs))
      return;
    state.lastEventAt[type] = now;
    events.push({
      id: `${item.id}:${type}:${observation.id}`,
      itemId: item.id,
      type,
      at: observation.at,
      observationId: observation.id,
      previousMinor: lastPrice?.priceMinor ?? null,
      currentMinor: price,
      currency: observation.currency,
      size: item.preferredSize,
      read: false,
      delivery: "pending",
    });
  };
  if (
    price !== null &&
    lastPrice?.priceMinor != null &&
    price < lastPrice.priceMinor &&
    item.alerts.priceDrop
  )
    emit("price_drop");
  if (price !== null && item.targetMinor !== null) {
    if (price > item.targetMinor) state.targetArmed = true;
    else if (state.targetArmed) {
      if (item.alerts.target) emit("target");
      state.targetArmed = false;
    }
  }
  if (
    price !== null &&
    result.priceAtSaveMinor !== null &&
    result.priceAtSaveMinor > 0 &&
    item.alerts.percent !== null
  ) {
    const qualifies =
      (result.priceAtSaveMinor - price) * 100 >=
      result.priceAtSaveMinor * item.alerts.percent;
    if (!qualifies) state.percentArmed = true;
    else if (state.percentArmed) {
      emit("percentage");
      state.percentArmed = false;
    }
  }
  if (
    eligiblePrevious?.stock === "out_of_stock" &&
    observation.stock === "available" &&
    item.alerts.restock
  )
    emit("restock");
  if (
    item.preferredSize &&
    observation.selectedSize === item.preferredSize &&
    eligiblePrevious?.selectedSize === item.preferredSize &&
    eligiblePrevious.sizeStock === "out_of_stock" &&
    observation.sizeStock === "available" &&
    item.alerts.sizeRestock
  )
    emit("size_restock");
  return { item: result, events };
}
export function updateWishlistPreferences(
  item: WishlistItem,
  patch: {
    targetMinor?: number | null;
    alerts?: Partial<WishlistAlerts>;
    notes?: string;
    name?: string;
  },
  now: number,
): WishlistItem {
  if (
    patch.targetMinor !== undefined &&
    patch.targetMinor !== null &&
    !validMinor(patch.targetMinor)
  )
    throw new Error("Invalid target price.");
  const alerts = normalizeWishlistAlerts(patch.alerts, item.alerts);
  const targetMinor =
    patch.targetMinor === undefined ? item.targetMinor : patch.targetMinor;
  const changed =
    targetMinor !== item.targetMinor ||
    JSON.stringify(alerts) !== JSON.stringify(item.alerts);
  return {
    ...item,
    alerts,
    targetMinor,
    updatedAt: now,
    bookmark: {
      ...item.bookmark,
      ...(patch.notes !== undefined ? { notes: text(patch.notes, 2000) } : {}),
      ...(patch.name !== undefined ? { name: text(patch.name, 160) } : {}),
    },
    alertState: changed
      ? {
          ...item.alertState,
          targetArmed:
            item.latest?.priceMinor == null ||
            targetMinor === null ||
            item.latest.priceMinor > targetMinor,
          percentArmed:
            item.latest?.priceMinor == null ||
            item.priceAtSaveMinor === null ||
            alerts.percent === null ||
            (item.priceAtSaveMinor - item.latest.priceMinor) * 100 <
              item.priceAtSaveMinor * alerts.percent,
        }
      : item.alertState,
  };
}
export function wishlistEventMessage(event: WishlistEvent): string {
  if (event.type === "target")
    return `Your target price has been reached: ${wishlistMoney(event.currentMinor, event.currency)}.`;
  if (event.type === "size_restock")
    return `Your selected size ${wishlistSizeLabel(event.size)} is available again.`;
  if (event.type === "restock") return "Your saved product is available again.";
  return `Your saved product dropped from ${wishlistMoney(event.previousMinor, event.currency)} to ${wishlistMoney(event.currentMinor, event.currency)}.`;
}
export type WishlistSort =
  | "recent"
  | "price_low"
  | "price_high"
  | "dropped"
  | "target"
  | "size"
  | "brand"
  | "category";
export function sortWishlist(
  items: WishlistItem[],
  sort: WishlistSort,
  now = Date.now(),
): WishlistItem[] {
  const active = items.filter((i) => i.status !== "removed");
  const filtered = active.filter((i) =>
    sort === "dropped"
      ? wishlistPriceStatus(i, now) === "verified" &&
        i.latest?.priceMinor != null &&
        i.priceAtSaveMinor != null &&
        i.latest.priceMinor < i.priceAtSaveMinor
      : sort === "target"
        ? wishlistPriceStatus(i, now) === "verified" &&
          i.targetMinor !== null &&
          i.latest!.priceMinor! <= i.targetMinor
        : sort === "size"
          ? !!i.latest &&
            verifiedWishlistObservation(i, i.latest, now) &&
            !!i.preferredSize &&
            i.latest.selectedSize === i.preferredSize &&
            i.latest.sizeStock === "available"
          : true,
  );
  return filtered.sort((a, b) => {
    if (sort === "price_low" || sort === "price_high") {
      if (a.identity.currency !== b.identity.currency)
        return a.identity.currency.localeCompare(b.identity.currency);
      if (a.latest?.priceMinor == null) return 1;
      if (b.latest?.priceMinor == null) return -1;
      return (
        (a.latest.priceMinor - b.latest.priceMinor) *
        (sort === "price_high" ? -1 : 1)
      );
    }
    if (sort === "brand" || sort === "category")
      return (a.metadata?.[sort] || "").localeCompare(b.metadata?.[sort] || "");
    return b.savedAt - a.savedAt;
  });
}
