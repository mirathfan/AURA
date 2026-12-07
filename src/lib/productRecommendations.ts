import { analyzeWardrobe } from "../../shared/wardrobeAnalysis";
import { collection, getDocs, limit as firestoreLimit, query } from "firebase/firestore";
import { loadUserProfilePreferences } from "./userProfile";
import { buildShoppingSearchInput, discoverShoppingProducts } from "./shoppingDiscovery";
import { getFunctions, httpsCallable } from "firebase/functions";
import { Alert } from "react-native";

import { getFriendlyErrorMessage } from "@/src/lib/errors";
import { app, auth, db } from "@/src/lib/firebase";
import {
  getShoppingRecommendationFeedback,
  getShoppingRecommendationFeedbackProductState,
  type ShoppingRecommendationFeedbackProductState,
} from "@/src/lib/shoppingRecommendationFeedback";
import { generateShoppingRecommendations } from "@/src/lib/shoppingRecommendationScoring";
import {
  detectShoppingWardrobeGaps,
  type ShoppingWardrobeGapSignal,
} from "@/src/lib/shoppingWardrobeGaps";
import {
  type SuggestionSourceScreen,
} from "@/src/lib/suggestionAnalytics";
import type { WardrobeSuggestion } from "@/src/lib/wardrobeSuggestions";
import type { ClothingItem } from "@/src/types/ClothingItem";
import type { UserProfilePreferences } from "@/src/types/UserProfilePreferences";
import type {
  ShoppingFeedbackRecord,
  ShoppingProduct,
  ShoppingRecommendationCandidate,
  ShoppingRecommendationContext,
  WardrobeGap,
} from "@/src/types/shoppingRecommendations";

import type { ProductOption } from "../../shared/shoppingProducts";
export type { ProductOption } from "../../shared/shoppingProducts";

export type ProductRecommendationInput = Pick<
  WardrobeSuggestion,
  "itemType" | "category" | "styleTags" | "preferredColors" | "priceTiers"
>;

type CuratedProductOption = Omit<ProductOption, "source" | "affiliateEligible"> & {
  category: WardrobeSuggestion["category"];
  keywords: string[];
  colors?: string[];
  styleTags?: string[];
};

type AffiliateLinksResponse = {
  ok: boolean;
  links: {
    productUrl: string;
    affiliateUrl: string;
  }[];
};

type ProductRecommendationOptions = {
  userId?: string | null;
  sourceScreen: SuggestionSourceScreen;
  maxResults?: number;
  timeoutMs?: number;
  refresh?: boolean;
  pageToken?: string;
  signal?: AbortSignal;
};

export type ProductOptionToShoppingProductOptions = {
  category?: string | null;
  subcategory?: string | null;
  colours?: string[] | null;
  sizesAvailable?: string[] | null;
  styleTags?: string[] | null;
  seasonTags?: string[] | null;
  occasionTags?: string[] | null;
  source?: string | null;
};

export type BuildPersonalizedShoppingRecommendationsInput = {
  inventoryComplete?: boolean;
  wardrobeItems?: Partial<ClothingItem>[] | null;
  profilePreferences?: Partial<UserProfilePreferences> | null;
  context?: ShoppingRecommendationContext | null;
  limit?: number;
  recentOutfits?: ShoppingWardrobeGapSignal[] | null;
  savedLooks?: ShoppingWardrobeGapSignal[] | null;
  productOptions?: ProductOption[] | null;
  shoppingProducts?: ShoppingProduct[] | null;
  feedback?: ShoppingFeedbackRecord[] | null;
  wardrobeGaps?: WardrobeGap[] | null;
  includeDebug?: boolean;
};

export type GetPersonalizedShoppingRecommendationsInput = Omit<
  BuildPersonalizedShoppingRecommendationsInput,
  "feedback"
> & {
  feedbackLimit?: number;
  discoveryMode?: "cache" | "search";
  refresh?: boolean;
  signal?: AbortSignal;
  suggestion?: WardrobeSuggestion | null;
  pageToken?: string;
};

