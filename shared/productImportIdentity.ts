/** Evidence for display/editing and audit; never an authorization token. */
export type ProductImportIdentity = {
  provider: "channel3";
  providerProductId: string;
  merchantUrl: string;
  sku: string | null;
  manufacturerReference: string | null;
  gender: string | null;
  fieldSource: "channel3_exact_listing";
  /** Preview capability only. The backend independently enforces retention permission. */
  imageRetentionAllowed?: boolean;
  selectedOptions?: Array<{ name: string; label: string }>;
  availability?: string | null;
  images?: ProductImportImage[];
  fieldConfidence?: Partial<Record<"title" | "brand" | "category" | "color" | "price" | "image", "high" | "medium" | "low" | "missing">>;
};

/** Cleaned describes the provider's processing, not transparency or model removal. */
export type ProductImportImage = {
  url: string;
  originalUrl: string | null;
  kind: "original" | "cleaned" | "transparent";
  shotType: string | null;
};
