import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  analyzeWardrobeFinancials,
  financialDateKey,
  netPurchaseCost,
  type FinancialPeriod,
  type WardrobeWearEvent,
} from "../shared/wardrobeFinancial";
import { isAnalysisOwnedItem } from "../shared/wardrobeEvidence";
import { purchaseMoney } from "../shared/wardrobeMoney";
import {
  FinancialButton as Button,
  FinancialCard as Card,
  FinancialField as Field,
  FinancialText as Text,
} from "../src/components/financial/FinancialControls";
import PurchaseEditor from "../src/components/financial/PurchaseEditor";
import AuraSubpageHeader from "../src/components/ui/AuraSubpageHeader";
import { useAppTheme } from "../src/hooks/useAppTheme";
import { useAuth } from "../src/hooks/useAuth";
import { listenToItems } from "../src/lib/items";
import {
  financialAction,
  financialTimezone,
  loadMoreFinancialRecords,
  recordAdditionalWear,
  retryFinancialRecords,
  subscribeGarmentWears,
  useFinancialState,
} from "../src/lib/wardrobeFinancial";
import type { ClothingItem } from "../src/types/ClothingItem";
export default function PurchaseHistory() {
  const uid = useAuth().user?.uid || "",
    { colors } = useAppTheme(),
    params = useLocalSearchParams<{ itemId?: string }>(),
    itemId = typeof params.itemId === "string" ? params.itemId : null;
  const financial = useFinancialState();
  const scroll = useRef<ScrollView>(null);
  const [inventory, setInventory] = useState<{
    uid: string;
    items: ClothingItem[];
    complete: boolean;
  }>({ uid: "", items: [], complete: false });
  const [period, setPeriod] = useState<FinancialPeriod>("all"),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [currency, setCurrency] = useState(""),
    [category, setCategory] = useState(""),
    [brand, setBrand] = useState(""),
    [retailer, setRetailer] = useState(""),
    [acquisition, setAcquisition] = useState(""),
    [refund, setRefund] = useState<
      "any" | "partial" | "full" | "returned" | "none"
    >("any");
  const [filters, setFilters] = useState(false),
    [editing, setEditing] = useState(false),
    [rows, setRows] = useState(30),
    [wears, setWears] = useState<WardrobeWearEvent[]>([]),
    [wearLimit, setWearLimit] = useState(25),
    [moreWears, setMoreWears] = useState(false),
    [wearDate, setWearDate] = useState(
      financialDateKey(Date.now(), financialTimezone()),
    ),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    setInventory({ uid, items: [], complete: false });
    setEditing(false);
    setWears([]);
    if (!uid) return;
    return listenToItems(
      uid,
      (items, meta) =>
        setInventory({
          uid,
          items,
          complete: meta?.source === "firestore" && !meta.truncated,
        }),
      {
        status: "ALL",
        maxItems: 1000,
        onError: () =>
          setNotice("Wardrobe is incomplete. Please reconnect and try again."),
      },
    );
  }, [uid]);
  useEffect(() => {
    setEditing(false);
    setWears([]);
    setWearLimit(25);
  }, [itemId]);
  useEffect(() => {
    if (!uid || !itemId) return;
    return subscribeGarmentWears(
      uid,
      itemId,
      wearLimit,
      (events, more) => {
        setWears(events);
        setMoreWears(more);
      },
      () => setNotice("Wear history could not be loaded. Please try again."),
    );
  }, [uid, itemId, wearLimit]);
  const items = useMemo(
    () => (inventory.uid === uid ? inventory.items : []),
    [inventory, uid],
  );
  const current = useMemo(
    () => ({
      uid,
      items,
      purchases: financial.purchases,
      wears: financial.wears,
      now: Date.now(),
      timezone: financialTimezone(),
      complete: inventory.complete && !financial.hasMore && !financial.loading,
      wearMigrationComplete: financial.migrationComplete,
      hideMoney: financial.hideMoney,
    }),
    [
      uid,
      items,
      financial.purchases,
      financial.wears,
      financial.hasMore,
      financial.loading,
      financial.migrationComplete,
      financial.hideMoney,
      inventory.complete,
    ],
  );
  const all = useMemo(() => analyzeWardrobeFinancials(current), [current]);
  const filtered = useMemo(() => {
    try {
      return {
        data: analyzeWardrobeFinancials({
          ...current,
          period,
          start,
          end,
          currency: currency.trim().toUpperCase(),
          category,
          brand,
          retailer,
          acquisition,
          refund,
        }),
        error: "",
      };
    } catch {
      return {
        data: all,
        error: "Choose valid range dates in YYYY-MM-DD order.",
      };
    }
  }, [
    current,
    period,
    start,
    end,
    currency,
    category,
    brand,
    retailer,
    acquisition,
    refund,
    all,
  ]);
  const selected =
      financial.purchases.find(
        (p) => p.itemId === itemId && p.ownerId === uid,
      ) || null,
    garment = all.garments.find((g) => g.itemId === itemId),
    owned = items.find((i) => i.id === itemId && isAnalysisOwnedItem(i, uid));
  const historicalWears = financial.wears.find((w) => w.itemId === itemId && w.ownerId === uid)?.count;
  const money = (amount: number | null, code: string) =>
    purchaseMoney(amount, code, financial.hideMoney);
  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setNotice(
        e instanceof Error ? e.message : "Unable to update. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const open = (id: string) =>
    router.push({ pathname: "/purchase-history", params: { itemId: id } });
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.background }}>
      <AuraSubpageHeader
        title={itemId ? "Purchase & wear" : "Purchase history"}
        eyebrow="WARDROBE INSIGHTS"
        fallbackRoute="/insights"
        subtitle={
          itemId
            ? owned?.name || selected?.name || "Garment details"
            : "Optional, private and based on your records"
        }
      />
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 80 }}
      >
        {!uid ? (
          <Text>Sign in to see your private purchase history.</Text>
        ) : (
          <>
            <Button
              label={
                financial.hideMoney
                  ? "Show monetary values"
                  : "Hide monetary values"
              }
              disabled={busy}
              onPress={() =>
                void act(() =>
                  financialAction(
                    { op: "settings", hideMoney: !financial.hideMoney },
                    uid,
                  ),
                )
              }
            />
            {financial.loading && (
              <ActivityIndicator accessibilityLabel="Loading purchase records" />
            )}
            {!!financial.error && (
              <>
                <Text>{financial.error}</Text>
                <Button
                  label="Retry purchase records"
                  onPress={retryFinancialRecords}
                />
              </>
            )}
            {!!notice && <Text>{notice}</Text>}
            {!all.coverage.complete && (
              <Text>
                Showing available records. Totals are partial until the full
                inventory and purchase history load.
              </Text>
            )}
            {!financial.migrationComplete && (
              <Text>
                Checking earlier wear history. Cost per wear will appear when
                this finishes.
              </Text>
            )}
            {itemId ? (
              <>
                <Card title="Recorded purchase cost">
                  <Text>
                    {selected
                      ? `${selected.confirmation === "estimated" ? "Estimated value" : selected.confirmation === "confirmed" ? "Actual paid" : "Unknown purchase cost"}: ${money(selected.amountMinor, selected.currency)}`
                      : "No purchase cost recorded. A catalog price is not proof of what you paid."}
                  </Text>
                  {selected && (
                    <>
                      <Text>
                        Net acquisition cost:{" "}
                        {money(netPurchaseCost(selected), selected.currency)} ·
                        Refunded:{" "}
                        {money(selected.refundedMinor, selected.currency)}
                      </Text>
                      <Text>
                        {selected.acquisition} ·{" "}
                        {selected.purchaseDate || "Purchase date unknown"} ·{" "}
                        {selected.returned ? "Returned" : "Kept"}
                      </Text>
                      {!owned && (
                        <Text>
                          This purchase stays in history after wardrobe removal.
                        </Text>
                      )}
                    </>
                  )}
                  {(owned || selected) && !editing && (
                    <Button
                      label="Edit purchase details"
                      onPress={() => setEditing(true)}
                    />
                  )}
                  {editing && (
                    <PurchaseEditor
                      key={`${uid}:${itemId}:${selected?.revision || 0}`}
                      uid={uid}
                      itemId={itemId}
                      record={selected}
                      onClose={() => { setEditing(false); requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: true })); }}
                    />
                  )}
                </Card>
                <Card title="Cost per recorded wear">
                  <Text>
                    {garment
                      ? `${garment.wears} recorded ${garment.wears === 1 ? "wear" : "wears"}`
                      : historicalWears != null
                        ? `${historicalWears} recorded wears · Garment no longer in active wardrobe`
                        : "Garment no longer in active wardrobe"}
                  </Text>
                  <Text>
                    {!garment
                      ? "Cost per wear is not shown for garments outside the current wardrobe."
                      : garment.cpwMinor != null && selected
                      ? money(garment.cpwMinor, selected.currency) + " per wear"
                      : garment?.wears
                        ? "Confirm the amount paid to calculate cost per wear."
                        : "No wears recorded yet. Cost per wear needs at least one recorded wear."}
                  </Text>
                  <Text>
                    {garment?.note ||
                      "History may be incomplete; these are recorded wears, not lifetime wear counts."}
                  </Text>
                  {garment?.target && (
                    <Text>
                      {garment.target.required} total wears to reach the target
                      · {garment.target.additional} more recorded wears
                    </Text>
                  )}
                  {garment?.suggestion && (
                    <>
                      <Text>{garment.suggestion}</Text>
                      <Button
                        label="Style this owned piece"
                        onPress={() =>
                          router.push({
                            pathname: "/(tabs)/ai",
                            params: {
                              prompt: `Build an outfit around ${garment.name} using only my owned pieces.`,
                              promptKey: String(Date.now()),
                              requiredItemIds: itemId,
                            },
                          })
                        }
                      />
                    </>
                  )}
                </Card>
                <Card title="Wear history">
                  <Text>
                    A new entry is one separate wear. Plans, views, saves and
                    purchases do not count. Reversed entries remain visible for
                    clarity.
                  </Text>
                  {!!owned && !selected?.returned && (
                    <>
                      <Field
                        label="Wear date (YYYY-MM-DD)"
                        value={wearDate}
                        onChangeText={setWearDate}
                      />
                      <Button
                        label="Record a new wear"
                        disabled={busy}
                        onPress={() =>
                          void act(() =>
                            recordAdditionalWear(uid, [itemId], wearDate),
                          )
                        }
                      />
                    </>
                  )}
                  {wears.map((w, index) => (
                    <View key={w.id} style={{ gap: 6 }}>
                      <Text>
                        {w.dateKey} · {new Date(w.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {w.active ? "Recorded" : "Reversed"}
                        {w.source === "legacy" ? " · earlier record" : ""}
                      </Text>
                      {w.active && (
                        <Button
                          label={`Undo wear on ${w.dateKey}, entry ${index + 1}`}
                          disabled={busy}
                          onPress={() =>
                            void act(() =>
                              financialAction(
                                { op: "undoWear", id: w.id },
                                uid,
                              ),
                            )
                          }
                        />
                      )}
                    </View>
                  ))}
                  {moreWears && (
                    <Button
                      label="Load earlier wear history"
                      onPress={() => setWearLimit((n) => n + 25)}
                    />
                  )}
                </Card>
              </>
            ) : (
              <>
                <Card title="Recorded wardrobe value">
                  <Text>
                    {all.coverage.confirmedOwned} of {all.coverage.owned} owned
                    garments have confirmed purchase costs.{" "}
                    {all.coverage.unknownOwned} have unknown or estimated costs.
                  </Text>
                  {all.currencies.map((c) => (
                    <Text key={c.currency}>
                      {c.currency} · Currently owned{" "}
                      {money(c.ownedMinor, c.currency)} · All purchase history,
                      net {money(c.netMinor, c.currency)}
                    </Text>
                  ))}
                  <Text>
                    Recorded net acquisition cost, not resale or market value.
                    Gifts and free items can be confirmed at zero. Estimates
                    stay outside actual spending.
                  </Text>
                </Card>
                <Card title="Spending history">
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                  >
                    {(
                      [
                        ["all", "All time"],
                        ["week", "This week"],
                        ["month", "This month"],
                        ["previous_month", "Previous month"],
                        ["year", "This year"],
                        ["previous_year", "Previous year"],
                        ["custom", "Custom dates"],
                      ] as const
                    ).map(([p, label]) => (
                      <Button
                        key={p}
                        label={label}
                        disabled={period === p}
                        onPress={() => setPeriod(p)}
                      />
                    ))}
                  </View>
                  {period === "custom" && (
                    <>
                      <Field
                        label="Range start (YYYY-MM-DD)"
                        value={start}
                        onChangeText={setStart}
                      />
                      <Field
                        label="Range end (YYYY-MM-DD)"
                        value={end}
                        onChangeText={setEnd}
                      />
                    </>
                  )}
                  <Button
                    label={
                      filters ? "Hide purchase filters" : "Filter purchases"
                    }
                    onPress={() => setFilters(!filters)}
                  />
                  {filters && (
                    <>
                      <Field
                        label="Currency filter (empty for all)"
                        value={currency}
                        onChangeText={setCurrency}
                        autoCapitalize="characters"
                      />
                      <Field
                        label="Category filter (exact name)"
                        value={category}
                        onChangeText={setCategory}
                      />
                      <Field
                        label="Brand filter (exact name)"
                        value={brand}
                        onChangeText={setBrand}
                      />
                      <Field
                        label="Retailer filter (exact name)"
                        value={retailer}
                        onChangeText={setRetailer}
                      />
                      <Field
                        label="Acquisition filter (empty for all)"
                        value={acquisition}
                        onChangeText={setAcquisition}
                      />
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        {(
                          [
                            "any",
                            "none",
                            "partial",
                            "full",
                            "returned",
                          ] as const
                        ).map((r) => (
                          <Button
                            key={r}
                            label={`Refund filter: ${r}`}
                            disabled={refund === r}
                            onPress={() => setRefund(r)}
                          />
                        ))}
                      </View>
                    </>
                  )}
                  {!!filtered.error ? (
                    <Text>{filtered.error}</Text>
                  ) : (
                    filtered.data.currencies.map((c) => (
                      <View key={c.currency} style={{ gap: 8 }}>
                        <Text>
                          {c.currency}: paid {money(c.grossMinor, c.currency)} ·
                          refunds {money(c.refundedMinor, c.currency)} · net{" "}
                          {money(c.netMinor, c.currency)}
                        </Text>
                        <Text>
                          Average {money(c.averageMinor, c.currency)} · Median{" "}
                          {money(c.medianMinor, c.currency)} · Estimated value{" "}
                          {money(c.estimatedMinor, c.currency)}
                        </Text>
                        {(
                          [
                            "byMonth",
                            "byCategory",
                            "byBrand",
                            "byRetailer",
                          ] as const
                        ).map((k) => (
                          <Text key={k}>
                            {k.replace("by", "By ")}:{" "}
                            {Object.entries(c[k])
                              .map(
                                ([name, amount]) =>
                                  `${name}: ${money(amount, c.currency)}`,
                              )
                              .join(" · ") || "None recorded"}
                          </Text>
                        ))}
                      </View>
                    ))
                  )}
                  <Text>
                    {all.coverage.unknownDatePurchases} confirmed purchases have
                    unknown dates and are excluded from dated periods. Refunds
                    revise the original purchase cost; no currency conversion is
                    performed.
                  </Text>
                </Card>
                <Card title="Purchases">
                  <Text>
                    Confirmed wishlist purchases appear once, even before adding
                    the garment. Removed garments retain purchase history until
                    you delete those details.
                  </Text>
                  {filtered.data.purchases.slice(0, rows).map((p) => (
                    <View key={p.id} style={{ gap: 6 }}>
                      <Text>
                        {p.name} · {p.purchaseDate || "Unknown date"} ·{" "}
                        {p.confirmation} ·{" "}
                        {money(
                          p.confirmation === "estimated"
                            ? p.amountMinor
                            : netPurchaseCost(p),
                          p.currency,
                        )}
                        {p.returned ? " · Returned" : ""}
                      </Text>
                      <Button
                        label={`Purchase details: ${p.name}`}
                        onPress={() => open(p.itemId)}
                      />
                    </View>
                  ))}
                  {filtered.data.purchases.length > rows && (
                    <Button
                      label="Show more purchases"
                      onPress={() => setRows((n) => n + 30)}
                    />
                  )}
                </Card>
                <Card title="Garment purchase & wear details">
                  {all.garments.slice(0, rows).map((g) => (
                    <View key={g.itemId} style={{ gap: 6 }}>
                      <Text>
                        {g.name} · {g.wears} recorded wears
                        {g.purchase && g.cpwMinor != null
                          ? " · " +
                            money(g.cpwMinor, g.purchase.currency) +
                            "/wear"
                          : ""}
                      </Text>
                      <Button
                        label={`Record details: ${g.name}`}
                        onPress={() => open(g.itemId)}
                      />
                    </View>
                  ))}
                  {all.garments.length > rows && (
                    <Button
                      label="Show more garments"
                      onPress={() => setRows((n) => n + 30)}
                    />
                  )}
                </Card>
              </>
            )}
            {financial.hasMore && (
              <Button
                label="Load more purchase and wear summaries"
                onPress={loadMoreFinancialRecords}
              />
            )}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
