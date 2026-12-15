import { runWishlistAgent } from "../agentWishlist";
import { wishlistIntent } from "../../../../../shared/wishlistIntent";
import {
  applyWishlistObservation,
  createWishlistItem,
  normalizeWishlistIdentity,
  type WishlistItem,
} from "../../../../../shared/wishlist";
import type { AuraAgentDeps } from "../agentNodes";
jest.mock("../../../shared/aiConsent", () => ({
  assertAiConsent: jest.fn().mockResolvedValue(undefined),
}));
const now = Date.parse("2026-12-05T12:00:00Z");
const rows = [
  ["tee", "top", "White tee", "white"],
  ["trousers", "bottom", "Black trousers", "black"],
  ["shoes", "footwear", "White sneakers", "white"],
].map(([itemId, category, name, color]) => ({
  itemId,
  item: {
    name,
    category,
    colors: [color],
    fit: "regular",
    pattern: "solid",
    subCategory:
      category === "top"
        ? "tee"
        : category === "bottom"
          ? "trousers"
          : "sneakers",
  },
  distance: null,
}));
let saved: WishlistItem[], deps: AuraAgentDeps;
beforeEach(() => {
  let item = createWishlistItem({
    id: "a".repeat(40),
    ownerId: "owner",
    surfaceProductId: "channel3-fixture-jacket",
    identity: normalizeWishlistIdentity({
      provider: "channel3",
      productId: "fixture-jacket",
      merchant: "fixture.example",
      country: "US",
      currency: "USD",
      selection: [
        { name: "color", label: "brown" },
        { name: "size", label: "l" },
      ],
    }),
    now: now - 1000,
    permitted: true,
    metadata: {
      name: "Brown utility jacket",
      brand: "Authorized fixture",
      category: "outerwear",
      colors: ["brown"],
      imageUrl: null,
      imageRetentionAllowed: false,
      merchantReference: null,
    },
  });
  item.targetMinor = 8000;
  item = applyWishlistObservation(
    item,
    {
      id: "1",
      identityKey: item.identityKey,
      at: now - 900,
      priceMinor: 11900,
      currency: "USD",
      stock: "unknown",
      sizeStock: "unknown",
      selectedSize: "l",
      reliability: "verified",
      source: "fixture",
    },
    now,
  ).item;
  item = applyWishlistObservation(
    item,
    {
      id: "2",
      identityKey: item.identityKey,
      at: now,
      priceMinor: 7900,
      currency: "USD",
      stock: "available",
      sizeStock: "available",
      selectedSize: "l",
      reliability: "verified",
      source: "fixture",
    },
    now,
  ).item;
  saved = [item];
  deps = {
    wishlist: {
      load: async () => saved,
      profile: async () => ({
        preferredCurrency: "USD",
        shoppingMaxPrice: 100,
      }),
      now: () => now,
    },
    loadWardrobe: async () => rows,
    shopping: {
      search: jest.fn(async () => {
        throw new Error("unexpected provider");
      }),
    },
    generateOutfits: jest.fn(async () => {
      throw new Error("unexpected model");
    }),
  };
});
test.each([
  "What's on my wishlist?",
  "Has anything dropped in price?",
  "Which of my saved items should I buy?",
  "Which product would improve my wardrobe most?",
  "Show me my saved products under $100.",
  "Style the brown jacket I saved.",
  "Do I already own something similar?",
  "Which saved products match my black trousers?",
  "Which products have reached my target price?",
  "Find a cheaper alternative to my saved shoes.",
])("recognizes and answers %s without external requests", async (query) => {
  expect(wishlistIntent(query)).not.toBeNull();
  const result = await runWishlistAgent("owner", { query }, deps);
  expect(result?.wishlistEvidence).toMatchObject({
    providerRequests: 0,
    modelRequests: 0,
  });
  expect(deps.shopping?.search).not.toHaveBeenCalled();
  expect(deps.generateOutfits).not.toHaveBeenCalled();
});
test("ordinary outfit query stays on existing route", async () =>
  expect(
    await runWishlistAgent("owner", { query: "Style my white tee" }, deps),
  ).toBeNull());
