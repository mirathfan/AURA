import { loadWardrobeForRetrieval } from "../hybridRetrieval";
import { retrieveOutfitGenerationContext } from "../outfitContext";
const get = jest.fn();
const bounded = jest.fn(() => ({get}));
jest.mock("firebase-admin/firestore", () => ({...jest.requireActual("firebase-admin/firestore"), getFirestore: () => ({collection: () => ({limit: bounded})})}));
const rows = (count: number) => Array.from({length: count}, (_, index) => ({
  id: `item-${index}`, get: () => false,
  data: () => ({name: `Garment ${index}`, category: ["top", "bottom", "shoes", "outerwear"][index % 4],
    status: "AVAILABLE", ingestionStatus: "done", draftState: "ready", itemLifecycleStatus: "ready",
    color: "black", formality: "casual", createdAt: index}),
}));
beforeEach(() => jest.clearAllMocks());
test("the supported 1000-item wardrobe is read once without omitting older garments", async () => {
  get.mockResolvedValue({size: 1000, docs: rows(1000)});
  const result = await loadWardrobeForRetrieval("synthetic-owner");
  expect(result).toHaveLength(1000);
  expect(result[0].itemId).toBe("item-0");
  expect(result[999].itemId).toBe("item-999");
  expect(bounded).toHaveBeenCalledWith(1001);
  expect(get).toHaveBeenCalledTimes(1);
});
test("above the supported capacity fails explicitly before claiming a complete wardrobe", async () => {
  get.mockResolvedValue({size: 1001, docs: rows(1001)});
  await expect(loadWardrobeForRetrieval("synthetic-owner")).rejects.toMatchObject({code: "failed-precondition"});
});
test("a larger complete wardrobe does not enlarge the per-role model candidate budget", async () => {
  const wardrobe = rows(1000).map(row => ({itemId: row.id, item: row.data(), distance: null}));
  const loadWardrobe = jest.fn(async () => wardrobe);
  const context = await retrieveOutfitGenerationContext("synthetic-owner", {query: "casual everyday outfit"}, {loadWardrobe});
  expect(loadWardrobe).toHaveBeenCalledTimes(1);
  for (const candidates of Object.values(context.candidates)) expect(candidates.length).toBeLessThanOrEqual(20);
});
