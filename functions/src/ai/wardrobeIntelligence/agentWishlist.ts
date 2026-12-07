import { getChannel3ShoppingProduct } from "../../products/channel3Provider";
import { getFirestore } from "firebase-admin/firestore";
import { assertAiConsent } from "../../shared/aiConsent";
import { wishlistIntent } from "../../../../shared/wishlistIntent";
import {
  wishlistMoney,
  wishlistPriceStatus,
  wishlistMinor,
  type WishlistItem,
} from "../../../../shared/wishlist";
import {
  analyzeWardrobe,
  evaluateWardrobePurchase,
} from "../../../../shared/wardrobeAnalysis";
import { analyzeCombinations } from "../../../../shared/wardrobeCombinations";
import {
  normalizeWardrobeItem,
  record,
  evidenceHash,
} from "../../../../shared/wardrobeEvidence";
import {
  additionalOutfitCost,
  minorToMoney,
  catalogDirective, parseStylistShoppingIntent,
  type ShoppingProductReference,
} from "../../../../shared/stylistShopping";
import type { ProductOption } from "../../../../shared/shoppingProducts";
import { loadWardrobeForRetrieval } from "./hybridRetrieval";
import { classifyAuraStylingAgentIntent } from "./agentIntent";
import { sanitizeAgentResponse } from "./agentResponse";
import type { AuraAgentDeps } from "./agentNodes";
import type {
  AuraStylingAgentRequest,
  AuraStylingAgentResponse,
} from "./agentTypes";
import type {
  OutfitRole,
  ValidatedOutfit,
  ValidatedOutfitItem,
} from "./outfitTypes";

export type WishlistAgentDeps = {
  refresh?: (item: WishlistItem) => Promise<ProductOption | null>;
  load?: (uid: string) => Promise<WishlistItem[]>;
  profile?: (uid: string) => Promise<unknown>;
  now?: () => number;
};
const title = (i: WishlistItem) =>
  i.bookmark.name || i.metadata?.name || "Saved product";
export function wishlistProduct(
  i: WishlistItem,
  now: number,
): ProductOption | null {
  if (!i.metadata || i.retention !== "permitted") return null;
  const price =
    i.latest?.priceMinor != null && wishlistPriceStatus(i, now) === "verified"
      ? minorToMoney(i.latest.priceMinor, i.identity.currency)
      : undefined;
  return {
    id: i.surfaceProductId,
    title: title(i),
    brand: i.metadata.brand,
    merchant: i.identity.merchant,
    productUrl: i.bookmark.originalMerchantUrl || "",
    imageUrl: i.metadata.imageUrl || "",
    source: "live",
    sourceProvider:
      i.identity.provider === "bookmark" ? undefined : i.identity.provider,
    providerProductId: i.identity.productId,
    country: i.identity.country,
    currency: i.identity.currency,
    price,
    category: i.metadata.category,
    colours: i.metadata.colors,
    selectedOptions: i.identity.selection,
    tier: "mid",
    affiliateEligible: false,
    imageRetentionAllowed: false,
    offerEvidence: {
      price: "unknown",
      availability: "unknown",
      source: "provider",
    },
  };
}
const reference = (i: WishlistItem): ShoppingProductReference | null =>
  i.identity.provider === "bookmark"
    ? null
    : {
        provider: i.identity.provider,
        productId: i.identity.productId,
        merchant: i.identity.merchant,
        country: i.identity.country,
        currency: i.identity.currency,
        selectedOptions: i.identity.selection,
        ...(i.identity.provider === "serpapi" && i.bookmark.originalMerchantUrl
          ? { productUrl: i.bookmark.originalMerchantUrl }
          : {}),
      };
