import {
  analyzeWardrobeFinancials as analyze,
  calendarDate,
  clearFinancialAnalysisCache,
  financialDateKey,
  financialDateRange,
  hypotheticalCostPerWear,
  netPurchaseCost,
  normalizePurchase,
  recordedOutfitValue,
  type FinancialInput,
  type PurchaseRecord,
} from "../../shared/wardrobeFinancial";
import {
  divideMinor,
  purchaseCurrency,
  purchaseMinor,
  purchaseMoney,
  sumPurchaseMinor,
  wearsToTarget,
} from "../../shared/wardrobeMoney";

const now = Date.parse("2026-12-05T18:00:00Z");
const item = (id = "jacket", extra = {}) => ({
  id,
  userId: "owner",
  name: "Black jacket",
  category: "outerwear",
  isDraft: false,
  status: "AVAILABLE",
  ...extra,
});
const purchase = (extra: Partial<PurchaseRecord> = {}): PurchaseRecord => ({
  version: 1,
  id: "jacket",
  itemId: "jacket",
  ownerId: "owner",
  name: "Black jacket",
  category: "outerwear",
  brand: "Example",
  retailer: "Example store",
  acquisition: "purchased",
  amountMinor: 12000,
  currency: "USD",
  confirmation: "confirmed",
  source: "user_confirmed",
  purchaseDate: "2026-10-01",
  originalRetailMinor: null,
  refundedMinor: 0,
  refundDate: null,
  returned: false,
  notes: "",
  wishlistItemId: null,
  createdAt: now - 60 * 86400000,
  updatedAt: now,
  revision: 1,
  targetCpwMinor: null,
  ...extra,
});
const input = (extra: Partial<FinancialInput> = {}): FinancialInput => ({
  uid: "owner",
  items: [item()],
  purchases: [purchase()],
  wears: [],
  now,
  timezone: "America/Chicago",
  complete: true,
  wearMigrationComplete: true,
  ...extra,
});
const wear = (count: number, extra = {}) => ({
  ownerId: "owner",
  itemId: "jacket",
  count,
  ...extra,
});
const normalize = (patch = {}, prior: PurchaseRecord | null = null) =>
  normalizePurchase({ currency: "USD", ...patch }, prior, {
    ownerId: "owner",
    itemId: "jacket",
    name: "Black jacket",
    category: "outerwear",
    brand: "Example",
    now,
    today: "2026-12-05",
  });
beforeEach(() => clearFinancialAnalysisCache());

