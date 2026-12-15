jest.mock("../agentOwnership", () => ({
  assertOutfitItemsOwned: jest.fn().mockResolvedValue(undefined),
}));
import { handleLogAuraAgentOutfitWear } from "../agentActionCallables";

test("simultaneous agent retries share the canonical action and only the committed action learns", async () => {
  let committed = false;
  const persistWear = jest.fn(async (_uid, input) => {
    const alreadyLogged = committed;
    committed = true;
    return {
      id: "same-canonical-action",
      alreadyLogged,
      active: true,
      dateKey: input.dateKey,
      itemIds: input.itemIds,
    };
  });
  const feedback = jest.fn(async () => undefined);
  const deps = {
    now: () => new Date("2026-12-05T12:00:00Z"),
    persistWear,
    recordFeedback: feedback,
  };
  const payload = {
    dateKey: "2026-12-05",
    outfit: {
      outfitId: "fixture",
      title: "Owned outfit",
      items: [
        { itemId: "shirt", role: "top", name: "Shirt", category: "top" },
        {
          itemId: "trousers",
          role: "bottom",
          name: "Trousers",
          category: "bottom",
        },
        {
          itemId: "shoes",
          role: "footwear",
          name: "Shoes",
          category: "footwear",
        },
      ],
    },
  };
  await Promise.all([
    handleLogAuraAgentOutfitWear("owner", payload, deps),
    handleLogAuraAgentOutfitWear("owner", payload, deps),
  ]);
  expect(persistWear.mock.calls[0]).toEqual(persistWear.mock.calls[1]);
  expect(feedback).toHaveBeenCalledTimes(1);
});
