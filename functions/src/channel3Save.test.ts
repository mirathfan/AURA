import { addUserDocument } from "./shared/accountLifecycle";
import { buildClosetDraftFieldsFromProductExtraction, createDraftItemFromProductLink, type ProductExtraction } from "./shared/productLinkExtractor";

jest.mock("./shared/accountLifecycle", () => ({ addUserDocument: jest.fn(async () => ({ id: "saved-item" })) }));
jest.mock("firebase-admin/firestore", () => ({
  ...jest.requireActual("firebase-admin/firestore"),
  getFirestore: () => ({ collection: () => ({ doc: () => ({ collection: () => ({}) }) }) }),
}));

function extraction(): ProductExtraction {
  return {
    metadata: {
      providerVerified: true, providerProductId: "fixture-product", adapterName: "channel3",
      sourceUrl: "https://shop.example/us/tee?color=White", domain: "shop.example", retailer: "Example",
      title: "Cotton tee", brand: "Example", color: "White", categoryHints: ["T-shirts"],
      priceAmount: 29, priceCurrency: "USD", sizeOptions: ["S", "M", "L"], availableSizes: ["M"],
    },
    imageUrls: ["https://cdn.trychannel3.com/fixture"], status: "ready",
  };
}

test("draft preserves stock and never invents a selected size", () => {
  const draft = buildClosetDraftFieldsFromProductExtraction(extraction());
  expect(draft.sizeOptions).toEqual(["S", "M", "L"]);
  expect(draft.availableSizes).toEqual(["M"]);
  expect(draft.selectedSize).toBeUndefined();
  expect(draft.size).toBeUndefined();
});

test("precise merchant color is retained alongside the existing AURA palette tag", () => {
  const product = extraction();
  product.metadata.color = "Chocolate";
  const draft = buildClosetDraftFieldsFromProductExtraction(product);
  expect(draft).toMatchObject({ displayColor: "Chocolate", colorLabel: "Chocolate", colors: ["Brown"], primaryColor: "Brown" });
});

test("legacy import with complete verified metadata is ready without background classification", async () => {
  await createDraftItemFromProductLink({ uid: "fixture-user", prompt: "Quick add product link", extraction: extraction() });
  expect(jest.mocked(addUserDocument).mock.calls[0][1]).toMatchObject({
    isDraft: false, draftState: "ready", itemLifecycleStatus: "ready", ingestionStatus: "done",
    ingestion: { status: "done" }, category: "top", brand: "Example", colorLabel: "White", purchasePrice: null,
    colors: ["White"], primaryColor: "White",
  });
});

test.each(["unverified", "missing-brand", "explicit-review"])("does not auto-finalize %s", async (mode) => {
  const product = extraction();
  if (mode === "unverified") product.metadata.providerVerified = false;
  if (mode === "missing-brand") { product.metadata.brand = null; product.metadata.retailer = "shop.example"; }
  await createDraftItemFromProductLink({ uid: "fixture-user", prompt: "Import", extraction: product,
    ...(mode === "explicit-review" ? { draftState: "awaiting_confirmation", ingestionStatus: "awaiting_confirmation" } as const : {}),
  });
  expect(jest.mocked(addUserDocument).mock.calls[0][1].isDraft).toBe(true);
  expect(jest.mocked(addUserDocument).mock.calls[0][1].ingestionStatus).not.toBe("done");
});
