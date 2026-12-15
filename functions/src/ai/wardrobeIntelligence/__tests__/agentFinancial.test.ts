import {
  answerFinancialQuestion,
  runFinancialAgent,
  type FinancialAgentData,
} from "../agentFinancial";
import { normalizePurchase } from "../../../../../shared/wardrobeFinancial";
import {
  wardrobeFinancialIntent,
  withoutFinancialTurns,
} from "../../../../../shared/wardrobeFinancialIntent";
import { assertAiConsent } from "../../../shared/aiConsent";
jest.mock("../../../shared/aiConsent", () => ({
  assertAiConsent: jest.fn().mockResolvedValue(undefined),
}));
const now = Date.parse("2026-12-05T18:00Z"),
  uid = "financial-test";
const purchase = normalizePurchase(
  {
    currency: "USD",
    amountMinor: 12000,
    confirmation: "confirmed",
    acquisition: "purchased",
    purchaseDate: "2026-12-01",
  },
  null,
  {
    ownerId: uid,
    itemId: "black-jacket",
    name: "Black jacket",
    category: "outerwear",
    brand: "Fixture brand",
    now,
    today: "2026-12-05",
  },
);
const data: FinancialAgentData = {
  items: [
    {
      id: "black-jacket",
      userId: uid,
      name: "Black jacket",
      category: "outerwear",
    },
  ],
  purchases: [purchase],
  wears: [{ itemId: "black-jacket", ownerId: uid, count: 24 }],
  savedOutfits: [{ title: "Recorded outfit", itemIds: ["black-jacket"] }],
  complete: true,
  hideMoney: false,
  wearMigrationComplete: true,
};
const answer = (query: string, extra = {}) =>
  answerFinancialQuestion(
    uid,
    { query, selectedItemIds: ["black-jacket"], ...extra },
    data,
    now,
  )!.message.replace(/\u00a0/g, " ");
it("resolves an explicit garment name without a preselected outfit", () => {
  const result = answerFinancialQuestion(uid, { query: "How many times have I worn my Midnight Layer?" }, {
    ...data,
    items: [{ ...data.items[0] as object, name: "Midnight Layer" }, { id: "other", userId: uid, name: "Other jacket", category: "outerwear" }],
  }, now);
  expect(result?.message).toContain("24 recorded wears");
  expect(result?.itemIds).toEqual(["black-jacket"]);
});
it.each([
  ["How much is my wardrobe worth?", "USD 120.00"],
  ["How much have I spent this month?", "USD 120.00"],
  ["What are my most expensive clothes?", "USD 120.00"],
  ["What is my most expensive item?", "USD 120.00"],
  ["Which clothes have the lowest cost per wear?", "USD 5.00"],
  ["Which purchases do I use the most?", "24 recorded wears"],
  ["Which clothes should I wear more often?", "fits your plans"],
  ["How many times have I worn my black jacket?", "24 recorded wears"],
  [
    "How many times should I wear this to reach $5 per wear?",
    "24 total recorded wears, 0 more",
  ],
  ["Which brand have I spent the most on?", "Fixture brand"],
  ["What is my most expensive saved outfit?", "Recorded outfit"],
  [
    "Which items have I bought but not recorded as worn?",
    "No recorded wear does not establish",
  ],
])("grounds %s without arithmetic from a model", (q, expected) => {
  expect(answer(q)).toContain(expected);
  expect(answer(q)).toContain("1 of 1");
});
it("strict targets do not confuse equal with below", () =>
  expect(answer("How many wears to get under $5 per wear?")).toContain(
    "25 total recorded wears, 1 more",
  ));
it("mixed outfit prices remain separate", () =>
  expect(
    answer("How much would this outfit cost me to complete?", {
      previousOutfit: {
        items: [
          { itemId: "black-jacket", sourceType: "owned" },
          {
            itemId: "",
            sourceType: "shopping",
            productRef: { productId: "shoe" },
            product: { price: 80, currency: "USD" },
          },
        ],
      },
    }),
  ).toContain(
    "USD 120.00 owned purchase value; USD 80.00 estimated additional",
  ));
it("unknown costs are not silently treated as zero", () => {
  const text = answerFinancialQuestion(
    uid,
    { query: "How much is my wardrobe worth?" },
    { ...data, purchases: [] },
    now,
  )!.message;
  expect(text).toContain("No confirmed");
  expect(text).toContain("0 of 1");
  expect(text).not.toContain("USD 0.00");
});
it("foreign records cannot enter answers", () =>
  expect(
    answerFinancialQuestion(
      "different",
      { query: "How much is my wardrobe worth?" },
      data,
      now,
    )!.message,
  ).not.toContain("120.00"));
it("privacy setting prevents monetary disclosure", () => {
  const text = answerFinancialQuestion(
    uid,
    { query: "How much is my wardrobe worth?" },
    { ...data, hideMoney: true },
    now,
  )!.message;
  expect(text).toContain("hidden");
  expect(text).not.toContain("120");
});
it("incomplete migration does not fabricate usage rankings", () =>
  expect(
    answerFinancialQuestion(
      uid,
      { query: "Which clothes have the lowest cost per wear?" },
      { ...data, wearMigrationComplete: false },
      now,
    )!.message,
  ).toContain("still being checked"));
