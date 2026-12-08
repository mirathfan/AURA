import {
  isAnalysisOwnedItem,
  normalizeWardrobeItem,
  record,
  evidenceHash,
} from "./wardrobeEvidence";
import {
  divideMinor,
  purchaseCurrency,
  sumPurchaseMinor,
  validPurchaseMinor,
  wearsToTarget,
} from "./wardrobeMoney";

export const ACQUISITION_TYPES = [
  "purchased",
  "gift",
  "secondhand",
  "free",
  "existing",
  "unknown",
] as const;
export type AcquisitionType = (typeof ACQUISITION_TYPES)[number];
export type PurchaseRecord = {
  version: 1;
  id: string;
  ownerId: string;
  itemId: string;
  name: string;
  category: string;
  brand: string;
  retailer: string;
  acquisition: AcquisitionType;
  amountMinor: number | null;
  currency: string;
  confirmation: "confirmed" | "estimated" | "unknown";
  source: "user_confirmed" | "wishlist_confirmed" | "user_estimate" | "unknown";
  purchaseDate: string | null;
  originalRetailMinor: number | null;
  refundedMinor: number;
  refundDate: string | null;
  returned: boolean;
  notes: string;
  wishlistItemId: string | null;
  createdAt: number;
  updatedAt: number;
  revision: number;
  targetCpwMinor: number | null;
};
export type WearSummary = {
  itemId: string;
  ownerId: string;
  count: number;
  legacyCount: number;
  firstAt: number | null;
  lastAt: number | null;
  updatedAt: number;
};
export type WardrobeWearEvent = {
  version: 1;
  id: string;
  ownerId: string;
  actionKey: string;
  itemIds: string[];
  dateKey: string;
  at: number;
  active: boolean;
  source: string;
  createdAt: number;
  undoneAt: number | null;
};
export function calendarDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value < "1900-01-01" ||
    value > "9999-12-31"
  )
    throw new Error("Use a valid YYYY-MM-DD date or leave it empty.");
  const date = new Date(value + "T12:00:00Z");
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    throw new Error("Use a valid calendar date.");
  return value;
}
export function financialDateKey(now: number, timezone = "UTC"): string {
  try {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  } catch {
    throw new Error("Choose a valid timezone.");
  }
}
export type FinancialPeriod =
  | "week"
  | "month"
  | "previous_month"
  | "year"
  | "previous_year"
  | "all"
  | "custom";
export function financialDateRange(
  period: FinancialPeriod,
  now: number,
  timezone = "UTC",
  custom?: { start: string; end: string },
) {
  const today = financialDateKey(now, timezone);
  const year = Number(today.slice(0, 4)),
    month = Number(today.slice(5, 7));
  if (period === "all") return { start: null, end: null };
  if (period === "custom") {
    const start = calendarDate(custom?.start),
      end = calendarDate(custom?.end);
    if (!start || !end || start > end)
      throw new Error("Choose a valid date range.");
    return { start, end };
  }
  if (period === "month")
    return { start: today.slice(0, 7) + "-01", end: today };
  if (period === "year") return { start: `${year}-01-01`, end: today };
  if (period === "previous_year")
    return { start: `${year - 1}-01-01`, end: `${year - 1}-12-31` };
  if (period === "previous_month")
    return {
      start: new Date(Date.UTC(year, month - 2, 1, 12))
        .toISOString()
        .slice(0, 10),
      end: new Date(Date.UTC(year, month - 1, 0, 12))
        .toISOString()
        .slice(0, 10),
    };
  const day = new Date(today + "T12:00:00Z");
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return { start: day.toISOString().slice(0, 10), end: today };
}
const clean = (v: unknown, limit = 160) =>
  typeof v === "string" ? v.trim().slice(0, limit) : "";
