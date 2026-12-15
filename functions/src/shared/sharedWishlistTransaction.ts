import {
  getFirestore,
  type DocumentReference,
  type DocumentData,
} from "firebase-admin/firestore";

/** Shared provider coordination contains no user documents or notification preferences. */
export function assertSharedWishlistPath(path: string) {
  if (
    !/^(wishlistMonitors|wishlistWebhookReceipts|wishlistProviderSubscriptions|providerUsage|serviceControls)\/[A-Za-z0-9_-]{1,160}$/.test(
      path,
    )
  )
    throw new Error(
      "Shared wishlist transactions cannot access private or nested data.",
    );
}
export function sharedWishlistTransaction<T>(
  work: (tx: {
    getAll: (
      ...refs: DocumentReference[]
    ) => Promise<FirebaseFirestore.DocumentSnapshot[]>;
    get: (
      ref: DocumentReference,
    ) => Promise<FirebaseFirestore.DocumentSnapshot>;
    set: (ref: DocumentReference, value: DocumentData) => void;
    update: (ref: DocumentReference, value: DocumentData) => void;
    create: (ref: DocumentReference, value: DocumentData) => void;
  }) => Promise<T>,
): Promise<T> {
  return getFirestore().runTransaction(async (transaction) => {
    const check = (ref: DocumentReference) => {
      assertSharedWishlistPath(ref.path);
      return ref;
    };
    return work({
      getAll: (...refs) => transaction.getAll(...refs.map(check)),
      get: (ref) => transaction.get(check(ref)),
      set: (ref, value) => {
        transaction.set(check(ref), value);
      },
      update: (ref, value) => {
        transaction.update(check(ref), value);
      },
      create: (ref, value) => {
        transaction.create(check(ref), value);
      },
    });
  });
}
