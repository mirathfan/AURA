import { doc, runTransaction, type DocumentData, type Firestore } from "./mediaFirestore";

/** One review is one save, even when the acknowledgement is lost. */
export async function saveReviewedProductLink(db: Firestore, uid: string, reviewId: string, payload: DocumentData) {
  if (!reviewId || reviewId.length > 180) throw new Error("Invalid product review ID");
  const ref = doc(db, "users", uid, "items", `link-${encodeURIComponent(reviewId)}`);
  await runTransaction(db, async (transaction) => {
    if (!(await transaction.get(ref)).exists()) transaction.set(ref, payload);
  });
  return ref;
}
