import { saveReviewedProductLink } from "./reviewedProductLinkSave";
import { type Firestore } from "./mediaFirestore";
const records = new Map<string, unknown>();
let loseAcknowledgement = false;
jest.mock("./mediaFirestore", () => ({
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join("/"), id: path[path.length - 1] }),
  runTransaction: async (_db: unknown, update: (tx: unknown) => Promise<void>) => {
    await update({ get: async (ref: { path: string }) => ({ exists: () => records.has(ref.path) }),
      set: (ref: { path: string }, value: unknown) => records.set(ref.path, value) });
    if (loseAcknowledgement) { loseAcknowledgement = false; throw new Error("Lost acknowledgement"); }
  },
}));
beforeEach(() => { records.clear(); loseAcknowledgement = false; });
test("lost acknowledgement retry creates one record and preserves saved edits", async () => {
  const db = {} as Firestore;
  loseAcknowledgement = true;
  await expect(saveReviewedProductLink(db, "owner", "review", { color: "White", purchasePrice: null })).rejects.toThrow("Lost acknowledgement");
  records.set("users/owner/items/link-review", { color: "Edited", purchasePrice: null });
  await saveReviewedProductLink(db, "owner", "review", { color: "White" });
  expect(records.size).toBe(1);
  expect(records.get("users/owner/items/link-review")).toEqual({ color: "Edited", purchasePrice: null });
});
test("different owners and independent reviews remain independent", async () => {
  const db = {} as Firestore;
  await saveReviewedProductLink(db, "a", "review", { sourceUrl: "https://merchant.test/p?color=white" });
  await saveReviewedProductLink(db, "b", "review", {});
  await saveReviewedProductLink(db, "a", "another", {});
  expect(records.size).toBe(3);
});
