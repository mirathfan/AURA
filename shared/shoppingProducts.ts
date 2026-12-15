// Provider-neutral transport. Unknown attributes remain absent.
export type ProductOption = {
  id: string;
  title: string;
  brand: string;
  merchant: string;
  price?: number;
  currency?: string;
  country?: string;
  imageUrl?: string;
  productUrl: string;
  affiliateUrl?: string;
  tier: "budget" | "mid" | "premium";
  source: "live" | "curated";
  affiliateEligible: boolean;
  rating?: number;
  reviews?: number;
  confidenceScore?: number;
  lastUpdatedAt?: string;
  offerEvidence?: import('./productOffer').ProductOfferEvidence;
  sourceProvider?: "channel3" | "serpapi";
  providerProductId?: string;
  merchantUrl?: string;
  category?: string;
  colours?: string[];
  sizesAvailable?: string[];
  sizeRegion?: string;
  material?: string;
  fit?: string;
  styleTags?: string[];
  seasonTags?: string[];
  occasionTags?: string[];
  condition?: "new" | "used";
  inStock?: boolean;
  imageQuality?: number;
  selectedOptions?: { name: string; label: string }[];
  imageRetentionAllowed?: boolean;
};