export type PersonalizedShoppingRecommendationsResult =
  ShoppingRecommendationFeedbackProductState & {
    recommendations: ShoppingRecommendationCandidate[];
    feedback: ShoppingFeedbackRecord[];
    nextPageToken?: string;
    status?: "ready" | "empty" | "unavailable";
  };

const TIER_ORDER: ProductOption["tier"][] = ["budget", "mid", "premium"];

function envFlagEnabled(value: unknown) {
  return ["1", "true", "yes"].includes(String(value ?? "").trim().toLowerCase());
}

function frontendAffiliateShoppingEnabled() {
  return envFlagEnabled(process.env.EXPO_PUBLIC_AFFILIATE_SHOPPING_ENABLED);
}

function frontendLiveSearchEnabled() {
  return envFlagEnabled(process.env.EXPO_PUBLIC_LIVE_PRODUCT_SEARCH_ENABLED);
}

const CURATED_PRODUCTS: CuratedProductOption[] = [
  {
    id: "budget-white-sneakers-hm",
    title: "White sneaker options",
    brand: "H&M",
    merchant: "H&M",
    productUrl: "https://www2.hm.com/en_us/search-results.html?q=white%20sneakers",
    tier: "budget",
    category: "footwear",
    keywords: ["white sneakers", "sneakers", "clean everyday sneakers"],
    colors: ["white", "cream"],
    styleTags: ["everyday", "casual", "minimal"],
  },
  {
    id: "mid-white-sneakers-adidas",
    title: "Clean white sneaker edit",
    brand: "Adidas",
    merchant: "Adidas",
    productUrl: "https://www.adidas.com/us/search?q=white%20sneakers",
    tier: "mid",
    category: "footwear",
    keywords: ["white sneakers", "sneakers", "clean everyday sneakers"],
    colors: ["white"],
    styleTags: ["everyday", "sport", "streetwear"],
  },
  {
    id: "premium-white-sneakers-nordstrom",
    title: "Premium white sneaker edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=white%20sneakers",
    tier: "premium",
    category: "footwear",
    keywords: ["white sneakers", "sneakers", "minimal sneakers"],
    colors: ["white"],
    styleTags: ["premium", "minimal", "smart casual"],
  },
  {
    id: "budget-black-loafers-zara",
    title: "Black loafer options",
    brand: "Zara",
    merchant: "Zara",
    productUrl: "https://www.zara.com/us/en/search?searchTerm=black%20loafers",
    tier: "budget",
    category: "footwear",
    keywords: ["black loafers", "loafers", "dress shoes"],
    colors: ["black"],
    styleTags: ["smart casual", "office", "tailored"],
  },
  {
    id: "mid-black-loafers-nordstrom",
    title: "Smart black loafers",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=black%20loafers",
    tier: "mid",
    category: "footwear",
    keywords: ["black loafers", "loafers", "dress shoes"],
    colors: ["black"],
    styleTags: ["smart casual", "office", "classic"],
  },
  {
    id: "premium-black-loafers-mrporter",
    title: "Premium loafer edit",
    brand: "MR PORTER",
    merchant: "MR PORTER",
    productUrl: "https://www.mrporter.com/en-us/mens/search/black%20loafers",
    tier: "premium",
    category: "footwear",
    keywords: ["black loafers", "loafers", "dress shoes"],
    colors: ["black"],
    styleTags: ["premium", "tailored", "classic"],
  },
  {
    id: "budget-oxford-gap",
    title: "Oxford shirt options",
    brand: "Gap",
    merchant: "Gap",
    productUrl: "https://www.gap.com/browse/search.do?searchText=oxford%20shirt",
    tier: "budget",
    category: "tops",
    keywords: ["oxford shirt", "button down", "shirt"],
    colors: ["white", "blue", "light blue"],
    styleTags: ["smart casual", "classic", "office"],
  },
  {
    id: "mid-oxford-jcrew",
    title: "Classic oxford shirts",
    brand: "J.Crew",
    merchant: "J.Crew",
    productUrl: "https://www.jcrew.com/search?Ntrm=oxford%20shirt",
    tier: "mid",
    category: "tops",
    keywords: ["oxford shirt", "button down", "shirt"],
    colors: ["white", "blue"],
    styleTags: ["smart casual", "classic", "preppy"],
  },
  {
    id: "premium-oxford-nordstrom",
    title: "Premium oxford shirt edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=oxford%20shirt",
    tier: "premium",
    category: "tops",
    keywords: ["oxford shirt", "button down", "shirt"],
    colors: ["white", "blue"],
    styleTags: ["premium", "classic", "office"],
  },
  {
    id: "budget-heavyweight-tee-uniqlo",
    title: "Clean heavyweight tees",
    brand: "UNIQLO",
    merchant: "UNIQLO",
    productUrl: "https://www.uniqlo.com/us/en/search?q=heavyweight%20t-shirt",
    tier: "budget",
    category: "tops",
    keywords: ["clean heavyweight tee", "tee", "t shirt", "t-shirt"],
    colors: ["white", "black", "cream"],
    styleTags: ["everyday", "minimal", "streetwear"],
  },
  {
    id: "mid-heavyweight-tee-everlane",
    title: "Everyday tee edit",
    brand: "Everlane",
    merchant: "Everlane",
    productUrl: "https://www.everlane.com/search?q=tee",
    tier: "mid",
    category: "tops",
    keywords: ["clean heavyweight tee", "tee", "t shirt", "t-shirt"],
    colors: ["white", "black", "cream"],
    styleTags: ["everyday", "minimal"],
  },
  {
    id: "premium-heavyweight-tee-nordstrom",
    title: "Premium tee edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=heavyweight%20t-shirt",
    tier: "premium",
    category: "tops",
    keywords: ["clean heavyweight tee", "tee", "t shirt", "t-shirt"],
    colors: ["white", "black", "cream"],
    styleTags: ["premium", "everyday"],
  },
  {
    id: "budget-neutral-trousers-uniqlo",
    title: "Neutral trouser options",
    brand: "UNIQLO",
    merchant: "UNIQLO",
    productUrl: "https://www.uniqlo.com/us/en/search?q=trousers",
    tier: "budget",
    category: "bottoms",
    keywords: ["neutral trousers", "trousers", "pants", "chinos"],
    colors: ["black", "navy", "charcoal", "beige"],
    styleTags: ["smart casual", "office", "versatile"],
  },
  {
    id: "mid-neutral-trousers-everlane",
    title: "Everyday trouser edit",
    brand: "Everlane",
    merchant: "Everlane",
    productUrl: "https://www.everlane.com/search?q=trousers",
    tier: "mid",
    category: "bottoms",
    keywords: ["neutral trousers", "trousers", "pants"],
    colors: ["black", "navy", "khaki"],
    styleTags: ["minimal", "smart casual", "work"],
  },
  {
    id: "premium-neutral-trousers-nordstrom",
    title: "Premium trouser edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=neutral%20trousers",
    tier: "premium",
    category: "bottoms",
    keywords: ["neutral trousers", "trousers", "pants"],
    colors: ["black", "navy", "charcoal"],
    styleTags: ["premium", "tailored", "office"],
  },
  {
    id: "budget-dark-denim-gap",
    title: "Straight-leg dark denim",
    brand: "Gap",
    merchant: "Gap",
    productUrl: "https://www.gap.com/browse/search.do?searchText=straight%20dark%20jeans",
    tier: "budget",
    category: "bottoms",
    keywords: ["straight-leg dark denim", "dark denim", "jeans"],
    colors: ["dark blue", "black", "indigo"],
    styleTags: ["casual", "streetwear", "everyday"],
  },
  {
    id: "mid-dark-denim-levis",
    title: "Straight-leg jean edit",
    brand: "Levi's",
    merchant: "Levi's",
    productUrl: "https://www.levi.com/US/en_US/search/straight%20dark%20jeans",
    tier: "mid",
    category: "bottoms",
    keywords: ["straight-leg dark denim", "dark denim", "jeans"],
    colors: ["dark blue", "black", "indigo"],
    styleTags: ["classic", "casual", "streetwear"],
  },
  {
    id: "premium-dark-denim-nordstrom",
    title: "Premium dark denim edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=straight%20dark%20jeans",
    tier: "premium",
    category: "bottoms",
    keywords: ["straight-leg dark denim", "dark denim", "jeans"],
    colors: ["dark blue", "black"],
    styleTags: ["premium", "casual"],
  },
  {
    id: "budget-black-bomber-zara",
    title: "Black bomber jacket options",
    brand: "Zara",
    merchant: "Zara",
    productUrl: "https://www.zara.com/us/en/search?searchTerm=black%20bomber%20jacket",
    tier: "budget",
    category: "outerwear",
    keywords: ["black bomber jacket", "bomber", "jacket"],
    colors: ["black"],
    styleTags: ["streetwear", "casual", "layering"],
  },
  {
    id: "mid-black-bomber-nordstrom",
    title: "Black bomber edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=black%20bomber%20jacket",
    tier: "mid",
    category: "outerwear",
    keywords: ["black bomber jacket", "bomber", "jacket"],
    colors: ["black"],
    styleTags: ["streetwear", "casual", "layering"],
  },
  {
    id: "premium-black-bomber-mrporter",
    title: "Premium bomber edit",
    brand: "MR PORTER",
    merchant: "MR PORTER",
    productUrl: "https://www.mrporter.com/en-us/mens/search/black%20bomber%20jacket",
    tier: "premium",
    category: "outerwear",
    keywords: ["black bomber jacket", "bomber", "jacket"],
    colors: ["black"],
    styleTags: ["premium", "streetwear", "layering"],
  },
  {
    id: "budget-versatile-blazer-mango",
    title: "Versatile blazer options",
    brand: "Mango",
    merchant: "Mango",
    productUrl: "https://shop.mango.com/us/search?kw=blazer",
    tier: "budget",
    category: "outerwear",
    keywords: ["versatile blazer", "blazer", "jacket"],
    colors: ["black", "navy", "grey"],
    styleTags: ["tailored", "office", "smart casual"],
  },
  {
    id: "mid-versatile-blazer-jcrew",
    title: "Smart blazer edit",
    brand: "J.Crew",
    merchant: "J.Crew",
    productUrl: "https://www.jcrew.com/search?Ntrm=blazer",
    tier: "mid",
    category: "outerwear",
    keywords: ["versatile blazer", "blazer", "sport coat"],
    colors: ["black", "navy", "grey"],
    styleTags: ["tailored", "office", "classic"],
  },
  {
    id: "premium-versatile-blazer-nordstrom",
    title: "Premium blazer edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=versatile%20blazer",
    tier: "premium",
    category: "outerwear",
    keywords: ["versatile blazer", "blazer", "sport coat"],
    colors: ["black", "navy", "grey"],
    styleTags: ["premium", "tailored", "office"],
  },
  {
    id: "budget-belt-target",
    title: "Everyday belt options",
    brand: "Target",
    merchant: "Target",
    productUrl: "https://www.target.com/s?searchTerm=everyday%20belt",
    tier: "budget",
    category: "accessories",
    keywords: ["everyday belt", "belt", "minimal leather belt"],
    colors: ["black", "brown"],
    styleTags: ["everyday", "polished", "finishing piece"],
  },
  {
    id: "mid-belt-nordstrom",
    title: "Minimal leather belt edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=minimal%20leather%20belt",
    tier: "mid",
    category: "accessories",
    keywords: ["everyday belt", "belt", "minimal leather belt"],
    colors: ["black", "brown"],
    styleTags: ["smart casual", "polished", "classic"],
  },
  {
    id: "premium-belt-mrporter",
    title: "Premium belt edit",
    brand: "MR PORTER",
    merchant: "MR PORTER",
    productUrl: "https://www.mrporter.com/en-us/mens/search/leather%20belt",
    tier: "premium",
    category: "accessories",
    keywords: ["everyday belt", "belt", "minimal leather belt"],
    colors: ["black", "brown"],
    styleTags: ["premium", "polished", "classic"],
  },
  {
    id: "budget-structured-bag-zara",
    title: "Structured everyday bag",
    brand: "Zara",
    merchant: "Zara",
    productUrl: "https://www.zara.com/us/en/search?searchTerm=structured%20bag",
    tier: "budget",
    category: "accessories",
    keywords: ["structured everyday bag", "bag", "tote"],
    colors: ["black", "brown", "cream"],
    styleTags: ["polished", "everyday", "finishing piece"],
  },
  {
    id: "mid-structured-bag-nordstrom",
    title: "Structured bag edit",
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: "https://www.nordstrom.com/sr?origin=keywordsearch&keyword=structured%20bag",
    tier: "mid",
    category: "accessories",
    keywords: ["structured everyday bag", "bag", "tote"],
    colors: ["black", "brown", "cream"],
    styleTags: ["polished", "everyday"],
  },
  {
    id: "premium-structured-bag-netaporter",
    title: "Premium structured bag edit",
    brand: "NET-A-PORTER",
    merchant: "NET-A-PORTER",
    productUrl: "https://www.net-a-porter.com/en-us/shop/search/structured%20bag",
    tier: "premium",
    category: "accessories",
    keywords: ["structured everyday bag", "bag", "tote"],
    colors: ["black", "brown", "cream"],
    styleTags: ["premium", "polished"],
  },
];

