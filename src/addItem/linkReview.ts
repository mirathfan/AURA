import { retailLinkHint } from "../../shared/retailLink";

import type { AuraCandidateItem } from "../types/aura";

type Review = Partial<Pick<AuraCandidateItem, "title" | "brand" | "color" | "material" | "retailPrice" | "currency">>;
type Hint = NonNullable<ReturnType<typeof retailLinkHint>> & {
  color?: string; material?: string; amount?: number; currency?: string;
};

export function requiresOwnPhoto(item: AuraCandidateItem) {
  return !!item.sourceUrl && ((!item.primaryImageUrl && !item.imageUrls?.length) ||
    (item.productIdentity?.provider === "channel3" && item.productIdentity.imageRetentionAllowed !== true));
}

// Keep links out of navigation history. An unrelated Add session cannot inherit the hint.
let pending: { uid: string; session: string; expires: number; hint: Hint } | undefined;
export function beginLinkReview(uid: string, url: string, fields?: Review) {
  const hint: Hint | null = retailLinkHint(url);
  if (!hint) return null;
  if (fields) {
    hint.title = fields.title?.trim() || hint.title;
    hint.brand = fields.brand?.trim() || hint.brand;
    if (fields.color?.trim()) hint.color = fields.color.trim();
    if (fields.material?.trim()) hint.material = fields.material.trim();
    if (typeof fields.retailPrice === "number" && Number.isFinite(fields.retailPrice) &&
        fields.retailPrice > 0 && fields.currency && /^[A-Z]{3}$/.test(fields.currency)) {
      hint.amount = fields.retailPrice;
      hint.currency = fields.currency;
    }
  }
  const session = "link-" + Date.now() + "-" + Math.random().toString(36).slice(2);
  pending = { uid, session, hint, expires: Date.now() + 300000 };
  return session;
}
export function linkReviewForSession(uid: string, key: string) {
  return pending && pending.uid === uid && pending.expires > Date.now() &&
    key.startsWith("create:" + pending.session + ":") ? pending.hint : null;
}