test("price answer uses observed integers and target", async () => {
  const r = await runWishlistAgent(
    "owner",
    { query: "Which products have reached my target price?" },
    deps,
  );
  expect(r?.message).toContain("$79.00");
  expect(r?.message).toContain("$80.00");
});
test("stale and other-currency prices do not qualify", async () => {
  saved[0].latest!.at = now - 3600000;
  expect(
    (
      await runWishlistAgent(
        "owner",
        { query: "Show saved products under $100" },
        deps,
      )
    )?.wishlistEvidence?.itemIds,
  ).toEqual([]);
});
test("foreign and removed products never enter answer", async () => {
  saved = [
    { ...saved[0], ownerId: "other" },
    { ...saved[0], status: "removed" },
  ];
  const r = await runWishlistAgent(
    "owner",
    { query: "What's on my wishlist?" },
    deps,
  );
  expect(r?.message).toContain("empty");
  expect(r?.wishlistEvidence?.itemIds).toEqual([]);
});
test("style returns structured mixed outfit and authoritative owned IDs", async () => {
  const r = await runWishlistAgent(
    "owner",
    { query: "Style the brown jacket I saved." },
    deps,
  );
  expect(r?.outfits?.length).toBeGreaterThan(0);
  const items = r!.outfits![0].items;
  expect(items.filter((i) => i.sourceType === "shopping")).toHaveLength(1);
  expect(
    items
      .filter((i) => i.sourceType === "owned")
      .map((i) => i.itemId)
      .sort(),
  ).toEqual(["shoes", "tee", "trousers"]);
  expect(items.find((i) => i.sourceType === "shopping")?.itemId).toBe("");
  expect(saved[0].status).toBe("saved");
});
test("minimal bookmark cannot invent wardrobe benefit", async () => {
  saved[0].metadata = null;
  const r = await runWishlistAgent(
    "owner",
    { query: "Which of my saved items should I buy?" },
    deps,
  );
  expect(r?.message).toContain("bookmark alone");
});
test("purchase status stays distinct from closet import", async () => {
  saved[0].status = "purchased";
  const r = await runWishlistAgent(
    "owner",
    { query: "What's on my wishlist?" },
    deps,
  );
  expect(r?.message).toContain("purchased, not yet imported");
});
test("selection ID cannot select another account's product", async () => {
  const r = await runWishlistAgent(
    "owner",
    { query: `Style my saved wishlist product ${"b".repeat(40)}` },
    deps,
  );
  expect(r?.outfits).toEqual([]);
  expect(r?.wishlistEvidence?.itemIds).toEqual([]);
});

test("explicit styling resolves one minimal bookmark without retaining its snapshot", async () => {
  saved[0] = {
    ...saved[0],
    retention: "bookmark_only",
    metadata: null,
    history: [],
    latest: null,
  };
  const before = JSON.stringify(saved);
  const refresh = jest.fn(async () => ({
    id: "channel3-fixture-jacket",
    providerProductId: "fixture-jacket",
    sourceProvider: "channel3" as const,
    title: "Brown utility jacket",
    brand: "Fixture",
    merchant: "fixture.example",
    productUrl: "https://fixture.example/jacket",
    imageUrl: "",
    category: "outerwear",
    colours: ["brown"],
    currency: "USD",
    country: "US",
    source: "live" as const,
    tier: "mid" as const,
    affiliateEligible: false,
    selectedOptions: saved[0].identity.selection,
  }));
  deps.wishlist!.refresh = refresh;
  const result = await runWishlistAgent(
    "owner",
    { query: `Style my saved wishlist product ${saved[0].id}` },
    deps,
  );
  expect(result?.outfits?.length).toBeGreaterThan(0);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(result?.wishlistEvidence).toMatchObject({
    providerRequests: 1,
    modelRequests: 0,
  });
  expect(JSON.stringify(saved)).toBe(before);
});
test("a general question never resolves a minimal bookmark", async () => {
  saved[0] = { ...saved[0], retention: "bookmark_only", metadata: null };
  const refresh = jest.fn();
  deps.wishlist!.refresh = refresh;
  await runWishlistAgent("owner", { query: "What's on my wishlist?" }, deps);
  expect(refresh).not.toHaveBeenCalled();
});
test("a failed explicit refresh preserves the minimal bookmark", async () => {
  saved[0] = { ...saved[0], retention: "bookmark_only", metadata: null };
  deps.wishlist!.refresh = async () => {
    throw new Error("unavailable");
  };
  const result = await runWishlistAgent(
    "owner",
    { query: `Style my saved wishlist product ${saved[0].id}` },
    deps,
  );
  expect(result?.message).toContain("bookmark is still saved");
  expect(result?.outfits).toEqual([]);
  expect(saved[0].metadata).toBeNull();
});
