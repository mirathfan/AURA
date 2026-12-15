import { getFunctions, httpsCallable } from "firebase/functions";
import { app, auth } from "./firebase";
import { requireClientAiConsent } from "../privacy/consentClient";
import type { WishlistItem } from "../../shared/wishlist";
import type { ProductOption } from "../../shared/shoppingProducts";

/** Explicit free detail refresh only. Opening the wishlist makes no provider request. */
export async function refreshWishlistProduct(
  item: WishlistItem,
): Promise<ProductOption | null> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== item.ownerId)
    throw new Error("Sign in to view this bookmark.");
  if (item.identity.provider !== "channel3")
    throw new Error("Open the saved merchant link to review current details.");
  if (item.identity.country === "ZZ" || item.identity.currency === "XXX")
    throw new Error(
      "The storefront or currency is unknown. Open the saved merchant link to review this product.",
    );
  await requireClientAiConsent();
  const result = await httpsCallable<
    Record<string, unknown>,
    { product: ProductOption | null }
  >(
    getFunctions(app),
    "refreshShoppingProduct",
  )({
    productId: item.identity.productId,
    merchant: item.identity.merchant,
    country: item.identity.country,
    currency: item.identity.currency,
    selectedOptions: item.identity.selection,
  });
  if (auth.currentUser?.uid !== uid) throw new Error("Your account changed.");
  const p = result.data.product;
  if (
    !p ||
    p.providerProductId !== item.identity.productId ||
    p.currency !== item.identity.currency ||
    p.merchant?.toLowerCase() !== item.identity.merchant ||
    p.country?.toUpperCase() !== item.identity.country ||
    !item.identity.selection.every((s) =>
      p.selectedOptions?.some(
        (o) =>
          o.name.toLowerCase() === s.name && o.label.toLowerCase() === s.label,
      ),
    )
  )
    return null;
  return p;
}
