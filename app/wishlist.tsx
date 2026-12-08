import HypotheticalWearCost from "@/src/components/financial/HypotheticalWearCost";
import { returnToShopping } from "@/src/navigation/returnToShopping";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { SafeScreen } from "@/src/components/SafeScreen";
import AuraBackButton from "@/src/components/ui/AuraBackButton";
import { AuraCard } from "@/src/components/ui/AuraPrimitives";
import { AuraButton, AuraText } from "@/src/components/ui/auraStylePrimitives";
import { useAppTheme } from "@/src/hooks/useAppTheme";
import {
  useWishlist,
  wishlistAction,
  retryWishlist,
  loadMoreWishlist,
} from "@/src/lib/wishlist";
import {
  sortWishlist,
  safeWishlistUrl,
  wishlistEventMessage,
  wishlistMinor,
  wishlistMoney,
  wishlistPriceStatus,
  wishlistPriceHistory,
  wishlistSizeLabel,
  verifiedWishlistObservation,
  type WishlistItem,
  type WishlistSort,
} from "@/shared/wishlist";
import { currencyDigits, minorToMoney } from "@/shared/stylistShopping";
import { evaluateWardrobePurchase } from "@/shared/wardrobeAnalysis";
import { listenToItems } from "@/src/lib/items";
import { subscribeUserProfilePreferences } from "@/src/lib/userProfile";
import {
  setVisualSource,
  visualSourceForProduct,
} from "@/src/lib/visualSearch";
import { localDateKey } from "@/src/lib/auraAgentWeather";
import { refreshWishlistProduct } from "@/src/lib/wishlistRefresh";
import type { ProductOption } from "@/shared/shoppingProducts";
import type { ClothingItem } from "@/src/types/ClothingItem";
import type { UserProfilePreferences } from "@/src/types/UserProfilePreferences";

const sorts: [WishlistSort, string][] = [
  ["recent", "Recent"],
  ["price_low", "Lowest price"],
  ["price_high", "Highest price"],
  ["dropped", "Price dropped"],
  ["target", "Target reached"],
  ["size", "My size"],
  ["brand", "Brand"],
  ["category", "Category"],
];
export const wishlistTitle = (i: WishlistItem) =>
  i.bookmark.name || i.metadata?.name || "Saved product";

