import { assertSharedWishlistPath } from "../shared/sharedWishlistTransaction";
import {
  applyWishlistObservation,
  createWishlistItem,
  DEFAULT_WISHLIST_ALERTS,
  normalizeWishlistAlerts,
  normalizeWishlistIdentity,
  safeWishlistUrl,
  sortWishlist,
  updateWishlistPreferences,
  wishlistIdentityKey,
  wishlistMinor,
  wishlistPriceStatus,
  wishlistPriceHistory,
  type WishlistItem,
  type WishlistObservation,
} from "../../../shared/wishlist";
import {
  canLeaseMonitor,
  DEFAULT_WISHLIST_MONITOR_POLICY,
  monitorAfterAttempt,
  monitorBudgetAllows,
  monitoringForecast,
  monitorPriority,
} from "../../../shared/wishlistMonitoring";
const now = 1796472000000;
const identity = normalizeWishlistIdentity({
  provider: "channel3",
  productId: "fixture-jacket",
  merchant: "merchant.example",
  listingId: "offer-1",
  country: "US",
  currency: "USD",
  selection: [
    { name: "Color", label: "Chocolate" },
    { name: "Size", label: "L" },
  ],
});
function item(): WishlistItem {
  const i = createWishlistItem({
    id: "one",
    ownerId: "private-one",
    identity,
    surfaceProductId: "channel3-fixture-jacket",
    now,
    permitted: true,
  });
  return {
    ...i,
    targetMinor: 8000,
    alerts: {
      ...DEFAULT_WISHLIST_ALERTS,
      enabled: true,
      target: true,
      cooldownMs: 0,
    },
  };
}
function obs(
  price: number | null,
  at = now,
  extra: Partial<WishlistObservation> = {},
): WishlistObservation {
  return {
    id: String(at),
    identityKey: wishlistIdentityKey(identity),
    at,
    priceMinor: price,
    currency: "USD",
    stock: "unknown",
    sizeStock: "unknown",
    selectedSize: "l",
    reliability: "verified",
    source: "fixture",
    ...extra,
  };
}
function sequence(prices: (number | null)[], i = item()) {
  const events = [];
  for (const [n, p] of prices.entries()) {
    const r = applyWishlistObservation(
      i,
      obs(p, now + n * 1000),
      now + n * 1000,
    );
    i = r.item;
    events.push(...r.events);
  }
  return { item: i, events };
}
describe("wishlist identity and private bookmarks", () => {
  test("saves a minimal bookmark without provider snapshots", () => {
    const i = createWishlistItem({
      id: "a",
      ownerId: "u",
      identity,
      surfaceProductId: "x",
      now,
      metadata: {
        name: "provider",
        brand: "",
        category: "",
        colors: [],
        imageUrl: "https://image.example/a.jpg",
        imageRetentionAllowed: false,
        merchantReference: null,
      },
    });
    expect(i.metadata).toBeNull();
    expect(i.retention).toBe("bookmark_only");
  });
  test("option order and case deduplicate", () =>
    expect(
      wishlistIdentityKey({
        ...identity,
        selection: [
          { name: "SIZE", label: "L" },
          { name: "COLOR", label: "Chocolate" },
        ],
      }),
    ).toBe(wishlistIdentityKey(identity)));
  test.each([
    ["productId", "different"],
    ["listingId", "offer-2"],
    ["merchant", "different.example"],
    ["country", "GB"],
    ["currency", "GBP"],
  ])("%s distinguishes saved products", (key, value) =>
    expect(wishlistIdentityKey({ ...identity, [key]: value })).not.toBe(
      wishlistIdentityKey(identity),
    ),
  );
  test.each(["Size", "Color"])(
    "different %s is a deliberate separate variant",
    (name) =>
      expect(
        wishlistIdentityKey({
          ...identity,
          selection: identity.selection.map((s) =>
            s.name === name.toLowerCase() ? { ...s, label: "different" } : s,
          ),
        }),
      ).not.toBe(wishlistIdentityKey(identity)),
  );
  test("rejects duplicate option names", () =>
    expect(() =>
      normalizeWishlistIdentity({
        ...identity,
        selection: [
          { name: "size", label: "l" },
          { name: "size", label: "m" },
        ],
      }),
    ).toThrow());
  test("retains user notes and target without retaining provider metadata", () => {
    const i = updateWishlistPreferences(
      item(),
      { notes: "Try on first", name: "My jacket", targetMinor: 7500 },
      now,
    );
    expect(i.bookmark.notes).toBe("Try on first");
    expect(i.targetMinor).toBe(7500);
  });
  test.each([
    "http://merchant.example/a",
    "https://127.0.0.1/a",
    "https://user:pass@merchant.example/a",
    "https://merchant.local/a",
    "https://api.trychannel3.com/a",
  ])("blocks unsafe or provider redirect %s", (url) =>
    expect(safeWishlistUrl(url)).toBeNull(),
  );
  test("sanitizes merchant URL while retaining selected variant", () =>
    expect(
      safeWishlistUrl(
        "https://merchant.example/a?v1=7&utm_source=x&token=secret",
      ),
    ).toBe("https://merchant.example/a?v1=7"));
});
describe("money and real bounded observations", () => {
  test.each([
    [119, "USD", 11900],
    [119, "JPY", 119],
    [1.234, "KWD", 1234],
    [0, "USD", 0],
  ])("minor currency %s %s", (a, c, expected) =>
    expect(wishlistMinor(a, c as string)).toBe(expected),
  );
  test.each([undefined, null, "119", NaN, Infinity, -1, 1.001])(
    "rejects missing/invalid amount %s",
    (a) => expect(wishlistMinor(a, "USD")).toBeNull(),
  );
  test("tracks first/save/latest/low/high without MSRP", () => {
    const r = sequence([11900, 10900, 12900, 9900]);
    expect([
      r.item.firstObservedMinor,
      r.item.priceAtSaveMinor,
      r.item.latest?.priceMinor,
      r.item.lowestMinor,
      r.item.highestMinor,
    ]).toEqual([11900, 11900, 9900, 9900, 12900]);
  });
  test("unchanged observations do not inflate history", () =>
    expect(sequence([11900, 11900, 11900]).item.history).toHaveLength(1));
  test("bounds history", () =>
    expect(
      sequence(Array.from({ length: 140 }, (_, n) => 12000 - n)).item.history,
    ).toHaveLength(96));
  test("missing price is unknown, never zero", () => {
    const r = sequence([11900, null]);
    expect(r.item.latest?.priceMinor).toBeNull();
    expect(r.item.lowestMinor).toBe(11900);
    expect(r.events).toHaveLength(0);
  });
  test("bookmark-only retention does not collect observations", () =>
    expect(
      sequence([11900, 7900], { ...item(), retention: "bookmark_only" }).item
        .history,
    ).toEqual([]));
  test("labels stale price honestly", () =>
    expect(wishlistPriceStatus(sequence([11900]).item, now + 3600000)).toBe(
      "stale",
    ));
});
describe("zero false-positive price and restock transitions", () => {
  test("119/109/99/79/79 produces exactly one target", () =>
    expect(
      sequence([11900, 10900, 9900, 7900, 7900]).events.map((e) => e.type),
    ).toEqual(["target"]));
  test("rise and later fall rearms", () =>
    expect(
      sequence([11900, 7900, 9000, 7900]).events.filter(
        (e) => e.type === "target",
      ),
    ).toHaveLength(2));
  test("price increases and unchanged conditions do not drop", () =>
    expect(
      sequence([11900, 12900, 12900], {
        ...item(),
        alerts: { ...item().alerts, priceDrop: true },
      }).events,
    ).toHaveLength(0));
  test("decrease has exact integer amounts", () => {
    const r = sequence([11900, 10900], {
      ...item(),
      alerts: { ...item().alerts, priceDrop: true },
    });
    expect(r.events[0]).toMatchObject({
      type: "price_drop",
      previousMinor: 11900,
      currentMinor: 10900,
    });
  });
  test("percentage threshold and repeated readings", () => {
    const r = sequence([10000, 9100, 9000, 9000], {
      ...item(),
      alerts: { ...item().alerts, target: false, percent: 10 },
    });
    expect(r.events.map((e) => e.type)).toEqual(["percentage"]);
  });
  test("target edits do not fabricate a newly crossed threshold", () => {
    let i = sequence([7900], { ...item(), targetMinor: 7000 }).item;
    i = updateWishlistPreferences(i, { targetMinor: 8000 }, now + 1000);
    expect(
      applyWishlistObservation(i, obs(7900, now + 2000), now + 2000).events,
    ).toEqual([]);
  });
  test("cooldown suppresses another crossing", () =>
    expect(
      sequence([11900, 7900, 9900, 7900], {
        ...item(),
        alerts: { ...item().alerts, cooldownMs: 3600000 },
      }).events,
    ).toHaveLength(1));
  test("snoozed alert does not deliver after the fact", () =>
    expect(
      sequence([11900, 7900], {
        ...item(),
        alerts: { ...item().alerts, snoozedUntil: now + 3600000 },
      }).events,
    ).toHaveLength(0));
  test.each([
    { currency: "EUR" },
    { identityKey: "wrong variant" },
    { reliability: "listed" },
    { source: "provider" },
    { priceMinor: -1 },
    { priceMinor: NaN },
    { at: now - 3600000 },
    { at: now + 3600000 },
  ] as Partial<WishlistObservation>[])(
    "rejects unsafe observation %j",
    (patch) =>
      expect(
        applyWishlistObservation(
          sequence([11900]).item,
          obs(7900, now + 1000, patch),
          now + 1000,
        ).events,
      ).toEqual([]),
  );
  test("duplicate and out-of-order observations are no-ops", () => {
    const i = sequence([11900, 7900]).item;
    expect(applyWishlistObservation(i, obs(11900), now + 1000).item).toBe(i);
    expect(applyWishlistObservation(i, i.latest!, now + 1000).events).toEqual(
      [],
    );
  });
  test.each(["removed", "purchased", "imported"] as const)(
    "%s cannot create events",
    (status) =>
      expect(sequence([11900, 7900], { ...item(), status }).events).toEqual([]),
  );
  test("disabled item cannot create events", () =>
    expect(
      sequence([11900, 7900], {
        ...item(),
        alerts: { ...item().alerts, enabled: false },
      }).events,
    ).toEqual([]));
  test.each([
    "unknown",
    "unverified",
    "region_unavailable",
    "removed",
  ] as const)("%s to available is not restock", (stock) => {
    let i = {
      ...item(),
      alerts: { ...item().alerts, restock: true, sizeRestock: true },
    };
    i = applyWishlistObservation(
      i,
      obs(11900, now, { stock, sizeStock: stock }),
      now,
    ).item;
    expect(
      applyWishlistObservation(
        i,
        obs(11900, now + 1000, { stock: "available", sizeStock: "available" }),
        now + 1000,
      ).events,
    ).toEqual([]);
  });
  test("confirmed product and exact size restock", () => {
    let i = {
      ...item(),
      alerts: { ...item().alerts, restock: true, sizeRestock: true },
    };
    i = applyWishlistObservation(
      i,
      obs(11900, now, { stock: "out_of_stock", sizeStock: "out_of_stock" }),
      now,
    ).item;
    expect(
      applyWishlistObservation(
        i,
        obs(11900, now + 1000, { stock: "available", sizeStock: "available" }),
        now + 1000,
      ).events.map((e) => e.type),
    ).toEqual(["restock", "size_restock"]);
  });
  test("product stock cannot prove selected size", () => {
    let i = { ...item(), alerts: { ...item().alerts, sizeRestock: true } };
    i = applyWishlistObservation(
      i,
      obs(11900, now, { sizeStock: "out_of_stock" }),
      now,
    ).item;
    expect(
      applyWishlistObservation(
        i,
        obs(11900, now + 1000, { stock: "available", sizeStock: "unknown" }),
        now + 1000,
      ).events,
    ).toEqual([]);
  });
  test("wrong selected size cannot trigger size alert", () => {
    let i = { ...item(), alerts: { ...item().alerts, sizeRestock: true } };
    i = applyWishlistObservation(
      i,
      obs(11900, now, { sizeStock: "out_of_stock" }),
      now,
    ).item;
    expect(
      applyWishlistObservation(
        i,
        obs(11900, now + 1000, { sizeStock: "available", selectedSize: "m" }),
        now + 1000,
      ).events,
    ).toEqual([]);
  });
  test("bad notification prefs rejected", () =>
    expect(() => normalizeWishlistAlerts({ percent: 101 })).toThrow());
  test("target filter excludes stale prices", () =>
    expect(
      sortWishlist([sequence([7900]).item], "target", now + 3600000),
    ).toEqual([]));
});
describe("bounded monitoring", () => {
  const state = {
    key: "shared",
    nextAt: 0,
    leaseUntil: 0,
    leaseOwner: null,
    failures: 0,
    circuitUntil: 0,
    lastSuccess: null,
    priority: 50,
  };
  const policy = {
    ...DEFAULT_WISHLIST_MONITOR_POLICY,
    enabled: true,
    retentionAllowed: true,
  };
  test("production disabled by default", () =>
    expect(canLeaseMonitor(state, DEFAULT_WISHLIST_MONITOR_POLICY, now)).toBe(
      false,
    ));
  test("active lease prevents concurrent worker", () =>
    expect(
      canLeaseMonitor({ ...state, leaseUntil: now + 1 }, policy, now),
    ).toBe(false));
  test("emergency stop overrides ready work", () =>
    expect(
      canLeaseMonitor(state, { ...policy, emergencyStop: true }, now),
    ).toBe(false));
  test("retention permission gates processing", () =>
    expect(
      canLeaseMonitor(state, { ...policy, retentionAllowed: false }, now),
    ).toBe(false));
  test.each(["quota", "unauthorized"] as const)("%s opens circuit", (result) =>
    expect(
      monitorAfterAttempt(state, policy, now, result).circuitUntil,
    ).toBeGreaterThan(now),
  );
  test("timeout uses bounded backoff and retries", () => {
    let s = state;
    for (let n = 0; n < 3; n++)
      s = monitorAfterAttempt(s, policy, now, "timeout");
    expect(s.failures).toBe(3);
    expect(s.circuitUntil).toBeGreaterThan(now);
  });
  test("removed listings wait longer, not sold out", () =>
    expect(monitorAfterAttempt(state, policy, now, "missing").nextAt).toBe(
      now + policy.inactiveMs,
    ));
  const usage = {
    requestsToday: 0,
    requestsThisMinute: 0,
    creditsToday: 0,
    creditsMonth: 0,
    requestCredits: 0,
  };
  test("free detail allowed within request cap", () =>
    expect(monitorBudgetAllows(usage, policy)).toBe(true));
  test.each([
    { requestsToday: 100 },
    { requestsThisMinute: 20 },
    { requestCredits: 1 },
    { creditsMonth: 1 },
  ])("exhausted quota %j fails closed", (patch) =>
    expect(monitorBudgetAllows({ ...usage, ...patch }, policy)).toBe(false),
  );
  test("removed or inactive wishlist has no monitoring priority", () =>
    expect(monitorPriority({ ...item(), status: "removed" }, now)).toBe(0));
  test("overlap deduplicates shared products without credits", () =>
    expect(monitoringForecast(1000, 20, 0.5, 1)).toMatchObject({
      uniqueProducts: 10000,
      requestsDaily: 10000,
      detailCredits: 0,
    }));
});

