import React, { useEffect, useState } from "react";
import { Alert } from "react-native";
import * as Crypto from "expo-crypto";
import { AuraButton } from "../ui/auraStylePrimitives";
import {
  useWishlist,
  savedWishlistProduct,
  toggleWishlistProduct,
} from "../../lib/wishlist";
import type { ClosetProductLinkPreview } from "../../lib/productLinkClosetImport";
import { wishlistStorefrontCountry } from "../../../shared/wishlist";
import type { ProductOption } from "../../../shared/shoppingProducts";

export default function WishlistProductLinkButton({
  preview,
}: {
  preview: ClosetProductLinkPreview;
}) {
  const wishlist = useWishlist(),
    [product, setProduct] = useState<ProductOption | null>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    const identity = preview.candidate.productIdentity;
    const url = identity?.merchantUrl || preview.metadata.sourceUrl;
    void Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      url,
    ).then((hash) => {
      if (!active) return;
      let merchant = "unknown";
      try {
        merchant = new URL(url).hostname;
      } catch {
        /* backend rejects unsafe URL */
      }
      setProduct({
        id: identity
          ? `channel3-${identity.providerProductId}`
          : `bookmark-${hash}`,
        providerProductId: identity?.providerProductId,
        sourceProvider: identity?.provider,
        title:
          preview.candidate.title || preview.metadata.title || "Saved product",
        brand: preview.candidate.brand || "",
        merchant,
        productUrl: url,
        merchantUrl: url,
        country: wishlistStorefrontCountry(url),
        currency: preview.metadata.priceCurrency || "XXX",
        selectedOptions: identity?.selectedOptions,
        colours: preview.metadata.color ? [preview.metadata.color] : [],
        category: preview.metadata.category || "",
        imageUrl: preview.candidate.primaryImageUrl || "",
        source: "live",
        tier: "mid",
        affiliateEligible: false,
      });
    });
    return () => {
      active = false;
    };
  }, [preview]);
  if (!product) return null;
  return (
    <AuraButton
      label={
        savedWishlistProduct(wishlist.items, product)
          ? "Remove from wishlist"
          : "Save to wishlist"
      }
      variant="secondary"
      disabled={busy}
      onPress={() => {
        setBusy(true);
        void toggleWishlistProduct(wishlist.items, product)
          .catch(() =>
            Alert.alert(
              "Wishlist",
              "Your bookmark could not be saved. Please try again.",
            ),
          )
          .finally(() => setBusy(false));
      }}
    />
  );
}