describe("Independent wardrobe financial benchmark", () => {
  test("01 empty wardrobe discloses zero coverage", () =>
    expect(analyze(input({ items: [], purchases: [] })).coverage).toMatchObject(
      { owned: 0, confirmedOwned: 0, unknownOwned: 0 },
    ));
  test("02 unknown prices do not create zero-price purchases", () =>
    expect(analyze(input({ purchases: [] })).garments[0]).toMatchObject({
      netMinor: null,
      cpwMinor: null,
    }));
  test("03 explicitly free acquisition has known zero", () =>
    expect(
      netPurchaseCost(
        normalize({
          acquisition: "free",
          confirmation: "confirmed",
          amountMinor: 0,
        }),
      ),
    ).toBe(0));
  test("04 gift retail value is not spending", () =>
    expect(
      analyze(
        input({
          purchases: [
            purchase({
              acquisition: "gift",
              confirmation: "unknown",
              source: "unknown",
              amountMinor: null,
              originalRetailMinor: 90000,
            }),
          ],
        }),
      ).currencies[0],
    ).toMatchObject({
      netMinor: 0,
      confirmedCount: 0,
      originalRetailMinor: 90000,
    }));
  test("05 secondhand records actual paid", () =>
    expect(
      netPurchaseCost(
        normalize({
          acquisition: "secondhand",
          confirmation: "confirmed",
          amountMinor: 2400,
        }),
      ),
    ).toBe(2400));
  test("06 imported listing aliases are not actual spending", () =>
    expect(
      analyze(
        input({
          items: [
            item("jacket", {
              priceAmount: 119,
              price: 119,
              purchasePrice: 119,
              retailPrice: 119,
              priceSource: "product_link",
            }),
          ],
          purchases: [],
        }),
      ).currencies,
    ).toEqual([]));
  test("07 confirmed price adds 120 dollars exactly", () =>
    expect(analyze(input()).currencies[0].netMinor).toBe(12000));
  test("08 currencies never combine", () =>
    expect(
      analyze(
        input({
          purchases: [
            purchase(),
            purchase({
              id: "shirt",
              itemId: "shirt",
              amountMinor: 8000,
              currency: "INR",
            }),
          ],
        }),
      ).currencies.map((c) => [c.currency, c.netMinor]),
    ).toEqual([
      ["INR", 8000],
      ["USD", 12000],
    ]));
  test.each(["USD", "INR", "GBP", "EUR", "CAD", "AED"])(
    "09 decimal precision for %s",
    (currency) => expect(purchaseMinor("12.34", currency)).toBe(1234),
  );
  test("10 zero-decimal yen", () =>
    expect(purchaseMinor("120", "JPY")).toBe(120));
  test("11 three-decimal dinar", () =>
    expect(purchaseMinor("1.234", "KWD")).toBe(1234));
  test("12 negative money rejected", () =>
    expect(() => purchaseMinor("-12", "USD")).toThrow());
  test("13 invalid currency rejected despite three letters", () =>
    expect(() => purchaseCurrency("XYZ")).toThrow());
  test("14 missing price stays null", () =>
    expect(purchaseMinor("", "USD")).toBeNull());
  test("15 excessive fractional precision rejected", () =>
    expect(() => purchaseMinor("1.005", "USD")).toThrow());
  test("16 exact decimal accumulation", () =>
    expect(
      sumPurchaseMinor([
        purchaseMinor("0.10", "USD")!,
        purchaseMinor("0.20", "USD")!,
      ]),
    ).toBe(30));
  test("17 zero wears is not division by zero", () =>
    expect(analyze(input()).garments[0].cpwMinor).toBeNull());
  test("18 one wear is 120 dollars", () =>
    expect(analyze(input({ wears: [wear(1)] })).garments[0].cpwMinor).toBe(
      12000,
    ));
  test("19 twenty-four wears are five dollars", () =>
    expect(analyze(input({ wears: [wear(24)] })).garments[0].cpwMinor).toBe(
      500,
    ));
  test("20 wash counter is not lifetime history", () =>
    expect(
      analyze(input({ items: [item("jacket", { wearCountSinceWash: 24 })] }))
        .garments[0].wears,
    ).toBe(0));
  test("21 legacy unconfirmed count is not fabricated history", () =>
    expect(
      analyze(
        input({
          items: [item("jacket", { wearCount: 24, historicalWearCount: 10 })],
        }),
      ).garments[0].wears,
    ).toBe(0));
  test("22 migrated historical wears use the trusted summary once", () =>
    expect(
      analyze(input({ wears: [wear(24, { legacyCount: 10 })] })).garments[0]
        .wears,
    ).toBe(24));
  test("23 undo changes cost per wear", () => {
    expect(analyze(input({ wears: [wear(2)] })).garments[0].cpwMinor).toBe(
      6000,
    );
    expect(analyze(input({ wears: [wear(1)] })).garments[0].cpwMinor).toBe(
      12000,
    );
  });
  test("24 partial refund reduces cost", () =>
    expect(netPurchaseCost(purchase({ refundedMinor: 2000 }))).toBe(10000));
  test("25 full refund retains a known zero net cost", () =>
    expect(
      analyze(
        input({
          purchases: [purchase({ refundedMinor: 12000 })],
          wears: [wear(3)],
        }),
      ).garments[0].cpwMinor,
    ).toBe(0));
  test("26 returned item leaves current value but keeps remaining historical cost", () =>
    expect(
      analyze(
        input({
          purchases: [purchase({ refundedMinor: 10000, returned: true })],
        }),
      ).currencies[0],
    ).toMatchObject({ ownedMinor: 0, netMinor: 2000 }));
  test("27 removed garment keeps historical purchase", () =>
    expect(analyze(input({ items: [] })).currencies[0]).toMatchObject({
      netMinor: 12000,
      ownedMinor: 0,
    }));
  test("28 permanent purchase deletion removes accounting", () =>
    expect(analyze(input({ purchases: [] })).coverage).toMatchObject({
      confirmedOwned: 0,
      unknownOwned: 1,
    }));
  test("29 unknown-date cost stays in all-time totals", () =>
    expect(
      analyze(input({ purchases: [purchase({ purchaseDate: null })] }))
        .currencies[0].netMinor,
    ).toBe(12000));
  test("30 unknown-date purchase excluded from month with disclosure", () => {
    const a = analyze(
      input({ purchases: [purchase({ purchaseDate: null })], period: "month" }),
    );
    expect(a.currencies).toEqual([]);
    expect(a.coverage.unknownDatePurchases).toBe(1);
  });
  test("31 prior month has correct year rollover", () =>
    expect(
      financialDateRange(
        "previous_month",
        Date.parse("2026-01-01T12:00Z"),
        "UTC",
      ),
    ).toEqual({ start: "2025-12-01", end: "2025-12-31" }));
  test("32 prior year uses actual date boundaries", () =>
    expect(financialDateRange("previous_year", now, "UTC")).toEqual({
      start: "2025-01-01",
      end: "2025-12-31",
    }));
  test("33 timezone changes purchase-period boundary", () => {
    const t = Date.parse("2026-12-01T01:00Z");
    expect(financialDateKey(t, "America/Los_Angeles")).toBe("2026-11-30");
    expect(financialDateKey(t, "Asia/Kolkata")).toBe("2026-12-01");
  });
  test("34 duplicate purchase references count once", () =>
    expect(
      analyze(input({ purchases: [purchase(), purchase()] })).currencies[0]
        .netMinor,
    ).toBe(12000));
  test("35 corrected purchase supersedes previous version", () =>
    expect(
      analyze(
        input({
          purchases: [
            purchase(),
            purchase({ amountMinor: 10000, revision: 2 }),
          ],
        }),
      ).currencies[0].netMinor,
    ).toBe(10000));
  test("36 unowned and draft garments never count as current wardrobe", () =>
    expect(
      analyze(
        input({
          items: [
            item("jacket", { sourceType: "shopping" }),
            item("draft", { isDraft: true }),
          ],
        }),
      ).coverage.owned,
    ).toBe(0));
  test("37 mixed outfit separates 200 owned and 80 additional", () => {
    const p = [
      purchase({ id: "shirt", itemId: "shirt", amountMinor: 4000 }),
      purchase({ id: "pants", itemId: "pants", amountMinor: 7000 }),
      purchase({ id: "shoes", itemId: "shoes", amountMinor: 9000 }),
    ];
    expect(
      recordedOutfitValue(
        [
          { source: "owned", id: "shirt" },
          { source: "owned", id: "pants" },
          { source: "owned", id: "shoes" },
          {
            source: "suggested",
            id: "jacket",
            amountMinor: 8000,
            currency: "USD",
          },
        ],
        p,
        "owner",
        ["shirt", "pants", "shoes"],
      ).currencies[0],
    ).toMatchObject({
      ownedMinor: 20000,
      additionalMinor: 8000,
      confirmedOwned: 3,
    });
  });
  test("38 repeated outfit garment references count once", () =>
    expect(
      recordedOutfitValue(
        [
          { source: "owned", id: "jacket" },
          { source: "owned", id: "jacket" },
        ],
        [purchase()],
        "owner",
        ["jacket"],
      ).currencies[0].ownedMinor,
    ).toBe(12000));
  test("39 incomplete outfit pricing remains visible", () =>
    expect(
      recordedOutfitValue(
        [
          { source: "owned", id: "missing" },
          { source: "suggested", id: "unknown" },
        ],
        [],
        "owner",
        ["missing"],
      ),
    ).toMatchObject({ unknownOwned: 1, unknownSuggested: 1 }));
  test("40 target 119 dollars at five needs 24 wears, fourteen more", () =>
    expect(wearsToTarget(11900, 500, 10)).toEqual({
      required: 24,
      additional: 14,
      strict: false,
    }));
  test("41 strict target below five needs 25 for 120 dollars", () =>
    expect(wearsToTarget(12000, 500, 10, true)).toEqual({
      required: 25,
      additional: 15,
      strict: true,
    }));
  test("42 recently purchased clothing is not labeled underused", () =>
    expect(
      analyze(input({ purchases: [purchase({ purchaseDate: "2026-12-04" })] }))
        .garments[0].suggestion,
    ).toBeNull());
  test("43 seasonal clothing waits for appropriate season", () =>
    expect(
      analyze(
        input({
          items: [item("jacket", { seasonTags: ["winter"] })],
          season: "summer",
        }),
      ).garments[0].suggestion,
    ).toBeNull());
  test("44 formal occasion garments are not penalized", () =>
    expect(
      analyze(input({ items: [item("jacket", { occasionTags: ["wedding"] })] }))
        .garments[0].suggestion,
    ).toBeNull());
  test("45 provider price source cannot become confirmed accounting", () =>
    expect(
      analyze(input({ purchases: [{ ...purchase(), source: "provider" }] }))
        .coverage.invalidRecords,
    ).toBe(1));
  test("46 wishlist handoff uses actual paid 75 instead of listed 119", () =>
    expect(
      analyze(
        input({
          items: [item("jacket", { priceAmount: 119 })],
          purchases: [
            purchase({
              source: "wishlist_confirmed",
              wishlistItemId: "saved-product",
              amountMinor: 7500,
            }),
          ],
        }),
      ).currencies[0].netMinor,
    ).toBe(7500));
  test("47 cache reuses unchanged input", () => {
    const i = input();
    expect(analyze(i)).toBe(analyze(i));
  });
  test("48 price correction invalidates cached totals", () => {
    analyze(input());
    expect(
      analyze(
        input({ purchases: [purchase({ amountMinor: 13000, revision: 2 })] }),
      ).currencies[0].netMinor,
    ).toBe(13000);
  });
  test("49 cross-account purchase records rejected", () =>
    expect(analyze(input({ uid: "other" })).coverage).toMatchObject({
      owned: 0,
      confirmedOwned: 0,
      invalidRecords: 1,
    }));
  test("50 foreign wear counts rejected", () =>
    expect(
      analyze(input({ wears: [wear(100, { ownerId: "other" })] })).garments[0]
        .wears,
    ).toBe(0));
  test("51 half-up display rounding", () => {
    expect(divideMinor(101, 2)).toBe(51);
    expect(divideMinor(100, 3)).toBe(33);
  });
  test("52 incomplete migration cannot imply reliable cost per wear", () =>
    expect(
      analyze(input({ wears: [wear(2)], wearMigrationComplete: false }))
        .garments[0].cpwMinor,
    ).toBeNull());
  test("53 future use is explicitly hypothetical", () =>
    expect(hypotheticalCostPerWear(10000, "USD")).toEqual([
      { hypothetical: true, wears: 10, costMinor: 1000, currency: "USD" },
      { hypothetical: true, wears: 25, costMinor: 400, currency: "USD" },
      { hypothetical: true, wears: 50, costMinor: 200, currency: "USD" },
    ]));
  test("54 estimate never counts as confirmed cost", () =>
    expect(
      analyze(
        input({
          purchases: [
            purchase({ confirmation: "estimated", source: "user_estimate" }),
          ],
        }),
      ).currencies[0],
    ).toMatchObject({ confirmedCount: 0, netMinor: 0, estimatedMinor: 12000 }));
  test("55 original retail alone does not invent discount or spend", () =>
    expect(
      netPurchaseCost(
        purchase({
          confirmation: "unknown",
          source: "unknown",
          amountMinor: null,
          originalRetailMinor: 40000,
        }),
      ),
    ).toBeNull());
  test("56 invalid calendar dates rejected", () =>
    expect(() => calendarDate("2026-02-30")).toThrow());
  test("57 future purchase date rejected", () =>
    expect(() => normalize({ purchaseDate: "2027-01-01" })).toThrow());
  test("58 excessive refunds rejected", () =>
    expect(() =>
      normalize({
        confirmation: "confirmed",
        amountMinor: 100,
        refundedMinor: 101,
      }),
    ).toThrow());
  test("59 known zero formatting is distinct from unknown", () => {
    expect(purchaseMoney(0, "USD")).toContain("0.00");
    expect(purchaseMoney(null, "USD")).toBe("Unknown amount");
  });
  test("60 hidden monetary values reveal no amount", () =>
    expect(purchaseMoney(12000, "USD", true)).toBe("Amount hidden"));
  test("61 average and median use confirmed records only", () => {
    const a = analyze(
      input({
        purchases: [
          purchase({ amountMinor: 100 }),
          purchase({ id: "b", itemId: "b", amountMinor: 400 }),
          purchase({ id: "c", itemId: "c", amountMinor: 1000 }),
        ],
      }),
    );
    expect(a.currencies[0]).toMatchObject({
      averageMinor: 500,
      medianMinor: 400,
    });
  });
  test("62 week begins on the user's local Monday", () =>
    expect(financialDateRange("week", now, "America/Chicago")).toEqual({
      start: "2026-11-30",
      end: "2026-12-05",
    }));
  test("63 custom date filtering is inclusive", () =>
    expect(
      analyze(
        input({ period: "custom", start: "2026-10-01", end: "2026-10-01" }),
      ).currencies[0].netMinor,
    ).toBe(12000));
  test("64 deleted garment cannot inflate saved outfit value", () =>
    expect(
      recordedOutfitValue(
        [{ source: "owned", id: "jacket" }],
        [purchase()],
        "owner",
        [],
      ).unknownOwned,
    ).toBe(1));
  test("65 refund edit invalidates cost per wear", () => {
    analyze(input({ wears: [wear(24)] }));
    expect(
      analyze(
        input({
          purchases: [purchase({ refundedMinor: 2400 })],
          wears: [wear(24)],
        }),
      ).garments[0].cpwMinor,
    ).toBe(400);
  });
  test("66 expensive occasion garment has no poor-purchase score", () => {
    const g = analyze(
      input({
        items: [item("jacket", { occasionTags: ["wedding"] })],
        purchases: [purchase({ amountMinor: 500000 })],
      }),
    ).garments[0];
    expect(g.suggestion).toBeNull();
    expect(g).not.toHaveProperty("score");
  });
  test("67 all-time history stays after archive", () =>
    expect(
      analyze(input({ items: [item("jacket", { status: "ARCHIVED" })] }))
        .currencies[0],
    ).toMatchObject({ netMinor: 12000, ownedMinor: 0 }));
  test("68 target cannot be zero", () =>
    expect(wearsToTarget(12000, 0, 10)).toBeNull());
  test("69 unknown future costs do not become scenarios", () =>
    expect(hypotheticalCostPerWear(null, "USD")).toEqual([]));
  test("70 missing inventory coverage remains disclosed", () =>
    expect(analyze(input({ complete: false })).coverage.complete).toBe(false));
});