function clean(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function uniqueCleanStrings(values: unknown[], max = 16) {
  const seen = new Set<string>();
  const out: string[] = [];
  values.flatMap((value) => (Array.isArray(value) ? value : [value])).forEach((value) => {
    const next = clean(value);
    if (!next || seen.has(next)) return;
    seen.add(next);
    out.push(next);
  });
  return out.slice(0, max);
}

function fallbackSourceForProductOption(product: ProductOption) {
  return product.source === "curated" ? "curated_fallback" : product.source;
}

export function productOptionToShoppingProduct(
  product: ProductOption,
  options?: ProductOptionToShoppingProductOptions,
): ShoppingProduct {
  return {
    id: product.id,
    providerProductId: product.providerProductId ?? (product.source === "live" ? product.id : undefined),
    sourceProvider: product.sourceProvider,
    affiliateUrl: product.affiliateUrl,
    merchantUrl: product.merchantUrl,
    fit: product.fit,
    condition: product.condition,
    material: product.material,
    inStock: product.inStock,
    sizeRegion: product.sizeRegion,
    imageQuality: product.imageQuality,
    lastUpdatedAt: product.lastUpdatedAt,
    offerEvidence: product.offerEvidence,
    imageRetentionAllowed: product.imageRetentionAllowed,
    selectedOptions: product.selectedOptions,
    retailer: product.merchant,
    title: product.title,
    url: product.productUrl,
    imageUrl: product.imageUrl,
    price: product.price,
    currency: product.currency,
    country: product.country,
    brand: product.brand,
    category: clean(product.category ?? options?.category) || "unknown",
    subcategory: options?.subcategory ? clean(options.subcategory) : undefined,
    colours: uniqueCleanStrings(product.colours ?? options?.colours ?? []),
    sizesAvailable: uniqueCleanStrings(product.sizesAvailable ?? options?.sizesAvailable ?? []),
    styleTags: uniqueCleanStrings(product.styleTags ?? options?.styleTags ?? []),
    seasonTags: uniqueCleanStrings(product.seasonTags ?? options?.seasonTags ?? []),
    occasionTags: uniqueCleanStrings(product.occasionTags ?? options?.occasionTags ?? []),
    source: options?.source ?? fallbackSourceForProductOption(product),
  };
}

function curatedProductToShoppingProduct(product: CuratedProductOption): ShoppingProduct {
  return productOptionToShoppingProduct(productPublicFields(product), {
    category: product.category,
    colours: product.colors ?? [],
    styleTags: uniqueCleanStrings([product.styleTags, product.keywords], 20),
    source: "curated_fallback",
  });
}

export function getCuratedFallbackShoppingProducts(): ShoppingProduct[] {
  return CURATED_PRODUCTS.map(curatedProductToShoppingProduct);
}

function normalizePersonalizedContext(
  context?: ShoppingRecommendationContext | null,
  limit?: number,
): ShoppingRecommendationContext {
  return {
    sourceSurface: context?.sourceSurface ?? "home",
    ...(context ?? {}),
    ...(typeof limit === "number" && Number.isFinite(limit)
      ? { limit: Math.max(1, Math.floor(limit)) }
      : {}),
  };
}

function localShoppingProductsForInput(input: BuildPersonalizedShoppingRecommendationsInput) {
  if (input.shoppingProducts != null) return input.shoppingProducts;
  if (input.productOptions != null) {
    return input.productOptions.map((product) => productOptionToShoppingProduct(product));
  }
  return getCuratedFallbackShoppingProducts();
}

function filterSuppressedPersonalizedRecommendations(
  recommendations: ShoppingRecommendationCandidate[],
  feedback?: ShoppingFeedbackRecord[] | null,
) {
  if (!feedback?.length) return recommendations;
  const state = getShoppingRecommendationFeedbackProductState(feedback);
  const hiddenProductIds = new Set([
    ...state.dismissedProductIds,
    ...state.purchasedProductIds,
  ]);
  if (!hiddenProductIds.size) return recommendations;
  return recommendations.filter((recommendation) => !hiddenProductIds.has(recommendation.product.id));
}

export function buildPersonalizedShoppingRecommendations(
  input: BuildPersonalizedShoppingRecommendationsInput,
): ShoppingRecommendationCandidate[] {
  const context = normalizePersonalizedContext(input.context, input.limit);
  const requestedLimit = context.limit;
  const scoringContext: ShoppingRecommendationContext = { ...context };
  delete scoringContext.limit;
  const wardrobeGaps =
    input.inventoryComplete === false ? [] : input.wardrobeGaps ??
    detectShoppingWardrobeGaps({
      wardrobeItems: input.wardrobeItems,
      inventoryComplete: input.inventoryComplete,
      profilePreferences: input.profilePreferences,
      recentOutfits: input.recentOutfits,
      savedLooks: input.savedLooks,
    });

  const recommendations = generateShoppingRecommendations({
    wardrobeItems: input.wardrobeItems,
    profilePreferences: input.profilePreferences,
    shoppingProducts: localShoppingProductsForInput(input),
    feedback: input.feedback,
    context: scoringContext,
    wardrobeGaps,
    includeDebug: input.includeDebug,
  });
  const visibleRecommendations = filterSuppressedPersonalizedRecommendations(
    recommendations,
    input.feedback,
  );

  return typeof requestedLimit === "number" && Number.isFinite(requestedLimit) && requestedLimit > 0
    ? visibleRecommendations.slice(0, Math.floor(requestedLimit))
    : visibleRecommendations;
}

export async function getPersonalizedShoppingRecommendationBundle(
  input: GetPersonalizedShoppingRecommendationsInput,
): Promise<PersonalizedShoppingRecommendationsResult> {
  if (!analyzeWardrobe({ items: input.wardrobeItems || [], preferences: input.profilePreferences }).shoppingAllowed) return { recommendations: [], feedback: [], savedProductIds: [], dismissedProductIds: [], purchasedProductIds: [] };
  const request = buildShoppingSearchInput(input.profilePreferences, input.wardrobeItems ?? [], input.suggestion);
  if (input.pageToken) request.pageToken = input.pageToken;
  const [feedback, discovery] = await Promise.all([
    getShoppingRecommendationFeedback({ limit: input.feedbackLimit ?? 250 }).catch(() => []),
    input.shoppingProducts || input.productOptions ? Promise.resolve(null) :
      discoverShoppingProducts(request, { cacheOnly: input.discoveryMode === "cache", refresh: input.refresh, signal: input.signal }),
  ]);
  const feedbackState = getShoppingRecommendationFeedbackProductState(feedback);
  const recommendations = buildPersonalizedShoppingRecommendations({ ...input, feedback,
    context: { sourceSurface: "home", ...input.context, currency: request.currency },
    ...(discovery && !discovery.disabled ? { shoppingProducts: discovery.products.map((p) => productOptionToShoppingProduct(p)) } : {}),
  });
  // An empty live result must not silently bypass strict constraints via curated links.
  return { recommendations: discovery && !discovery.products.length && !discovery.disabled ? [] : recommendations,
    feedback, ...feedbackState, nextPageToken: discovery?.nextPageToken, status: discovery?.status };

}

export async function getPersonalizedShoppingRecommendations(
  input: GetPersonalizedShoppingRecommendationsInput,
): Promise<ShoppingRecommendationCandidate[]> {
  return (await getPersonalizedShoppingRecommendationBundle(input)).recommendations;
}

function scoreProduct(product: CuratedProductOption, input: ProductRecommendationInput) {
  const itemType = clean(input.itemType);
  const styleText = (input.styleTags ?? []).map(clean).join(" ");
  const colorText = (input.preferredColors ?? []).map(clean).join(" ");
  let score = product.category === input.category ? 16 : -20;

  product.keywords.forEach((keyword) => {
    const cleanKeyword = clean(keyword);
    if (itemType.includes(cleanKeyword) || cleanKeyword.includes(itemType)) score += 18;
    cleanKeyword.split(" ").forEach((token) => {
      if (token.length > 3 && itemType.includes(token)) score += 3;
    });
  });
  product.colors?.forEach((color) => {
    if (colorText.includes(clean(color))) score += 4;
  });
  product.styleTags?.forEach((tag) => {
    if (styleText.includes(clean(tag))) score += 3;
  });
  if (input.priceTiers.includes(product.tier)) score += 5;

  return score;
}

function productPublicFields(product: CuratedProductOption): ProductOption {
  const { category: _category, keywords: _keywords, colors: _colors, styleTags: _styleTags, ...publicFields } = product;
  return {
    ...publicFields,
    source: "curated",
    affiliateEligible: true,
  };
}

function fallbackSearchOption(input: ProductRecommendationInput): ProductOption {
  const query = encodeURIComponent(input.itemType);
  return {
    id: `fallback-${clean(input.itemType).replace(/[^a-z0-9]+/g, "-") || "wardrobe-piece"}`,
    title: `${input.itemType} options`,
    brand: "Nordstrom",
    merchant: "Nordstrom",
    productUrl: `https://www.nordstrom.com/sr?origin=keywordsearch&keyword=${query}`,
    tier: input.priceTiers[0] ?? "mid",
    source: "curated",
    affiliateEligible: true,
  };
}

export function getRecommendedProducts(
  input: ProductRecommendationInput,
  maxProducts = 3,
): ProductOption[] {
  const scored = CURATED_PRODUCTS.map((product) => ({
    product,
    score: scoreProduct(product, input),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      const scoreDelta = b.score - a.score;
      if (scoreDelta !== 0) return scoreDelta;
      return TIER_ORDER.indexOf(a.product.tier) - TIER_ORDER.indexOf(b.product.tier);
    });

  const selected: CuratedProductOption[] = [];
  const requestedTiers = input.priceTiers.length ? input.priceTiers : TIER_ORDER;
  requestedTiers.forEach((tier) => {
    if (selected.length >= maxProducts) return;
    const match = scored.find((entry) => entry.product.tier === tier && !selected.includes(entry.product));
    if (match) selected.push(match.product);
  });
  scored.forEach((entry) => {
    if (selected.length >= maxProducts || selected.includes(entry.product)) return;
    selected.push(entry.product);
  });

  const products = selected.slice(0, maxProducts).map(productPublicFields);
  return products.length ? products : [fallbackSearchOption(input)];
}

export async function fetchAffiliateProductOptions(products: ProductOption[]) {
  if (!products.length) return products;
  if (!frontendAffiliateShoppingEnabled()) {
    return products.map((product) => ({
      ...product,
      affiliateEligible: false,
      affiliateUrl: product.productUrl,
    }));
  }
  const functions = getFunctions(app);
  const callable = httpsCallable<
    { productUrls: string[] },
    AffiliateLinksResponse
  >(functions, "wrapAffiliateLinks");

  try {
    const result = await callable({
      productUrls: products.map((product) => product.productUrl),
    });
    const affiliateByUrl = new Map(
      result.data.links.map((link) => [link.productUrl, link.affiliateUrl]),
    );
    return products.map((product) => ({
      ...product,
      affiliateEligible: Boolean(affiliateByUrl.get(product.productUrl)),
      affiliateUrl: affiliateByUrl.get(product.productUrl) ?? product.affiliateUrl ?? product.productUrl,
    }));
  } catch (error) {
    if (__DEV__) {
      console.log("[callable error]", error);
      console.log("[AFFILIATE_LINKS] optional link wrapping failed", getFriendlyErrorMessage(error));
    }
    Alert.alert("Hold on", getFriendlyErrorMessage(error));
    // Affiliate wrapping is non-blocking; keep product discovery usable with canonical URLs.
    return products.map((product) => ({
      ...product,
      affiliateEligible: false,
      affiliateUrl: product.affiliateUrl ?? product.productUrl,
    }));
  }
}

async function curatedFallback(input: ProductRecommendationInput, maxResults: number) {
  return fetchAffiliateProductOptions(getRecommendedProducts(input, maxResults));
}

export async function getProductRecommendationPageForSuggestion(
  suggestion: WardrobeSuggestion,
  options: ProductRecommendationOptions,
): Promise<{ products: ProductOption[]; recommendations: ShoppingRecommendationCandidate[]; nextPageToken?: string; status?: string }> {
  const maxResults = Math.max(1, Math.min(20, options.maxResults ?? 3));
  if (!frontendLiveSearchEnabled()) {
    return { products: await curatedFallback(suggestion, maxResults), recommendations: [] as ShoppingRecommendationCandidate[], nextPageToken: undefined as string | undefined };
  }

  const uid = auth.currentUser?.uid;
  if (!uid) return { products: [] as ProductOption[], recommendations: [] as ShoppingRecommendationCandidate[], nextPageToken: undefined as string | undefined };
  const [profile, snapshot] = await Promise.all([
    loadUserProfilePreferences(uid),
    getDocs(query(collection(db, "users", uid, "items"), firestoreLimit(1001))),
  ]);
  const wardrobe = snapshot.docs.slice(0, 1000).map(doc => ({ ...doc.data(), id: doc.id }) as Partial<ClothingItem>);
  const bundle = await getPersonalizedShoppingRecommendationBundle({ profilePreferences: profile, wardrobeItems: wardrobe, inventoryComplete: snapshot.size <= 1000,
    suggestion, refresh: options.refresh, pageToken: options.pageToken, signal: options.signal, limit: maxResults,
    context: { sourceSurface: options.sourceScreen === "aura_chat" ? "aura" : options.sourceScreen === "outfit_card" ? "outfit" : options.sourceScreen } });
  return { ...bundle, products: bundle.recommendations.map((r) => shoppingProductToOption(r.product)) };

}
export async function getProductRecommendationsForSuggestion(suggestion: WardrobeSuggestion, options: ProductRecommendationOptions) {
  return (await getProductRecommendationPageForSuggestion(suggestion, options)).products;
}

export function shoppingProductToOption(product: ShoppingProduct): ProductOption {
  return { ...product, id: product.id, title: product.title, brand: product.brand ?? "", merchant: product.retailer ?? "Shop",
    productUrl: product.url, source: product.source?.includes("curated") ? "curated" : "live",
    tier: typeof product.price !== "number" ? "mid" : product.price <= 75 ? "budget" : product.price <= 200 ? "mid" : "premium",
    affiliateEligible: !!product.affiliateUrl && product.affiliateUrl !== product.merchantUrl };
}
