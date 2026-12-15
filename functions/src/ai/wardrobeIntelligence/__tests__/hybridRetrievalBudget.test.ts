import { retrieveHybridCandidates } from "../hybridRetrieval";
import { createTextEmbedding } from "../embeddings";
import { buildClosetItemIntelligenceInput } from "../indexClosetItem";
import type { WardrobeVectorCandidate } from "../retrieval";

const nearest = jest.fn();
jest.mock("firebase-admin/firestore", () => ({
  ...jest.requireActual("firebase-admin/firestore"),
  getFirestore: () => ({ collection: () => ({ findNearest: nearest }) }),
}));
jest.mock("../embeddings", () => ({ createTextEmbedding: jest.fn(async () => [0.1]) }));
beforeEach(() => { jest.clearAllMocks(); nearest.mockReturnValue({ get: async () => ({ docs: [] }) }); });

it("an already loaded empty wardrobe needs no paid embedding or vector query", async () => {
  const result = await retrieveHybridCandidates("synthetic-owner", "dinner outfit", 24, { wardrobe: [] });
  expect(result.candidates).toEqual([]);
  expect(createTextEmbedding).not.toHaveBeenCalled();
  expect(nearest).not.toHaveBeenCalled();
});

it.each([false, true])("unindexed or stale inventory needs no paid query embedding (stale=%s)", async stale => {
  const wardrobe: WardrobeVectorCandidate[] = [{ itemId: "owned", item: { name: "Blue shirt", category: "top", ...(stale ? { embeddingVector: [0.1], embeddingHash: "outdated" } : {}) }, distance: null }];
  const result = await retrieveHybridCandidates("owner", "casual top", 24, { wardrobe });
  expect(result.candidates.map(candidate => candidate.itemId)).toEqual(["owned"]);
  expect(createTextEmbedding).not.toHaveBeenCalled();
  expect(nearest).not.toHaveBeenCalled();
});

it("retains semantic lookup when an owned item has a current embedding", async () => {
  const item = { name: "Blue shirt", category: "top", embeddingVector: [0.1] };
  const wardrobe: WardrobeVectorCandidate[] = [{ itemId: "owned", item: { ...item, embeddingHash: buildClosetItemIntelligenceInput(item).embeddingHash }, distance: null }];
  const result = await retrieveHybridCandidates("owner", "casual top", 24, { wardrobe });
  expect(result.candidates.map(candidate => candidate.itemId)).toEqual(["owned"]);
  expect(createTextEmbedding).toHaveBeenCalledTimes(1);
  expect(nearest).toHaveBeenCalledTimes(1);
});
