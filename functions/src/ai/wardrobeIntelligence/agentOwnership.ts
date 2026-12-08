import { getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";

// An item is owned only when its real document exists under this user's closet.
// Provider references and a client-supplied source label cannot establish ownership.
export async function assertOutfitItemsOwned(uid: string, itemIds: string[]) {
  if (itemIds.length > 32 || itemIds.some(id => !id || id.includes("/"))) {
    throw new HttpsError("invalid-argument", "Invalid closet item references.");
  }
  if (!itemIds.length) return;
  const db = getFirestore();
  const items = await db.getAll(...itemIds.map(id => db.doc(`users/${uid}/items/${id}`)));
  if (items.some(item => !item.exists || item.get("deletedAt") || item.get("itemLifecycleStatus") === "deleted")) {
    throw new HttpsError("failed-precondition", "A closet item in this outfit is no longer available. Choose an item you own before continuing.");
  }
}