function WishlistDetail({
  item,
  onSelect,
}: {
  item: WishlistItem;
  onSelect: (id: string | null) => void;
}) {
  const { colors } = useAppTheme();
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<ProductOption | null>(null);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [name, setName] = useState(item.bookmark.name);
  const [notes, setNotes] = useState(item.bookmark.notes);
  const [target, setTarget] = useState(
    item.targetMinor === null
      ? ""
      : String(minorToMoney(item.targetMinor, item.identity.currency)),
  );
  const [size, setSize] = useState(wishlistSizeLabel(item.preferredSize));
  const [percent, setPercent] = useState(
    item.alerts.percent === null ? "" : String(item.alerts.percent),
  );
  const [alerts, setAlerts] = useState(item.alerts);
  const [purchase, setPurchase] = useState(false);
  const [paid, setPaid] = useState("");
  const [currency, setCurrency] = useState(item.identity.currency);
  const [date, setDate] = useState(localDateKey());
  const [retailer, setRetailer] = useState(item.identity.merchant);
  const [variant, setVariant] = useState(
    item.identity.selection
      .filter((s) => s.name !== "size")
      .map((s) => s.label)
      .join(", "),
  );
  const [advising, setAdvising] = useState(false);
  const [wardrobe, setWardrobe] = useState<{
    items: ClothingItem[];
    profile: UserProfilePreferences | null;
    loaded: boolean;
    complete: boolean;
  }>({ items: [], profile: null, loaded: false, complete: false });
  useEffect(() => {
    if (!advising) return;
    let active = true;
    const stopItems = listenToItems(
      item.ownerId,
      (items, meta) => {
        if (active)
          setWardrobe((v) => ({
            ...v,
            items,
            loaded: true,
            complete: meta?.source === "firestore" && !meta.truncated,
          }));
      },
      {
        status: "ALL",
        maxItems: 1000,
        onError: () => {
          if (active)
            setWardrobe((v) => ({ ...v, loaded: true, complete: false }));
        },
      },
    );
    const stopProfile = subscribeUserProfilePreferences(
      item.ownerId,
      (profile) => {
        if (active) setWardrobe((v) => ({ ...v, profile }));
      },
    );
    return () => {
      active = false;
      stopItems();
      stopProfile();
    };
  }, [advising, item.ownerId]);
  const product = useMemo(
    () =>
      fresh ||
      (item.metadata
        ? {
            title: item.metadata.name,
            category: item.metadata.category,
            colours: item.metadata.colors,
            brand: item.metadata.brand,
            currency: item.identity.currency,
            price:
              wishlistPriceStatus(item) !== "verified" ||
              item.latest?.priceMinor == null
                ? undefined
                : minorToMoney(item.latest.priceMinor, item.identity.currency),
            productIdentity: {
              provider: item.identity.provider,
              productId: item.identity.productId,
              selectedOptions: item.identity.selection,
            },
          }
        : null),
    [fresh, item],
  );
  const advice = useMemo(
    () =>
      product && advising && wardrobe.loaded
        ? evaluateWardrobePurchase(
            {
              userId: item.ownerId,
              items: wardrobe.items,
              preferences: wardrobe.profile,
              inventoryComplete: wardrobe.complete,
            },
            product,
          )
        : null,
    [product, advising, wardrobe, item.ownerId],
  );
  const text = { color: colors.textSecondary, fontSize: 14, lineHeight: 20 };
  const input = [
    styles.input,
    { color: colors.text, borderColor: colors.border },
  ];
  async function act(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      Alert.alert(
        "Wishlist",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function saveSettings() {
    Keyboard.dismiss();
    const targetMinor = target.trim()
      ? wishlistMinor(Number(target), item.identity.currency)
      : null;
    if (target.trim() && targetMinor === null)
      throw new Error("Enter a valid target price in this currency.");
    const percentage = percent.trim() ? Number(percent) : null;
    await wishlistAction({
      op: "edit",
      id: item.id,
      name,
      notes,
      targetMinor,
      alerts: { ...alerts, percent: percentage },
    });
    Alert.alert("Wishlist updated", "Your preferences have been saved.");
  }
  async function confirmPurchase() {
    const amountMinor = paid.trim()
      ? wishlistMinor(Number(paid), currency.toUpperCase())
      : null;
    if (paid.trim() && amountMinor === null)
      throw new Error("Enter the actual amount paid or leave it blank.");
    await wishlistAction({
      op: "purchase",
      id: item.id,
      purchase: {
        amountMinor,
        currency: currency.toUpperCase(),
        date,
        retailer,
        size,
        variant,
      },
    });
    setPurchase(false);
  }
  async function reviewGarment() {
    const result = await wishlistAction({ op: "beginImport", id: item.id });
    const id = String(result.ownedItemId);
    if (result.imported)
      router.push({ pathname: "/(tabs)/item/[id]", params: { id } });
    else
      router.push({
        pathname: "/(tabs)/add",
        params: { editId: id, addSession: `wishlist-${item.id}` },
      });
  }
  function similar(cheaper = false) {
    if (!fresh?.imageUrl) {
      Alert.alert(
        "Choose a photo",
        "Refresh product details or select your own photo in Find Similar.",
      );
      setVisualSource(undefined);
    } else setVisualSource(visualSourceForProduct(fresh, cheaper));
    router.push("/visual-search");
  }
  const priceHistory = wishlistPriceHistory(item);
  const status = wishlistPriceStatus(item);
  const image = fresh?.imageUrl || item.metadata?.imageUrl;
  return (
    <>
      <AuraCard style={styles.card}>
        {image && failedImage !== image ? (
          <Image
            onError={() => setFailedImage(image)}
            source={{ uri: image }}
            cachePolicy="memory"
            contentFit="contain"
            style={styles.photo}
            accessibilityLabel="Saved product photograph"
          />
        ) : (
          <View
            style={[styles.placeholder, { backgroundColor: colors.surface }]}
          >
            <Text style={text}>Product photo available on refresh</Text>
          </View>
        )}
        <AuraText variant="section">
          {fresh?.title || wishlistTitle(item)}
        </AuraText>
        <Text style={text}>
          {item.metadata?.brand || fresh?.brand || item.identity.merchant}
        </Text>
        <Text style={text}>
          {item.identity.selection
            .map((s) => `${s.name}: ${s.label}`)
            .join(" · ") || "No variant selected"}{" "}
          · {item.identity.country} / {item.identity.currency}
        </Text>
        <AuraText variant="section">
          {wishlistMoney(item.latest?.priceMinor, item.identity.currency)}
        </AuraText>
        <Text style={text}>
          {status === "verified"
            ? "Verified observation"
            : status === "stale"
              ? "Stale observation — check before buying"
              : status === "listed"
                ? "Last listed price — not verified"
                : "Current price is not verified"}
          {item.latest ? ` · ${new Date(item.latest.at).toLocaleString()}` : ""}
        </Text>
        <HypotheticalWearCost amountMinor={item.latest?.priceMinor ?? null} currency={item.identity.currency} />
        {fresh?.price != null ? (
          <Text style={text}>
            Refreshed listing:{" "}
            {wishlistMoney(
              wishlistMinor(
                fresh.price,
                fresh.currency || item.identity.currency,
              ),
              fresh.currency || item.identity.currency,
            )}
            . Confirm the price and selected size with the retailer.
          </Text>
        ) : null}
        <Text style={text}>
          Selected-size availability:{" "}
          {item.latest &&
          verifiedWishlistObservation(item, item.latest, Date.now())
            ? item.latest?.selectedSize === item.preferredSize
              ? item.latest?.sizeStock.replace(/_/g, " ")
              : "unknown"
            : "unverified"}
        </Text>
        <Text style={text}>
          {item.status === "imported"
            ? "Purchased · added to closet"
            : item.status === "purchased"
              ? "Purchased · not yet added to closet"
              : "Saved · not owned"}
        </Text>
        {item.retention === "bookmark_only" ? (
          <Text style={text}>
            Your bookmark is saved. Product details can be refreshed on request;
            price history and monitoring are not yet available for this source.
          </Text>
        ) : null}
        <AuraButton
          label="Refresh product details"
          variant="secondary"
          disabled={busy}
          onPress={() =>
            void act(async () => {
              const p = await refreshWishlistProduct(item);
              if (!p)
                throw new Error(
                  "This exact product and selection could not be verified. Your bookmark is still saved.",
                );
              setFresh(p);
            })
          }
        />
        <AuraButton
          label="View at retailer"
          variant="tertiary"
          disabled={busy}
          onPress={() =>
            void act(async () => {
              const url = safeWishlistUrl(
                fresh?.merchantUrl ||
                  fresh?.productUrl ||
                  item.bookmark.originalMerchantUrl,
              );
              if (!url)
                throw new Error(
                  "Refresh product details to get a valid merchant link.",
                );
              await Linking.openURL(url);
            })
          }
        />
      </AuraCard>
      <AuraCard style={styles.card}>
        <AuraText variant="section">Your preferences</AuraText>
        <Text style={text}>Bookmark name</Text>
        <TextInput
          accessibilityLabel="Bookmark name"
          style={input}
          value={name}
          onChangeText={setName}
          placeholder="Name this saved product"
          placeholderTextColor={colors.textMuted}
          maxLength={160}
        />
        <Text style={text}>Target price ({item.identity.currency})</Text>
        <TextInput
          accessibilityLabel="Target price"
          style={input}
          keyboardType="decimal-pad"
          value={target}
          onChangeText={setTarget}
          placeholder="Optional"
          placeholderTextColor={colors.textMuted}
        />
        <Text style={text}>Preferred size</Text>
        <TextInput
          accessibilityLabel="Preferred size"
          style={input}
          value={size}
          onChangeText={setSize}
          autoCapitalize="characters"
          maxLength={40}
        />
        {size.trim().toLowerCase() !== (item.preferredSize || "") ? (
          <AuraButton
            label="Save this size as a separate variant"
            variant="tertiary"
            disabled={busy}
            onPress={() =>
              void act(async () => {
                const result = await wishlistAction({
                  op: "variant",
                  id: item.id,
                  size,
                });
                onSelect((result.item as WishlistItem).id);
              })
            }
          />
        ) : null}
        <Text style={text}>Notes</Text>
        <TextInput
          accessibilityLabel="Wishlist notes"
          style={[input, { minHeight: 75 }]}
          multiline
          value={notes}
          onChangeText={setNotes}
          maxLength={2000}
        />
        {(
          [
            ["enabled", "Alerts for this item"],
            ["priceDrop", "Price decreases"],
            ["target", "Target price reached"],
            ["restock", "Product restock"],
            ["sizeRestock", "Selected size restock"],
          ] as const
        ).map(([key, label]) => (
          <View key={key} style={styles.row}>
            <Text style={[text, { flex: 1 }]}>{label}</Text>
            <Switch
              accessibilityLabel={label}
              value={alerts[key]}
              onValueChange={(value) =>
                setAlerts((v) => ({ ...v, [key]: value }))
              }
            />
          </View>
        ))}
        <Text style={text}>Percentage reduction from saved price</Text>
        <TextInput
          accessibilityLabel="Percentage reduction"
          style={input}
          value={percent}
          onChangeText={setPercent}
          keyboardType="number-pad"
          placeholder="Optional, 1–99"
          placeholderTextColor={colors.textMuted}
        />
        <AuraButton
          label="Save wishlist preferences"
          disabled={busy}
          onPress={() => void act(saveSettings)}
        />
        <AuraButton
          label={
            alerts.snoozedUntil > Date.now()
              ? "Resume alerts"
              : "Snooze alerts for a week"
          }
          variant="tertiary"
          disabled={busy}
          onPress={() =>
            void act(async () => {
              const next = {
                ...alerts,
                snoozedUntil:
                  alerts.snoozedUntil > Date.now()
                    ? 0
                    : Date.now() + 7 * 86400000,
              };
              await wishlistAction({ op: "edit", id: item.id, alerts: next });
              setAlerts(next);
            })
          }
        />
      </AuraCard>
      <AuraCard style={styles.card}>
        <AuraText variant="section">Price history</AuraText>
        <Text style={text}>
          {priceHistory.length < 2
            ? "More verified observations are needed to show a price history."
            : `${priceHistory.length} observed prices · ${item.identity.currency}`}
        </Text>
        {item.firstObservedMinor !== null ? (
          <Text style={text}>
            First{" "}
            {wishlistMoney(item.firstObservedMinor, item.identity.currency)} ·
            Lowest {wishlistMoney(item.lowestMinor, item.identity.currency)} ·
            Highest {wishlistMoney(item.highestMinor, item.identity.currency)}
          </Text>
        ) : null}
        {item.latest?.priceMinor != null && item.priceAtSaveMinor != null ? (
          <Text style={text}>
            Change since saving:{" "}
            {wishlistMoney(
              item.latest.priceMinor - item.priceAtSaveMinor,
              item.identity.currency,
            )}
            {item.priceAtSaveMinor > 0
              ? ` (${(((item.latest.priceMinor - item.priceAtSaveMinor) * 100) / item.priceAtSaveMinor).toFixed(1)}%)`
              : ""}
            {item.targetMinor !== null
              ? item.latest.priceMinor === item.targetMinor
                ? " · At your target price"
                : ` · ${wishlistMoney(Math.abs(item.latest.priceMinor - item.targetMinor), item.identity.currency)} ${item.latest.priceMinor < item.targetMinor ? "below" : "above"} target`
              : ""}
          </Text>
        ) : null}
        {priceHistory.length >= 2
          ? priceHistory
              .slice(-12)
              .reverse()
              .map((o) => (
                <View key={o.id} style={styles.row}>
                  <Text style={text}>
                    {new Date(o.at).toLocaleDateString()}
                  </Text>
                  <Text style={text}>
                    {wishlistMoney(o.priceMinor, o.currency)}
                  </Text>
                </View>
              ))
          : null}
      </AuraCard>
      <AuraCard style={styles.card}>
        <AuraText variant="section">Does it work with your wardrobe?</AuraText>
        <AuraButton
          label="Evaluate wardrobe compatibility"
          variant="secondary"
          onPress={() => setAdvising(true)}
        />
        {advising && !product ? (
          <Text style={text}>
            Refresh the product details first so the comparison uses its actual
            attributes.
          </Text>
        ) : advising && !wardrobe.loaded ? (
          <ActivityIndicator />
        ) : null}
        {advice ? (
          <>
            <Text style={text}>{advice.reason}</Text>
            <Text style={text}>
              Pairs with {advice.supportingItemIds.length} recorded owned
              pieces. Budget: {advice.budgetStatus}. Fit:{" "}
              {advice.fitMatches === null
                ? "unknown"
                : advice.fitMatches
                  ? "matches preference"
                  : "different from preference"}
              .
            </Text>
            {[
              ...new Set([
                ...advice.equivalentOwnedItemIds,
                ...advice.supportingItemIds,
              ]),
            ]
              .slice(0, 8)
              .map((id) => (
                <AuraButton
                  key={id}
                  label={
                    wardrobe.items.find((i) => i.id === id)?.name ||
                    "View owned garment"
                  }
                  variant="tertiary"
                  size="compact"
                  onPress={() =>
                    router.push({
                      pathname: "/(tabs)/item/[id]",
                      params: { id },
                    })
                  }
                />
              ))}
          </>
        ) : null}
        <AuraButton
          label="Style this saved product"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: "/(tabs)/ai",
              params: {
                prompt: `Style my saved wishlist product ${item.id}`,
                promptKey: String(Date.now()),
              },
            })
          }
        />
        <View style={styles.row}>
          <AuraButton
            label="Find Similar"
            variant="tertiary"
            size="compact"
            onPress={() => similar()}
          />
          <AuraButton
            label="Find cheaper"
            variant="tertiary"
            size="compact"
            onPress={() => similar(true)}
          />
        </View>
      </AuraCard>
      {item.status === "saved" ? (
        <AuraButton
          label="Mark as purchased"
          disabled={busy}
          onPress={() => setPurchase(true)}
        />
      ) : (
        <AuraCard style={styles.card}>
          <Text style={text}>
            Actual amount paid:{" "}
            {wishlistMoney(
              item.purchase?.amountMinor,
              item.purchase?.currency || item.identity.currency,
            )}
            {item.purchase ? ` · ${item.purchase.date}` : ""}
          </Text>
          <Text style={text}>
            Use your own authorized photograph. Review all garment details
            before saving.
          </Text>
          <AuraButton
            label={
              item.status === "imported"
                ? "Open owned garment"
                : "Review garment and add photo"
            }
            disabled={busy}
            onPress={() => void act(reviewGarment)}
          />
        </AuraCard>
      )}
      {purchase ? (
        <AuraCard style={styles.card}>
          <AuraText variant="section">Confirm your purchase</AuraText>
          <Text style={text}>
            Enter what you actually paid. Leave the amount blank if unknown.
          </Text>
          <Text style={text}>Actual amount paid</Text>
          <TextInput
            accessibilityLabel="Actual amount paid"
            style={input}
            value={paid}
            onChangeText={setPaid}
            keyboardType="decimal-pad"
            placeholder="Actual amount paid"
            placeholderTextColor={colors.textMuted}
          />
          <Text style={text}>Purchase currency</Text>
          <TextInput
            accessibilityLabel="Purchase currency"
            style={input}
            value={currency}
            onChangeText={setCurrency}
            maxLength={3}
            autoCapitalize="characters"
          />
          <Text style={text}>Purchase date</Text>
          <TextInput
            accessibilityLabel="Purchase date"
            style={input}
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
          />
          <Text style={text}>Purchase retailer</Text>
          <TextInput
            accessibilityLabel="Purchase retailer"
            style={input}
            value={retailer}
            onChangeText={setRetailer}
          />
          <Text style={text}>Purchased variant</Text>
          <TextInput
            accessibilityLabel="Purchased variant"
            style={input}
            value={variant}
            onChangeText={setVariant}
          />
          <Text style={text}>Purchased size</Text>
          <TextInput
            accessibilityLabel="Purchased size"
            style={input}
            value={size}
            onChangeText={setSize}
          />
          <AuraButton
            label="Confirm purchase information"
            disabled={
              busy || currencyDigits(currency.toUpperCase()) === undefined
            }
            onPress={() => void act(confirmPurchase)}
          />
          <AuraButton
            label="Cancel purchase confirmation"
            variant="tertiary"
            onPress={() => setPurchase(false)}
          />
        </AuraCard>
      ) : null}
      <AuraButton
        label="Remove from wishlist"
        variant="tertiary"
        disabled={busy}
        onPress={() =>
          Alert.alert(
            "Remove saved product?",
            "Its alerts will stop. Your owned garment, if any, stays in your closet.",
            [
              { text: "Keep", style: "cancel" },
              {
                text: "Remove",
                style: "destructive",
                onPress: () =>
                  void act(async () => {
                    await wishlistAction({ op: "remove", id: item.id });
                    onSelect(null);
                  }),
              },
            ],
          )
        }
      />
    </>
  );
}