export async function runWishlistAgent(
  uid: string,
  request: AuraStylingAgentRequest,
  deps: AuraAgentDeps,
): Promise<AuraStylingAgentResponse | null> {
  const query = request.query || "",
    intent = wishlistIntent(query);
  if (!intent || request.mode === "feedback") return null;
  await assertAiConsent(uid);
  const hooks = deps.wishlist || {},
    now = hooks.now?.() || Date.now();
  const records = hooks.load
    ? await hooks.load(uid)
    : await getFirestore()
        .collection(`users/${uid}/wishlist`)
        .where("status", "in", ["saved", "purchased", "imported"])
        .orderBy("savedAt", "desc")
        .limit(501)
        .get()
        .then((s) =>
          s.docs.map((d) => ({ ...d.data(), id: d.id }) as WishlistItem),
        );
  const saved = records
    .filter((i) => i.ownerId === uid && i.status !== "removed")
    .sort((a, b) => b.savedAt - a.savedAt);
  const ids: string[] = query.match(/[a-f0-9]{40}/g) || [];
  const searchable = query.toLowerCase();
  const scoped = ids.length ? saved.filter((i) => ids.includes(i.id)) : saved;
  const matchWords =
    searchable.match(
      /\b(?:brown|chocolate|black|white|blue|jacket|coat|overshirt|shoe|shoes|sneakers|trousers|pants|boots)\b/g,
    ) || [];
  const named = matchWords.length
    ? scoped.filter((i) =>
        matchWords.every((w) =>
          `${title(i)} ${i.metadata?.category || ""} ${i.metadata?.colors.join(" ") || ""}`
            .toLowerCase()
            .includes(w),
        ),
      )
    : scoped;
  let choices =
    intent === "match"
      ? scoped
      : named.length
        ? named
        : ids.length
          ? scoped
          : [];
  if (!matchWords.length) choices = scoped;
  let message = "",
    outfits: ValidatedOutfit[] = [];
  let providerRequests = 0;
  const products: ProductOption[] = [];
  const result = () =>
    sanitizeAgentResponse({
      mode: intent === "style" ? "generate_outfit" : "unknown",
      intent: classifyAuraStylingAgentIntent({
        ...request,
        mode: intent === "style" ? "generate_outfit" : "unknown",
      }),
      message,
      messageSource: "template",
      suggestedActions: [],
      ...(intent === "style" ? { outfits } : {}),
      ...(products.length ? { shoppingProducts: products } : {}),
      shoppingRefs: choices.slice(0, 6).flatMap((i) => reference(i) || []),
      wishlistEvidence: {
        itemIds: choices.map((i) => i.id),
        providerRequests,
        modelRequests: 0,
      },
    } as AuraStylingAgentResponse);
  if (!saved.length) {
    message =
      "Your wishlist is empty. Save a product from Shopping or Find Similar when something is worth considering. Saving it will not make it an owned garment.";
    return result();
  }
  if (intent === "list") {
    choices = saved;
    message = `You have ${saved.length >= 501 ? "at least 501" : saved.length} saved product${saved.length === 1 ? "" : "s"}:\n${saved
      .slice(0, 12)
      .map(
        (i) =>
          `${title(i)} — ${i.status === "saved" ? "saved, not owned" : i.status === "purchased" ? "purchased, not yet imported" : "added to your closet"}; ${wishlistPriceStatus(i, now) === "verified" ? `verified observation ${wishlistMoney(i.latest?.priceMinor, i.identity.currency)}` : "current price unverified"}`,
      )
      .join("\n")}`;
    return result();
  }
  if (intent === "dropped" || intent === "target" || intent === "under") {
    const amount = /under\s*(?:\$|USD|EUR|GBP)?\s*(\d+(?:\.\d{1,2})?)/i.exec(
      query,
    );
    const explicitCurrency = /\b(USD|EUR|GBP|CAD|AUD|JPY)\b/i
      .exec(query)?.[1]
      ?.toUpperCase();
    const currency =
      explicitCurrency ||
      (/\$/.test(query) ? "USD" : saved[0]?.identity.currency || "USD");
    const max = amount ? wishlistMinor(Number(amount[1]), currency) : null;
    choices = saved.filter(
      (i) =>
        wishlistPriceStatus(i, now) === "verified" &&
        i.latest?.priceMinor != null &&
        (intent === "dropped"
          ? i.priceAtSaveMinor !== null &&
            i.latest.priceMinor < i.priceAtSaveMinor
          : intent === "target"
            ? i.targetMinor !== null && i.latest.priceMinor <= i.targetMinor
            : max !== null &&
              i.identity.currency === currency &&
              i.latest.priceMinor < max),
    );
    message = choices.length
      ? choices
          .map(
            (i) =>
              `${title(i)}: ${wishlistMoney(i.latest!.priceMinor, i.identity.currency)}${intent === "dropped" ? `, down from your saved observation of ${wishlistMoney(i.priceAtSaveMinor, i.identity.currency)}` : intent === "target" ? `, at or below your ${wishlistMoney(i.targetMinor, i.identity.currency)} target` : ""}. Verified ${new Date(i.latest!.at).toISOString()}.`,
          )
          .join("\n")
      : "No saved products have a fresh verified observation meeting that condition. Unknown or stale prices are not counted.";
    return result();
  }
  if (intent === "cheaper") {
    const selected = choices[0];
    const price = selected?.latest?.priceMinor;
    const alternatives =
      selected &&
      price != null &&
      wishlistPriceStatus(selected, now) === "verified"
        ? saved.filter(
            (i) =>
              i.id !== selected.id &&
              i.metadata?.category === selected.metadata?.category &&
              i.identity.currency === selected.identity.currency &&
              wishlistPriceStatus(i, now) === "verified" &&
              i.latest!.priceMinor! < price,
          )
        : [];
    choices = alternatives;
    products.push(
      ...alternatives.flatMap((i) => wishlistProduct(i, now) || []),
    );
    message = alternatives.length
      ? `These saved alternatives have lower verified observations: ${alternatives.map((i) => `${title(i)} (${wishlistMoney(i.latest!.priceMinor, i.identity.currency)})`).join(", ")}. Confirm their current price and fit before deciding.`
      : "I cannot verify a cheaper alternative from your saved information. Open the saved product and choose Find cheaper to review the image and search constraints. No new product search was made.";
    return result();
  }
  // A specific styling request can resolve one minimal bookmark transiently.
  // General wishlist questions never fetch catalog data or transmit the list.
  const resolved = new Map<string, ProductOption>();
  const chosen = choices.length === 1 ? choices[0] : null;
  if (
    intent === "style" && !catalogDirective(query).denied &&
    chosen &&
    !wishlistProduct(chosen, now) &&
    chosen.identity.provider === "channel3" &&
    chosen.identity.country !== "ZZ" &&
    chosen.identity.currency !== "XXX"
  ) {
    providerRequests++;
    try {
      const fresh = await (hooks.refresh
        ? hooks.refresh(chosen)
        : getChannel3ShoppingProduct(
            chosen.identity.productId,
            {
              itemType: "clothing",
              query: "",
              styleTags: [],
              preferredColors: [],
              priceTiers: ["budget", "mid", "premium"],
              genderPresentation: "unisex",
              maxResults: 1,
              country: chosen.identity.country,
              language: "en",
              currency: chosen.identity.currency,
              preferredBrands: [],
              condition: "either",
            },
            chosen.identity.merchant,
            chosen.identity.selection,
          ));
      if (
        fresh?.providerProductId === chosen.identity.productId &&
        fresh.merchant === chosen.identity.merchant &&
        fresh.currency === chosen.identity.currency &&
        fresh.country === chosen.identity.country &&
        chosen.identity.selection.every((s) =>
          fresh.selectedOptions?.some(
            (o) =>
              o.name.toLowerCase() === s.name &&
              o.label.toLowerCase() === s.label,
          ),
        )
      )
        resolved.set(chosen.id, { ...fresh, price: undefined });
    } catch {
      /* Keep the bookmark intact and explain that details are unavailable. */
    }
  }
  const [wardrobe, profile] = await Promise.all([
    (deps.loadWardrobe || loadWardrobeForRetrieval)(uid),
    hooks.profile
      ? hooks.profile(uid)
      : getFirestore()
          .doc(`users/${uid}`)
          .get()
          .then((d) => d.data()?.profilePreferences || {}),
  ]);
  const items = wardrobe.map((w) => ({ ...w.item, id: w.itemId }));
  const analysis = analyzeWardrobe({
    userId: uid,
    items,
    preferences: profile,
    now,
  });
  const evaluated = choices.flatMap((i) => {
    const p = wishlistProduct(i, now) || resolved.get(i.id);
    return p
      ? [
          {
            item: i,
            product: p,
            advice: evaluateWardrobePurchase(
              { userId: uid, items, preferences: profile, now },
              p,
              analysis,
            ),
          },
        ]
      : [];
  });
  if (!evaluated.length) {
    message =
      "The product details needed for this comparison are unavailable. Your bookmark is still saved; a bookmark alone does not establish its color, fit, price or outfit benefit.";
    return result();
  }
  if (intent === "style") {
    if (evaluated.length !== 1) {
      message =
        "Choose the saved product you want to style from your wishlist. I will keep it separate from the pieces you own.";
      return result();
    }
    const chosen = evaluated[0],
      ref = reference(chosen.item);
    if (!ref) {
      message = "Refresh this product's details before styling it.";
      return result();
    }
    const hypothetical = normalizeWardrobeItem({
      ...chosen.product,
      id: "__wishlist__",
      name: chosen.product.title,
      colors: chosen.product.colours,
    });
    const ready = analysis.items.filter((i) => !i.laundry);
    const context = { occasion: request.occasion || "everyday" };
    const combinations = analyzeCombinations(
      [...ready, hypothetical],
      profile,
      context,
      hypothetical.id,
      512,
      true,
    );
    const shoppingContext = parseStylistShoppingIntent(
      "Build an outfit using a saved product",
    );
    shoppingContext.permitted = true;
    outfits = combinations.combinations
      .slice(0, 2)
      .flatMap((combo, n): ValidatedOutfit[] => {
        if (!combo.scoreBreakdown) return [];
        const lookItems = combo.itemIds.flatMap((id): ValidatedOutfitItem[] => {
          if (id === hypothetical.id)
            return [
              {
                itemId: "",
                sourceType: "shopping",
                productRef: ref,
                product: chosen.product,
                role: hypothetical.role as OutfitRole,
                category: hypothetical.role as OutfitRole,
                name: chosen.product.title,
                colors: chosen.product.colours || [],
                imageUrl: chosen.product.imageUrl || null,
                aiMetadata: {},
                reason: "Saved product — not an owned garment.",
              },
            ];
          const i = ready.find((i) => i.id === id);
          if (!i) return [];
          const raw = record(items.find((i) => i.id === id)),
            photos = record(raw.photos);
          const image =
            raw.cleanedImageUrl || raw.photoUrl || photos.primaryUrl;
          return [
            {
              itemId: id,
              sourceType: "owned",
              role: i.role as OutfitRole,
              category: i.role as OutfitRole,
              name: i.name,
              colors: i.colors,
              imageUrl: typeof image === "string" ? image : null,
              aiMetadata: {},
              reason: "Verified owned garment.",
            },
          ];
        });
        return [
          {
            outfitId: `wishlist-${evidenceHash(combo.itemIds)}-${n}`,
            title: "Your saved product · outfit idea",
            vibe: "Your wardrobe",
            occasion: context.occasion,
            formality: "casual",
            items: lookItems,
            explanation:
              "A checked combination with your owned pieces and one saved external product.",
            stylingTips: [
              "Use owned alternatives first if they serve the same purpose.",
            ],
            missingItems: [],
            confidence: combo.score,
            scoreBreakdown: combo.scoreBreakdown,
            shoppingContext,
            additionalCost: additionalOutfitCost(
              lookItems,
              shoppingContext.budget,
              now,
            ),
          },
        ];
      });
    message = outfits.length
      ? "Here are checked outfit ideas with your saved product. It remains unowned; your closet has not changed."
      : "No complete compatible outfit was verified from the available metadata. Review categories and laundry status before deciding to buy.";
    return result();
  }
  let ranked = evaluated;
  if (intent === "match") {
    const owned = analysis.items.filter(
      (i) =>
        /black/.test(i.colors.join(" ")) &&
        /trouser|pant/.test(`${i.name} ${i.subcategory}`.toLowerCase()),
    );
    ranked = owned.length
      ? evaluated.filter((e) =>
          e.advice.supportingItemIds.some((id) =>
            owned.some((i) => i.id === id),
          ),
        )
      : [];
    if (!owned.length) {
      message =
        "I could not identify recorded black trousers in your owned wardrobe. Select the garment you mean so the comparison uses the right piece.";
      return result();
    }
  }
  ranked.sort(
    (a, b) => b.advice.additionalCombinations - a.advice.additionalCombinations,
  );
  message = ranked.length
    ? ranked
        .slice(0, 4)
        .map(
          ({ item, advice }) =>
            `${title(item)}: ${advice.reason} Budget ${advice.budgetStatus}; fit ${advice.fitMatches === null ? "unknown" : advice.fitMatches ? "matches preference" : "differs from preference"}. ${advice.supportingItemIds.length} recorded owned pieces support the checked combinations.`,
        )
        .join("\n\n")
    : "No compatible combination with that owned piece was verified. This does not establish a need to buy anything.";
  choices = ranked.map((e) => e.item);
  return result();
}