describe("shared transaction isolation", () => {
  test.each([
    "users/private",
    "users/private/wishlist/item",
    "wishlistMonitors/key/subscribers/user",
    "accountDeletionJobs/private",
    "providerUsage/../users",
  ])("rejects private or nested path %s", (path) =>
    expect(() => assertSharedWishlistPath(path)).toThrow(),
  );
  test("accepts a shared quota document", () =>
    expect(() =>
      assertSharedWishlistPath("providerUsage/channel3-2026-12-05"),
    ).not.toThrow());
});

describe("observation gaps and independent stock freshness", () => {
  test("missing price preserves the previous eligible price", () => {
    const r = sequence([11900, null, 10900], {
      ...item(),
      alerts: { ...item().alerts, priceDrop: true },
    });
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({
      previousMinor: 11900,
      currentMinor: 10900,
    });
    expect(r.item.previousEligibleMinor).toBe(11900);
  });
  test("stock-only changes do not create duplicate price rows", () => {
    let i = sequence([11900]).item;
    i = applyWishlistObservation(
      i,
      obs(11900, now + 1000, { stock: "available" }),
      now + 1000,
    ).item;
    expect(i.history).toHaveLength(2);
    expect(wishlistPriceHistory(i)).toHaveLength(1);
  });
  test("stale stock is excluded even without a price", () => {
    const i = applyWishlistObservation(
      item(),
      obs(null, now, { sizeStock: "available" }),
      now,
    ).item;
    expect(sortWishlist([i], "size", now)).toHaveLength(1);
    expect(sortWishlist([i], "size", now + 3600000)).toHaveLength(0);
  });
  test.each([
    { stock: "invented" },
    { sizeStock: "invented" },
    { selectedSize: "m" },
  ])("rejects inconsistent observation %j", (patch) => {
    expect(
      applyWishlistObservation(
        item(),
        obs(7900, now, patch as Partial<WishlistObservation>),
        now,
      ).item,
    ).toEqual(item());
  });
});

test.each([
  { productId: "a".repeat(161) },
  {
    selection: Array.from({ length: 13 }, (_, n) => ({
      name: "option" + n,
      label: "value",
    })),
  },
  { selection: [{ name: "size", label: "a".repeat(101) }] },
  { selection: "wrong" },
])("identity rejects truncation collisions %j", (patch) =>
  expect(() => normalizeWishlistIdentity({ ...identity, ...patch })).toThrow(),
);
