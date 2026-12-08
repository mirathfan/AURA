import { financialOutfitPieces } from "../../../../shared/wardrobeFinancialOutfit";
import { getFirestore } from "firebase-admin/firestore";
import { assertAiConsent } from "../../shared/aiConsent";
import {
  analyzeWardrobeFinancials,
  financialDateKey,
  recordedOutfitValue,
  type FinancialInput,
  type FinancialPeriod,
} from "../../../../shared/wardrobeFinancial";
import {
  purchaseMinor,
  purchaseMoney,
  wearsToTarget,
} from "../../../../shared/wardrobeMoney";
import { wardrobeFinancialIntent } from "../../../../shared/wardrobeFinancialIntent";
import {
  isAnalysisOwnedItem,
  record,
} from "../../../../shared/wardrobeEvidence";
import { classifyAuraStylingAgentIntent } from "./agentIntent";
import { sanitizeAgentResponse } from "./agentResponse";
import type { AuraAgentDeps } from "./agentNodes";
import type {
  AuraStylingAgentRequest,
  AuraStylingAgentResponse,
} from "./agentTypes";
export type FinancialAgentData = {
  items: unknown[];
  purchases: unknown[];
  wears: unknown[];
  savedOutfits: unknown[];
  complete: boolean;
  hideMoney: boolean;
  wearMigrationComplete: boolean;
};
export type FinancialAgentDeps = {
  load?: (uid: string) => Promise<FinancialAgentData>;
  now?: () => number;
};
async function load(uid: string): Promise<FinancialAgentData> {
  const user = getFirestore().doc(`users/${uid}`);
  const [items, purchases, wears, saved, state] = await Promise.all(
    [
      "items",
      "purchases",
      "wearSummaries",
      "savedOutfits",
      "financialState",
    ].map((name) =>
      user
        .collection(name)
        .orderBy("__name__")
        .limit(name === "financialState" ? 10 : 501)
        .get(),
    ),
  );
  const rows = (s: typeof items) =>
    s.docs.slice(0, 500).map((d) => ({ ...d.data(), id: d.id }));
  return {
    items: rows(items),
    purchases: rows(purchases),
    wears: rows(wears),
    savedOutfits: rows(saved),
    complete: [items, purchases, wears, saved].every((s) => s.size <= 500),
    hideMoney:
      state.docs.find((d) => d.id === "settings")?.get("hideMoney") === true,
    wearMigrationComplete:
      state.docs.find((d) => d.id === "migration")?.get("complete") === true,
  };
}
export function answerFinancialQuestion(
  uid: string,
  request: AuraStylingAgentRequest,
  data: FinancialAgentData,
  now: number,
) {
  const query = request.query || "",
    q = query.toLowerCase(),
    intent = wardrobeFinancialIntent(query);
  if (!intent) return null;
  const day =
    request.localDate && /^\d{4}-\d{2}-\d{2}$/.test(request.localDate)
      ? request.localDate
      : financialDateKey(now);
  const base: FinancialInput = {
    uid,
    ...data,
    now: Date.parse(day + "T12:00:00Z"),
    timezone: "UTC",
    complete: data.complete,
    wearMigrationComplete: data.wearMigrationComplete,
  };
  const a = analyzeWardrobeFinancials(base),
    coverage = `${a.coverage.confirmedOwned} of ${a.coverage.owned} current owned garments have confirmed costs. ${data.complete ? "" : "Available records are partial. "}${data.wearMigrationComplete ? "Wears are recorded history, not lifetime usage." : "Earlier wear records are still being checked."}`;
  if (data.hideMoney)
    return {
      message:
        "Monetary values are hidden in your privacy preference. You can change this in Purchase history. No financial details were sent to a model.",
      itemIds: [],
    };
  const active = a.garments.filter((g) => g.active),
    known = active.filter((g) => g.purchase && g.netMinor !== null),
    money = purchaseMoney;
  const selectedIds = request.selectedItemIds?.length
    ? request.selectedItemIds
    : request.conversationContext?.selectedItemIds || [];
  const terms =
    q.match(
      /\b(?:black|white|brown|blue|red|jacket|coat|shirt|trousers|pants|boots|shoes|dress)\b/g,
    ) || [];
  const explicitNames = active.filter((g) => g.name.trim().length >= 3 && q.includes(g.name.trim().toLowerCase()));
  const longestName = Math.max(0, ...explicitNames.map((g) => g.name.trim().length));
  const named = selectedIds.length
    ? active.filter((g) => selectedIds.includes(g.itemId))
    : explicitNames.length
      ? explicitNames.filter((g) => g.name.trim().length === longestName)
    : terms.length
      ? active.filter((g) =>
          terms.every((t) =>
            `${g.name} ${g.category}`.toLowerCase().includes(t),
          ),
        )
      : [];
  const picked = named.length === 1 ? named[0] : null;
  let message = "",
    ids: string[] = [];
  const listing = (rows: typeof active, kind: "cost" | "cpw" | "wear") => {
    ids = [...new Set([...ids, ...rows.slice(0, 10).map((g) => g.itemId)])];
    return (
      rows
        .slice(0, 10)
        .map(
          (g) =>
            `${g.name}: ${kind === "wear" ? g.wears + " recorded wears" : money(kind === "cpw" ? g.cpwMinor : g.netMinor, g.purchase!.currency) + (kind === "cpw" ? " per recorded wear" : " net purchase cost")}`,
        )
        .join("\n") || "No matching confirmed records are available."
    );
  };
  if (intent === "value")
    message =
      a.currencies
        .map(
          (c) =>
            `${c.currency}: ${money(c.ownedMinor, c.currency)} recorded current wardrobe value; ${money(c.netMinor, c.currency)} net purchase history.`,
        )
        .join("\n") || "No confirmed purchase costs are recorded.";
  if (intent === "spending") {
    const period: FinancialPeriod = /last month|previous month/.test(q)
      ? "previous_month"
      : /this month/.test(q)
        ? "month"
        : /last year|previous year/.test(q)
          ? "previous_year"
          : /this year/.test(q)
            ? "year"
            : /this week/.test(q)
              ? "week"
              : "all";
    const namedScope = q.match(/\b(?:spent|spend|spending)\s+(?:on|at|with|from)\s+(.+)/)?.[1];
    const namedBrands = [...new Set(a.purchases.map(p => p.brand).filter((brand): brand is string => Boolean(brand)))].filter(brand => {
      const escaped = brand.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "u").test(namedScope ?? q);
    });
    if (namedBrands.length > 1) return { message: "I matched more than one recorded brand. Ask about one brand at a time so the spending scope is clear.", itemIds: [] };
    const requestedBrand = namedBrands[0];
    // An unresolved named scope must never silently become the all-brand total.
    const asksNamedBrand = /\b(?:spent|spend|spending)\s+(?:on|at|with|from)\s+/.test(q) && !/\bon (?:clothes|clothing|my wardrobe|my closet)\b/.test(q);
    if (asksNamedBrand && !requestedBrand) return { message: "I could not match that brand to a confirmed purchase record. Use the brand name recorded in Purchase history.", itemIds: [] };
    const totals = analyzeWardrobeFinancials({ ...base, period, ...(requestedBrand ? { brand: requestedBrand } : {}) });
    message =
      totals.currencies
        .map(
          (c) =>
            `${c.currency}: ${money(c.netMinor, c.currency)} net recorded spending${requestedBrand ? ` on ${requestedBrand}` : ""} (${money(c.grossMinor, c.currency)} paid, ${money(c.refundedMinor, c.currency)} refunded).`,
        )
        .join("\n") || "No confirmed purchases match this period.";
    message += ` ${a.coverage.unknownDatePurchases} confirmed purchases have unknown dates; dated periods exclude them. Refunds revise their original purchase cost.`;
  }
  if (["expensive", "low_cpw", "high_cpw"].includes(intent)) {
    message =
      [...new Set(known.map((g) => g.purchase!.currency))]
        .map(
          (currency) =>
            `${currency}:\n${listing(
              known
                .filter(
                  (g) =>
                    g.purchase!.currency === currency &&
                    (intent === "expensive" || g.cpwMinor !== null),
                )
                .sort((x, y) =>
                  intent === "expensive"
                    ? (y.netMinor || 0) - (x.netMinor || 0)
                    : intent === "low_cpw"
                      ? (x.cpwMinor || 0) - (y.cpwMinor || 0)
                      : (y.cpwMinor || 0) - (x.cpwMinor || 0),
                ),
              intent === "expensive" ? "cost" : "cpw",
            )}`,
        )
        .join("\n") || "No confirmed costs are available.";
  }
  if (intent === "used")
    message = listing(
      known.filter((g) => g.wears > 0).sort((x, y) => y.wears - x.wears),
      "wear",
    );
  if (intent === "more")
    message =
      listing(
        active.filter((g) => g.suggestion),
        "wear",
      ) +
      " Wear a piece when it fits your plans; recent, seasonal and special-occasion items are not automatically underused.";
  if (intent === "unworn")
    message =
      listing(
        known.filter((g) => !g.wears),
        "wear",
      ) +
      " No recorded wear does not establish that an item has never been worn.";
  if (intent === "count") {
    message = picked
      ? `${picked.name}: ${picked.wears} recorded wears.`
      : "Select one owned garment, or give its exact color and garment name, so I use the right wear record.";
    ids = picked ? [picked.itemId] : [];
  }
  if (intent === "target") {
    const target =
      /([$£€₹])\s*(\d+(?:\.\d+)?)|\b(USD|EUR|GBP|INR|CAD|AED|JPY|KWD)\s*(\d+(?:\.\d+)?)/i.exec(
        query,
      );
    const currency =
      target?.[3]?.toUpperCase() ||
      { $: "USD", "£": "GBP", "€": "EUR", "₹": "INR" }[target?.[1] || ""];
    if (!picked || !target || !currency)
      message =
        "Select one garment and a target amount with its currency to calculate the recorded wears needed.";
    else if (picked.purchase?.currency !== currency || picked.netMinor === null)
      message =
        "Confirm the garment’s amount paid and use the same currency for the target. No currency conversion is performed.";
    else {
      const amount = purchaseMinor(target[2] || target[4], currency);
      const result =
        amount && data.wearMigrationComplete
          ? wearsToTarget(
              picked.netMinor,
              amount,
              picked.wears,
              /under|below|less than/.test(q),
            )
          : null;
      message = result
        ? `${picked.name}: ${result.required} total recorded wears, ${result.additional} more, to get ${result.strict ? "strictly below" : "at or below"} ${money(amount, currency)} per wear.`
        : "A positive target and completed wear history are needed.";
      ids = [picked.itemId];
    }
  }
  if (intent === "brand")
    message =
      a.currencies
        .map((c) => {
          const top = Object.entries(c.byBrand).sort((a, b) => b[1] - a[1])[0];
          return top
            ? `${c.currency}: ${top[0]} has the highest recorded net spending, ${money(top[1], c.currency)}.`
            : "";
        })
        .filter(Boolean)
        .join("\n") || "No confirmed brand spending is recorded.";
  const ownedIds = data.items
    .filter((i) => isAnalysisOwnedItem(i, uid))
    .map((i) => String(record(i).id));
  if (intent === "complete_outfit") {
    const previous =
      request.previousOutfit ||
      data.savedOutfits.find(
        (o) =>
          record(o).outfitId === request.conversationContext?.selectedOutfitId,
      ) ||
      request.conversationContext?.priorOutfitRefs.find(
        (o) => o.outfitId === request.conversationContext?.selectedOutfitId,
      );
    const v = recordedOutfitValue(
      financialOutfitPieces(previous),
      a.purchases,
      uid,
      ownedIds,
    );
    message =
      v.ownedCount + v.suggestedCount
        ? v.currencies
            .map(
              (c) =>
                `${c.currency}: ${money(c.ownedMinor, c.currency)} owned purchase value; ${money(c.additionalMinor, c.currency)} estimated additional purchase cost.`,
            )
            .join("\n") +
          ` ${v.unknownOwned} owned costs and ${v.unknownSuggested} suggested costs are unknown. Listed prices may change; tax and shipping are excluded.`
        : "Select the outfit you mean. I will keep owned value separate from suggested purchase cost.";
  }
  if (intent === "saved_outfit") {
    const values = data.savedOutfits
      .map((o) => ({
        raw: record(o),
        value: recordedOutfitValue(
          financialOutfitPieces(o),
          a.purchases,
          uid,
          ownedIds,
        ),
      }))
      .filter((o) => !o.raw.deletedAt && o.raw.active !== false);
    const codes = [
      ...new Set(
        values.flatMap((o) => o.value.currencies.map((c) => c.currency)),
      ),
    ];
    message =
      codes
        .map((code) => {
          const ranked = values
            .filter(
              (o) =>
                o.value.unknownOwned === 0 &&
                o.value.suggestedCount === 0 &&
                o.value.currencies.length === 1 &&
                o.value.currencies[0].currency === code,
            )
            .sort(
              (x, y) =>
                y.value.currencies[0].ownedMinor -
                x.value.currencies[0].ownedMinor,
            );
          const top = ranked[0];
          return top
            ? `${code}: ${String(top.raw.title || "Saved outfit")} has the highest fully recorded owned value, ${money(top.value.currencies[0].ownedMinor, code)}.`
            : "No fully priced saved owned outfit can be compared in " +
                code +
                ".";
        })
        .join("\n") ||
      "No fully priced saved outfit is available. Mixed currencies and unknown prices are not combined.";
  }
  if (intent === "hypothetical")
    message =
      "Open a saved or suggested product’s cost-per-wear scenario to choose an advertised price and number of future wears. This is hypothetical, not recorded usage or a recommendation to buy.";
  if (
    !data.wearMigrationComplete &&
    ["count", "low_cpw", "high_cpw", "used", "more", "unworn"].includes(intent)
  )
    message =
      "Earlier wear records are still being checked. Open Purchase history to finish restoring them before comparing usage.";
  return {
    message:
      message +
      "\n\n" +
      coverage +
      " Costs are recorded acquisition amounts, not resale value. Currencies stay separate.",
    itemIds: ids,
  };
}
export async function runFinancialAgent(
  uid: string,
  request: AuraStylingAgentRequest,
  deps: AuraAgentDeps,
): Promise<AuraStylingAgentResponse | null> {
  if (
    !wardrobeFinancialIntent(request.query || "") ||
    request.mode === "feedback"
  )
    return null;
  await assertAiConsent(uid);
  const data = await (deps.financial?.load || load)(uid),
    answer = answerFinancialQuestion(
      uid,
      request,
      data,
      deps.financial?.now?.() || Date.now(),
    );
  if (!answer) return null;
  return sanitizeAgentResponse({
    mode: "unknown",
    intent: classifyAuraStylingAgentIntent({ ...request, mode: "unknown" }),
    message: answer.message,
    messageSource: "template",
    suggestedActions: [],
    financialEvidence: {
      itemIds: answer.itemIds,
      complete: data.complete,
      providerRequests: 0,
      modelRequests: 0,
    },
  } as AuraStylingAgentResponse);
}
