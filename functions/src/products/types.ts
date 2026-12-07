export type ProductCategory =
  | "tops"
  | "bottoms"
  | "footwear"
  | "outerwear"
  | "accessories";

export type ProductTier = "budget" | "mid" | "premium";

export type ProductSourceScreen = "home" | "insights" | "aura_chat" | "outfit_card";

export type SearchLiveProductsRequest = {
  itemType: string;
  category?: ProductCategory;
  styleTags?: string[];
  preferredColors?: string[];
  priceTiers?: ProductTier[];
  budgetPreference?: ProductTier;
  genderPresentation?: "mens" | "womens" | "unisex";
  sourceScreen?: ProductSourceScreen;
  maxResults?: number;
  preferredBrands?: string[];
  maxPrice?: number;
  currency?: string;
  country?: string;
  condition?: "new" | "used" | "either";
  pageToken?: string;
  cacheOnly?: boolean;
};

import type { ProductOption } from "../../../shared/shoppingProducts";
export type { ProductOption } from "../../../shared/shoppingProducts";

export type LiveProductProviderResult = {
  products: ProductOption[];
  provider: "serpapi" | "channel3";
  nextPageToken?: string;
  status?: "ready" | "empty" | "unavailable";
  cacheHit?: boolean;
};

export type SearchLiveProductsResponse = LiveProductProviderResult & {
  ok: boolean;
  disabled?: boolean;
};

export type NormalizedSearchRequest = {
  itemType: string;
  query: string;
  category?: ProductCategory;
  styleTags: string[];
  preferredColors: string[];
  priceTiers: ProductTier[];
  budgetPreference?: ProductTier;
  genderPresentation: "mens" | "womens" | "unisex";
  sourceScreen?: ProductSourceScreen;
  maxResults: number;
  country: string;
  language: string;
  currency: string;
  preferredBrands: string[];
  maxPrice?: number;
  condition: "new" | "used" | "either";
  pageToken?: string;
  cacheOnly?: boolean;
};
