import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "./firebase";

/** A failed acknowledgement is recovered by beginImport; it never creates a second garment. */
export async function linkWishlistImportedItem(ownedItemId: string) {
  const match = /^wishlist-([a-f0-9]{40})$/.exec(ownedItemId);
  if (!match) return;
  await httpsCallable(
    getFunctions(app),
    "wishlistAction",
  )({ op: "linkOwned", id: match[1], ownedItemId });
}