it("one selected context garment resolves this", () =>
  expect(
    answer("How many times should I wear this to reach $5 per wear?", {
      selectedItemIds: [],
      conversationContext: {
        recentTurns: [],
        priorOutfitRefs: [],
        selectedItemIds: ["black-jacket"],
        feedbackSignals: [],
      },
    }),
  ).toContain("24 total"));
it("ordinary stylist questions stay in their existing route", () =>
  expect(wardrobeFinancialIntent("Give me three outfits for work")).toBeNull());
it("financial turns and their replies are excluded from later model context", () =>
  expect(
    withoutFinancialTurns([
      { role: "user", text: "How much have I spent this month?" },
      { role: "assistant", text: "USD 120.00" },
      { role: "user", text: "Give me an outfit" },
    ]),
  ).toEqual([{ role: "user", text: "Give me an outfit" }]));
it("financial route checks consent and invokes no model or provider", async () => {
  const model = jest.fn(),
    provider = jest.fn();
  const result = await runFinancialAgent(
    uid,
    { query: "How much is my wardrobe worth?" },
    {
      financial: { load: async () => data, now: () => now },
      generateOutfits: model,
    } as never,
  );
  expect(assertAiConsent).toHaveBeenCalledWith(uid);
  expect(result?.financialEvidence).toMatchObject({
    providerRequests: 0,
    modelRequests: 0,
  });
  expect(model).not.toHaveBeenCalled();
  expect(provider).not.toHaveBeenCalled();
});
it("revoked consent blocks the private tool", async () => {
  jest
    .mocked(assertAiConsent)
    .mockRejectedValueOnce(new Error("AI consent required"));
  const load = jest.fn();
  await expect(
    runFinancialAgent(
      uid,
      { query: "How much is my wardrobe worth?" },
      { financial: { load } },
    ),
  ).rejects.toThrow("AI consent");
  expect(load).not.toHaveBeenCalled();
});

test("named brand spending is filtered against recorded brands", () => {
 const r = answerFinancialQuestion(uid, { query: "How much have I spent on North Thread?" }, {
  ...data, purchases: [{ ...purchase, brand: "North Thread" }, { ...purchase, id: "other", itemId: "other", brand: "South Thread", amountMinor: 90000 }],
 }, now);
 expect(r?.message.replace(/\u00a0/g, " ")).toContain("USD 120.00");
 expect(r?.message).not.toContain("1,020");
});
test("never recorded as worn remains deterministic financial advice", () => {
 expect(wardrobeFinancialIntent("Which purchases have I bought but never recorded as worn?")).toBe("unworn");
});

test.each(["How much have I spent this month?", "How much have I spent on clothes?"])("short brand names do not narrow unrelated spending: %s", query => {
 const r = answerFinancialQuestion(uid, { query }, {
  ...data, purchases: [{ ...purchase, brand: "On" }, { ...purchase, id: "other", itemId: "other", brand: "North Thread", amountMinor: 90000 }],
 }, now);
 expect(r?.message.replace(/\u00a0/g, " ")).toContain("USD 1,020.00 net recorded spending");
 expect(r?.message).not.toContain("spending on On");
});
test("multiple named spending scopes clarify rather than silently choosing one", () => {
 const r = answerFinancialQuestion(uid, { query: "How much have I spent on North Thread and South Thread?" }, {
  ...data, purchases: [{ ...purchase, brand: "North Thread" }, { ...purchase, id: "other", itemId: "other", brand: "South Thread", amountMinor: 90000 }],
 }, now);
 expect(r?.message).toMatch(/one brand at a time/i);
 expect(r?.message).not.toContain("USD");
});
test("an explicit short brand scope still resolves", () => {
 const r = answerFinancialQuestion(uid, { query: "How much have I spent at On?" }, {
  ...data, purchases: [{ ...purchase, brand: "On" }, { ...purchase, id: "other", itemId: "other", brand: "North Thread", amountMinor: 90000 }],
 }, now);
 expect(r?.message.replace(/\u00a0/g, " ")).toContain("USD 120.00 net recorded spending on On");
});
test("financial evidence includes the displayed garments from every currency", () => {
 const r = answerFinancialQuestion(uid, {query: "Which clothes have the lowest cost per wear?"}, {
  ...data,
  items: [...data.items, {id: "other", userId: uid, name: "Brown shoes", category: "footwear"}],
  purchases: [purchase, {...purchase, id: "other", itemId: "other", currency: "EUR", amountMinor: 6000}],
  wears: [...data.wears, {itemId: "other", ownerId: uid, count: 12}],
 }, now);
 expect(r?.itemIds.sort()).toEqual(["black-jacket", "other"]);
 expect(r?.message).toContain("USD");
 expect(r?.message).toContain("EUR");
});