export default function WishlistScreen() {
  const { colors } = useAppTheme();
  const wishlist = useWishlist();
  const params = useLocalSearchParams<{ id?: string }>();
  const [selected, setSelected] = useState<string | null>(
    typeof params.id === "string" ? params.id : null,
  );
  const [sort, setSort] = useState<WishlistSort>("recent");
  const [showEvents, setShowEvents] = useState(false);
  useEffect(() => {
    setSelected(typeof params.id === "string" ? params.id : null);
    setShowEvents(false);
  }, [params.id, wishlist.uid]);
  const item = wishlist.items.find((i) => i.id === selected);
  const items = useMemo(
    () => sortWishlist(wishlist.items, sort),
    [wishlist.items, sort],
  );
  return (
    <SafeScreen includeBottomInset={false}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <AuraBackButton
          accessibilityLabel={selected ? "Back to wishlist" : "Close wishlist"}
          onPress={() =>
            selected
              ? setSelected(null)
              : router.canGoBack()
                ? router.back()
                : router.replace("/(tabs)")
          }
        />
        <AuraText variant="heading" style={{ fontSize: 23 }}>
          Wishlist
        </AuraText>
      </View>
      <ScrollView
        key={selected || "list"}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
      >
        {!wishlist.uid ? (
          <AuraCard>
            <Text style={{ color: colors.text }}>
              Sign in to see your saved products.
            </Text>
          </AuraCard>
        ) : wishlist.loading ? (
          <ActivityIndicator accessibilityLabel="Loading wishlist" />
        ) : wishlist.error ? (
          <AuraCard>
            <Text accessibilityRole="alert" style={{ color: colors.text }}>
              {wishlist.error}
            </Text>
            <AuraButton label="Retry wishlist" onPress={retryWishlist} />
          </AuraCard>
        ) : null}
        {selected ? (
          item ? (
            <WishlistDetail key={item.id} item={item} onSelect={setSelected} />
          ) : !wishlist.loading ? (
            <AuraCard style={styles.card}>
              <AuraText variant="section">
                This saved product is no longer available
              </AuraText>
              <Text style={{ color: colors.textSecondary }}>
                It may have been removed, or belong to another account.
              </Text>
              <AuraButton
                label="Back to wishlist"
                onPress={() => setSelected(null)}
              />
            </AuraCard>
          ) : null
        ) : (
          <>
            <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
              Keep ideas here while you decide. Saving a product does not add it
              to your closet.
            </Text>
            <View style={styles.row}>
              <AuraButton
                label={`Shopping updates${wishlist.events.filter((e) => !e.read).length ? ` (${wishlist.events.filter((e) => !e.read).length})` : ""}`}
                variant="secondary"
                size="compact"
                onPress={() => setShowEvents((v) => !v)}
              />
              <AuraButton
                label="Alert settings"
                variant="tertiary"
                size="compact"
                onPress={() => router.push("/profile/notifications")}
              />
            </View>
            {showEvents ? (
              <AuraCard style={styles.card}>
                <AuraText variant="section">Shopping updates</AuraText>
                {!wishlist.events.length ? (
                  <Text style={{ color: colors.textSecondary }}>
                    No verified shopping updates yet.
                  </Text>
                ) : (
                  wishlist.events.map((event) => (
                    <View key={event.id} style={{ gap: 6 }}>
                      <Text style={{ color: colors.text }}>
                        {wishlistEventMessage(event)}
                      </Text>
                      <Text style={{ color: colors.textMuted }}>
                        {new Date(event.at).toLocaleString()}
                      </Text>
                      <AuraButton
                        label="View saved product"
                        size="compact"
                        variant="tertiary"
                        onPress={() => {
                          setSelected(event.itemId);
                          void wishlistAction({
                            op: "readEvent",
                            id: event.id,
                          }).catch(() => undefined);
                        }}
                      />
                    </View>
                  ))
                )}
              </AuraCard>
            ) : null}
            {wishlist.items.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {sorts.map(([key, label]) => (
                  <AuraButton
                    key={key}
                    label={label}
                    size="compact"
                    variant={sort === key ? "secondary" : "tertiary"}
                    onPress={() => setSort(key)}
                  />
                ))}
              </ScrollView>
            ) : null}
            {!wishlist.loading && !wishlist.error && !wishlist.items.length ? (
              <AuraCard style={[styles.card, { paddingVertical: 36 }]}>
                <AuraText variant="section">
                  Room for something worth waiting for
                </AuraText>
                <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>
                  Save a product from Shopping, Find Similar or your stylist.
                  Your wishlist will be here when you want to compare it with
                  what you own.
                </Text>
                <AuraButton
                  label="Explore shopping"
                  variant="secondary"
                  onPress={returnToShopping}
                />
              </AuraCard>
            ) : null}
            {wishlist.items.length && !items.length ? (
              <Text style={{ color: colors.textSecondary }}>
                No saved products match this filter.
              </Text>
            ) : null}
            {wishlist.hasMore ? (
              <AuraButton
                label="Load more saved products"
                variant="secondary"
                onPress={loadMoreWishlist}
              />
            ) : null}
            {items.map((i) => (
              <AuraCard key={i.id} style={styles.card}>
                <View style={styles.row}>
                  {i.metadata?.imageUrl ? (
                    <Image
                      source={{ uri: i.metadata.imageUrl }}
                      cachePolicy="memory"
                      contentFit="contain"
                      style={{ width: 70, height: 86 }}
                    />
                  ) : null}
                  <View style={{ flex: 1, gap: 5 }}>
                    <AuraText variant="section">{wishlistTitle(i)}</AuraText>
                    <Text style={{ color: colors.textSecondary }}>
                      {i.metadata?.brand || i.identity.merchant} ·{" "}
                      {i.identity.selection.map((s) => s.label).join(" / ")}
                    </Text>
                    <Text style={{ color: colors.textSecondary }}>
                      {wishlistMoney(i.latest?.priceMinor, i.identity.currency)}{" "}
                      ·{" "}
                      {wishlistPriceStatus(i) === "verified"
                        ? "Verified observation"
                        : wishlistPriceStatus(i) === "stale"
                          ? "Stale"
                          : "Unverified"}
                    </Text>
                    <Text style={{ color: colors.textMuted }}>
                      {i.status === "saved"
                        ? "Saved · not owned"
                        : i.status === "purchased"
                          ? "Purchased · not in closet"
                          : "Added to closet"}
                    </Text>
                  </View>
                </View>
                <AuraButton
                  label={`View ${wishlistTitle(i)}`}
                  variant="secondary"
                  onPress={() => setSelected(i.id)}
                />
              </AuraCard>
            ))}
          </>
        )}
      </ScrollView>
    </SafeScreen>
  );
}
const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  content: { padding: 20, paddingBottom: 60, gap: 16 },
  card: { gap: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  photo: { height: 260, width: "100%" },
  placeholder: {
    height: 130,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
});