const optionalMinor = (v: unknown) => {
  if (v === null || v === undefined || v === "") return null;
  if (!validPurchaseMinor(v))
    throw new Error("Use a valid non-negative monetary amount.");
  return v;
};
/** Caller supplies user identity and catalog label fields from owned state, never from a provider price. */
export function normalizePurchase(
  input: unknown,
  previous: PurchaseRecord | null,
  context: {
    ownerId: string;
    itemId: string;
    name: string;
    category: string;
    brand: string;
    now: number;
    today: string;
    source?: "user_confirmed" | "wishlist_confirmed";
    wishlistItemId?: string | null;
  },
): PurchaseRecord {
  const raw = record(input),
    currency = purchaseCurrency(raw.currency ?? previous?.currency);
  if (
    previous &&
    previous.currency !== currency &&
    [
      "amountMinor",
      "refundedMinor",
      "originalRetailMinor",
      "targetCpwMinor",
    ].some(
      (key) =>
        raw[key] === undefined &&
        (previous as unknown as Record<string, unknown>)[key] != null &&
        (previous as unknown as Record<string, unknown>)[key] !== 0,
    )
  )
    throw new Error(
      "Changing currency requires reconfirming each monetary amount; no conversion is performed.",
    );
  const acquisition = (raw.acquisition ??
    previous?.acquisition ??
    "unknown") as AcquisitionType;
  if (!ACQUISITION_TYPES.includes(acquisition))
    throw new Error("Choose a valid acquisition type.");
  const confirmation = raw.confirmation ?? previous?.confirmation ?? "unknown";
  if (!["confirmed", "estimated", "unknown"].includes(String(confirmation)))
    throw new Error("Choose a valid price confirmation status.");
  const amountMinor = optionalMinor(
    raw.amountMinor !== undefined ? raw.amountMinor : previous?.amountMinor,
  );
  if (confirmation === "confirmed" && amountMinor === null)
    throw new Error("Confirm an amount or choose unknown purchase cost.");
  if (confirmation === "unknown" && amountMinor !== null)
    throw new Error("An unknown purchase cost must not contain an amount.");
  if (
    ["gift", "free"].includes(acquisition) &&
    confirmation === "confirmed" &&
    amountMinor !== 0
  )
    throw new Error(
      "Gift and free acquisitions cannot use retail value as spending. Record zero paid, an estimated value, or unknown cost.",
    );
  const originalRetailMinor = optionalMinor(
    raw.originalRetailMinor !== undefined
      ? raw.originalRetailMinor
      : previous?.originalRetailMinor,
  );
  const refundedMinor =
    optionalMinor(
      raw.refundedMinor !== undefined
        ? raw.refundedMinor
        : previous?.refundedMinor,
    ) ?? 0;
  if (
    refundedMinor > 0 &&
    (confirmation !== "confirmed" ||
      amountMinor === null ||
      refundedMinor > amountMinor)
  )
    throw new Error("A refund cannot exceed the confirmed amount paid.");
  const purchaseDate = calendarDate(
    raw.purchaseDate !== undefined ? raw.purchaseDate : previous?.purchaseDate,
  );
  const refundDate = calendarDate(
    raw.refundDate !== undefined ? raw.refundDate : previous?.refundDate,
  );
  if (
    (purchaseDate && purchaseDate > context.today) ||
    (refundDate && refundDate > context.today)
  )
    throw new Error("Purchase and refund dates cannot be in the future.");
  if (refundDate && purchaseDate && refundDate < purchaseDate)
    throw new Error("A refund date cannot precede the purchase date.");
  if (raw.returned !== undefined && typeof raw.returned !== "boolean")
    throw new Error("Invalid return status.");
  const targetCpwMinor = optionalMinor(
    raw.targetCpwMinor !== undefined
      ? raw.targetCpwMinor
      : previous?.targetCpwMinor,
  );
  if (targetCpwMinor === 0)
    throw new Error("A cost-per-wear target must be greater than zero.");
  return {
    version: 1,
    id: context.itemId,
    ownerId: context.ownerId,
    itemId: context.itemId,
    name: clean(context.name) || "Owned garment",
    category: clean(context.category) || "unknown",
    brand: clean(context.brand) || "Unknown brand",
    retailer: clean(raw.retailer ?? previous?.retailer),
    acquisition,
    currency,
    amountMinor,
    confirmation: confirmation as PurchaseRecord["confirmation"],
    source:
      confirmation === "confirmed"
        ? (context.source ?? "user_confirmed")
        : confirmation === "estimated"
          ? "user_estimate"
          : "unknown",
    purchaseDate,
    originalRetailMinor,
    refundedMinor,
    refundDate: refundedMinor ? refundDate : null,
    returned:
      raw.returned !== undefined
        ? (raw.returned as boolean)
        : (previous?.returned ?? false),
    notes: clean(raw.notes ?? previous?.notes, 1000),
    wishlistItemId: context.wishlistItemId ?? previous?.wishlistItemId ?? null,
    createdAt: previous?.createdAt ?? context.now,
    updatedAt: context.now,
    revision: (previous?.revision ?? 0) + 1,
    targetCpwMinor,
  };
}
export function validPurchaseRecord(
  value: unknown,
  uid: string,
): value is PurchaseRecord {
  const p = record(value);
  if (
    p.version !== 1 ||
    p.ownerId !== uid ||
    typeof p.itemId !== "string" ||
    p.id !== p.itemId ||
    !/^[a-zA-Z0-9_-]{1,180}$/.test(p.itemId)
  )
    return false;
  try {
    purchaseCurrency(p.currency);
    if (
      !ACQUISITION_TYPES.includes(p.acquisition as AcquisitionType) ||
      !["confirmed", "estimated", "unknown"].includes(String(p.confirmation))
    )
      return false;
    if (
      (p.amountMinor !== null && !validPurchaseMinor(p.amountMinor)) ||
      !validPurchaseMinor(p.refundedMinor) ||
      p.refundedMinor > (typeof p.amountMinor === "number" ? p.amountMinor : 0)
    )
      return false;
    if (
      p.confirmation === "confirmed" &&
      (p.amountMinor === null ||
        !["user_confirmed", "wishlist_confirmed"].includes(String(p.source)))
    )
      return false;
    if (
      (p.confirmation === "unknown" && p.amountMinor !== null) ||
      (p.confirmation === "estimated" && p.source !== "user_estimate") ||
      (p.confirmation !== "confirmed" && p.refundedMinor !== 0)
    )
      return false;
    if (
      ["gift", "free"].includes(String(p.acquisition)) &&
      p.confirmation === "confirmed" &&
      p.amountMinor !== 0
    )
      return false;
    calendarDate(p.purchaseDate);
    calendarDate(p.refundDate);
    return true;
  } catch {
    return false;
  }
}
export function netPurchaseCost(
  p: PurchaseRecord | null | undefined,
): number | null {
  return p &&
    p.confirmation === "confirmed" &&
    p.amountMinor !== null &&
    validPurchaseMinor(p.amountMinor) &&
    validPurchaseMinor(p.refundedMinor) &&
    p.refundedMinor <= p.amountMinor
    ? p.amountMinor - p.refundedMinor
    : null;
}
export function purchaseDiscount(p: PurchaseRecord): number | null {
  return p.confirmation === "confirmed" &&
    p.amountMinor !== null &&
    p.originalRetailMinor !== null &&
    p.originalRetailMinor >= p.amountMinor
    ? p.originalRetailMinor - p.amountMinor
    : null;
}
export type FinancialGarment = {
  itemId: string;
  name: string;
  category: string;
  brand: string;
  active: boolean;
  purchase: PurchaseRecord | null;
  netMinor: number | null;
  wears: number;
  cpwMinor: number | null;
  target: ReturnType<typeof wearsToTarget>;
  note: string;
  suggestion: string | null;
};
export type CurrencyFinancialSummary = {
  currency: string;
  confirmedCount: number;
  grossMinor: number;
  refundedMinor: number;
  netMinor: number;
  ownedMinor: number;
  ownedConfirmedCount: number;
  estimatedMinor: number;
  originalRetailMinor: number;
  averageMinor: number | null;
  medianMinor: number | null;
  byCategory: Record<string, number>;
  byBrand: Record<string, number>;
  byRetailer: Record<string, number>;
  byMonth: Record<string, number>;
};
export type FinancialInput = {
  uid: string;
  items: unknown[];
  purchases: unknown[];
  wears: unknown[];
  now: number;
  timezone?: string;
  complete?: boolean;
  wearMigrationComplete?: boolean;
  period?: FinancialPeriod;
  start?: string;
  end?: string;
  currency?: string;
  category?: string;
  brand?: string;
  retailer?: string;
  acquisition?: string;
  refund?: "any" | "partial" | "full" | "returned" | "none";
  season?: string;
  temperatureC?: number;
  hideMoney?: boolean;
};
export type FinancialAnalysis = {
  fingerprint: string;
  currencies: CurrencyFinancialSummary[];
  garments: FinancialGarment[];
  purchases: PurchaseRecord[];
  coverage: {
    owned: number;
    confirmedOwned: number;
    unknownOwned: number;
    unknownDatePurchases: number;
    invalidRecords: number;
    complete: boolean;
    wearMigrationComplete: boolean;
  };
  range: { start: string | null; end: string | null };
  note: string;
};
const aggregate = (
  values: Record<string, number>,
  key: string,
  amount: number,
) => {
  values[key] = sumPurchaseMinor([values[key] ?? 0, amount]);
};
const caches = new Map<string, { key: string; result: FinancialAnalysis }>();
export function clearFinancialAnalysisCache(uid?: string) {
  if (uid) caches.delete(uid);
  else caches.clear();
}
export function analyzeWardrobeFinancials(
  input: FinancialInput,
): FinancialAnalysis {
  const key = JSON.stringify(input);
  const cached = caches.get(input.uid);
  if (input.uid && cached?.key === key) return cached.result;
  const items = new Map(
    input.items
      .filter((raw) => isAnalysisOwnedItem(raw, input.uid))
      .map((raw) => {
        const item = normalizeWardrobeItem(raw);
        return [item.id, item] as const;
      }),
  );
  const valid = input.purchases.filter((p): p is PurchaseRecord =>
    validPurchaseRecord(p, input.uid),
  );
  const purchases = [
    ...new Map(
      valid.sort((a, b) => a.revision - b.revision).map((p) => [p.id, p]),
    ).values(),
  ];
  const byId = new Map(purchases.map((p) => [p.itemId, p]));
  const wearMap = new Map(
    input.wears.flatMap((raw) => {
      const w = record(raw);
      return w.ownerId === input.uid &&
        typeof w.itemId === "string" &&
        typeof w.count === "number" &&
        Number.isSafeInteger(w.count) &&
        w.count >= 0
        ? [[w.itemId, w.count] as const]
        : [];
    }),
  );
  const range = financialDateRange(
    input.period ?? "all",
    input.now,
    input.timezone,
    { start: input.start || "", end: input.end || "" },
  );
  const selected = purchases.filter(
    (p) =>
      (!range.start ||
        (!!p.purchaseDate &&
          p.purchaseDate >= range.start &&
          p.purchaseDate <= (range.end || "9999-12-31"))) &&
      (!input.currency || input.currency === p.currency) &&
      (!input.category || input.category === p.category) &&
      (!input.brand || input.brand === p.brand) &&
      (!input.retailer || input.retailer === p.retailer) &&
      (!input.acquisition || input.acquisition === p.acquisition) &&
      (!input.refund ||
        input.refund === "any" ||
        (input.refund === "returned" && p.returned) ||
        (input.refund === "none" && !p.refundedMinor) ||
        (input.refund === "partial" &&
          p.refundedMinor > 0 &&
          p.refundedMinor < (p.amountMinor ?? 0)) ||
        (input.refund === "full" &&
          p.refundedMinor > 0 &&
          p.refundedMinor === p.amountMinor)),
  );
  const currencies = [...new Set(selected.map((p) => p.currency))]
    .sort()
    .map((currency) => {
      const all = selected.filter((p) => p.currency === currency),
        confirmed = all.filter((p) => netPurchaseCost(p) !== null);
      const amounts = confirmed
          .map((p) => netPurchaseCost(p) as number)
          .sort((a, b) => a - b),
        owned = confirmed.filter((p) => items.has(p.itemId) && !p.returned);
      const result: CurrencyFinancialSummary = {
        currency,
        confirmedCount: confirmed.length,
        grossMinor: sumPurchaseMinor(
          confirmed.map((p) => p.amountMinor as number),
        ),
        refundedMinor: sumPurchaseMinor(confirmed.map((p) => p.refundedMinor)),
        netMinor: sumPurchaseMinor(amounts),
        ownedMinor: sumPurchaseMinor(
          owned.map((p) => netPurchaseCost(p) as number),
        ),
        ownedConfirmedCount: owned.length,
        estimatedMinor: sumPurchaseMinor(
          all
            .filter((p) => p.confirmation === "estimated")
            .map((p) => p.amountMinor ?? 0),
        ),
        originalRetailMinor: sumPurchaseMinor(
          all.map((p) => p.originalRetailMinor ?? 0),
        ),
        averageMinor: divideMinor(sumPurchaseMinor(amounts), amounts.length),
        medianMinor: amounts.length
          ? amounts.length % 2
            ? amounts[Math.floor(amounts.length / 2)]
            : divideMinor(
                amounts[amounts.length / 2 - 1] + amounts[amounts.length / 2],
                2,
              )
          : null,
        byCategory: {},
        byBrand: {},
        byRetailer: {},
        byMonth: {},
      };
      for (const p of confirmed) {
        const amount = netPurchaseCost(p) as number;
        aggregate(result.byCategory, p.category || "Unknown", amount);
        aggregate(result.byBrand, p.brand || "Unknown", amount);
        aggregate(result.byRetailer, p.retailer || "Unknown", amount);
        if (p.purchaseDate)
          aggregate(result.byMonth, p.purchaseDate.slice(0, 7), amount);
      }
      return result;
    });
  const garments: FinancialGarment[] = [...items.values()].map((item) => {
    const purchase = byId.get(item.id) ?? null,
      netMinor = netPurchaseCost(purchase),
      wears = wearMap.get(item.id) ?? 0;
    const acquired = purchase?.purchaseDate;
    const recent =
      !!acquired &&
      input.now - new Date(acquired + "T12:00:00Z").getTime() < 30 * 86400000;
    const occasion =
      item.occasions.some((o) => /formal|wedding|special|occasion/.test(o)) ||
      /formal/.test(item.formality);
    const offSeason =
      !!input.season &&
      item.seasons.length > 0 &&
      !item.seasons.includes(input.season) &&
      !item.seasons.includes("all season");
    const coldOnly =
      input.temperatureC !== undefined &&
      input.temperatureC > 25 &&
      /coat|parka|wool|winter/.test(
        `${item.name} ${item.materials.join(" ")} ${item.seasons.join(" ")}`.toLowerCase(),
      );
    const active = !purchase?.returned;
    return {
      itemId: item.id,
      name: item.name,
      category: item.role,
      brand: purchase?.brand || clean(item.metadata.brand) || "Unknown brand",
      active,
      purchase,
      netMinor,
      wears,
      cpwMinor: input.wearMigrationComplete
        ? divideMinor(netMinor ?? NaN, wears)
        : null,
      target:
        input.wearMigrationComplete && purchase?.targetCpwMinor
          ? wearsToTarget(netMinor, purchase.targetCpwMinor, wears)
          : null,
      note: !input.wearMigrationComplete
        ? "Earlier wear records are still being checked."
        : wears
          ? "Based on recorded wears, not lifetime wear history."
          : "No wears recorded yet; lifetime wear history may be incomplete.",
      suggestion:
        active &&
        purchase?.confirmation === "confirmed" &&
        !recent &&
        !occasion &&
        !offSeason &&
        !coldOnly &&
        !item.laundry &&
        wears < 3
          ? "When it suits your plans, try this with pieces you already own."
          : null,
    };
  });
  const owned = garments.filter((g) => g.active),
    confirmedOwned = owned.filter((g) => g.netMinor !== null).length;
  const result: FinancialAnalysis = {
    fingerprint: evidenceHash(key),
    currencies,
    garments,
    purchases: selected.sort(
      (a, b) =>
        (b.purchaseDate ?? "").localeCompare(a.purchaseDate ?? "") ||
        b.createdAt - a.createdAt,
    ),
    range,
    coverage: {
      owned: owned.length,
      confirmedOwned,
      unknownOwned: owned.length - confirmedOwned,
      unknownDatePurchases: purchases.filter(
        (p) => netPurchaseCost(p) !== null && !p.purchaseDate,
      ).length,
      invalidRecords: input.purchases.length - valid.length,
      complete: input.complete === true,
      wearMigrationComplete: input.wearMigrationComplete === true,
    },
    note: "Recorded net acquisition cost, not resale or market value. Currencies are separate. Dated totals use purchase dates and exclude unknown dates; refunds revise the original purchase cost.",
  };
  if (input.uid) {
    caches.delete(input.uid);
    caches.set(input.uid, { key, result });
    while (caches.size > 8) caches.delete(caches.keys().next().value as string);
  }
  return result;
}
export function hypotheticalCostPerWear(
  amountMinor: number | null,
  currency: string,
  wears = [10, 25, 50],
) {
  purchaseCurrency(currency);
  if (amountMinor === null || !validPurchaseMinor(amountMinor)) return [];
  return [...new Set(wears)]
    .filter((n) => Number.isSafeInteger(n) && n > 0)
    .map((count) => ({
      hypothetical: true as const,
      wears: count,
      costMinor: divideMinor(amountMinor, count) as number,
      currency,
    }));
}
export type OutfitValuePiece = {
  source: "owned" | "suggested";
  id: string;
  amountMinor?: number | null;
  currency?: string;
};
export function recordedOutfitValue(
  pieces: OutfitValuePiece[],
  purchases: PurchaseRecord[],
  uid: string,
  ownedItemIds: readonly string[],
) {
  const active = new Set(ownedItemIds);
  const owned = new Map(
    purchases
      .filter(
        (p) =>
          validPurchaseRecord(p, uid) && !p.returned && active.has(p.itemId),
      )
      .map((p) => [p.itemId, p]),
  );
  const seen = new Set<string>(),
    groups = new Map<
      string,
      {
        currency: string;
        ownedMinor: number;
        additionalMinor: number;
        confirmedOwned: number;
        pricedSuggestions: number;
      }
    >();
  let ownedCount = 0,
    suggestedCount = 0,
    unknownOwned = 0,
    unknownSuggested = 0;
  for (const piece of pieces) {
    const key = `${piece.source}:${piece.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const p = piece.source === "owned" ? owned.get(piece.id) : undefined;
    const amount =
      piece.source === "owned"
        ? netPurchaseCost(p)
        : validPurchaseMinor(piece.amountMinor)
          ? piece.amountMinor
          : null;
    const currency = p?.currency ?? piece.currency;
    if (piece.source === "owned") ownedCount++;
    else suggestedCount++;
    try {
      purchaseCurrency(currency);
    } catch {
      if (piece.source === "owned") unknownOwned++;
      else unknownSuggested++;
      continue;
    }
    if (amount === null) {
      if (piece.source === "owned") unknownOwned++;
      else unknownSuggested++;
      continue;
    }
    const value = groups.get(currency as string) ?? {
      currency: currency as string,
      ownedMinor: 0,
      additionalMinor: 0,
      confirmedOwned: 0,
      pricedSuggestions: 0,
    };
    if (piece.source === "owned") {
      value.ownedMinor = sumPurchaseMinor([value.ownedMinor, amount]);
      value.confirmedOwned++;
    } else {
      value.additionalMinor = sumPurchaseMinor([value.additionalMinor, amount]);
      value.pricedSuggestions++;
    }
    groups.set(value.currency, value);
  }
  return {
    currencies: [...groups.values()],
    ownedCount,
    suggestedCount,
    unknownOwned,
    unknownSuggested,
    note: "Owned purchase value and estimated additional purchase cost are separate; suggested prices exclude tax and shipping and may change.",
  };
}
