import { act, renderHook } from "@testing-library/react-native";
import { auth } from "./firebase";
import { useAuth } from "../hooks/useAuth";
import { onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  clearWishlistSession,
  savedWishlistProduct,
  savedWishlistReference,
  useWishlist,
  wishlistAction,
  wishlistProductIdentity,
} from "./wishlist";
import {
  createWishlistItem,
  wishlistStorefrontCountry,
} from "../../shared/wishlist";
import type { ProductOption } from "../../shared/shoppingProducts";

jest.mock("../hooks/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("./firebase", () => ({
  app: {},
  db: {},
  auth: { currentUser: { uid: "first" } },
}));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn((...args) => args),
  query: jest.fn((...args) => args),
  limit: jest.fn(),
  orderBy: jest.fn(),
  where: jest.fn(),
  onSnapshot: jest.fn(),
}));
jest.mock("firebase/functions", () => ({
  getFunctions: jest.fn(),
  httpsCallable: jest.fn(),
}));
const product: ProductOption = {
  id: "channel3-fixture",
  providerProductId: "fixture",
  sourceProvider: "channel3",
  title: "Fixture",
  brand: "Fixture",
  merchant: "merchant.example",
  productUrl: "https://merchant.example/us/jacket",
  imageUrl: "",
  source: "live",
  tier: "mid",
  affiliateEligible: false,
  country: "US",
  currency: "USD",
  selectedOptions: [{ name: "size", label: "L" }],
};
beforeEach(() => {
  clearWishlistSession();
  (auth as any).currentUser = { uid: "first" };
  (useAuth as jest.Mock).mockImplementation(() => ({ user: auth.currentUser }));
  (httpsCallable as jest.Mock).mockReturnValue(
    jest.fn(async () => ({ data: { complete: true } })),
  );
  (onSnapshot as jest.Mock).mockReset().mockReturnValue(jest.fn());
});
test("save state preserves exact variant across product and stable reference", () => {
  const item = createWishlistItem({
    id: "one",
    ownerId: "first",
    identity: wishlistProductIdentity(product),
    surfaceProductId: product.id,
    now: 0,
  });
  expect(
    savedWishlistProduct([item], {
      ...product,
      selectedOptions: [{ name: "SIZE", label: "l" }],
    }),
  ).toBe(item);
  expect(
    savedWishlistReference([item], {
      provider: "channel3",
      productId: "fixture",
      merchant: "merchant.example",
      country: "US",
      currency: "USD",
      selectedOptions: [{ name: "Size", label: "L" }],
    }),
  ).toBe(item);
  expect(
    savedWishlistProduct([item], {
      ...product,
      selectedOptions: [{ name: "size", label: "M" }],
    }),
  ).toBeUndefined();
  expect(
    savedWishlistProduct([item], { ...product, country: "GB" }),
  ).toBeUndefined();
});
test("manual link bookmark is not misidentified as SerpApi", () =>
  expect(
    wishlistProductIdentity({
      ...product,
      id: "bookmark-fixture",
      sourceProvider: undefined,
      providerProductId: undefined,
    }).provider,
  ).toBe("bookmark"));
test.each([
  ["https://merchant.example/us/en/item", "US"],
  ["https://merchant.example/en-gb/item", "GB"],
  ["https://us.merchant.example/item", "US"],
  ["https://merchant.example/item", "ZZ"],
])("storefront is explicit in %s", (url, country) =>
  expect(wishlistStorefrontCountry(url)).toBe(country),
);
test("duplicate in-flight actions share one callable", async () => {
  let finish!: (value: any) => void;
  const call = jest.fn(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  (httpsCallable as jest.Mock).mockReturnValue(call);
  const a = wishlistAction({
      op: "save",
      identity: wishlistProductIdentity(product),
    }),
    b = wishlistAction({
      op: "save",
      identity: wishlistProductIdentity(product),
    });
  expect(call).toHaveBeenCalledTimes(1);
  finish({ data: { ok: true } });
  await expect(Promise.all([a, b])).resolves.toEqual([
    { ok: true },
    { ok: true },
  ]);
});
test("late old-account snapshots and asynchronous cleanup cannot overwrite a new account", async () => {
  const { result, rerender, unmount } = renderHook(() => useWishlist());
  const firstCallback = (onSnapshot as jest.Mock).mock.calls[0][1];
  const item = createWishlistItem({
    id: "one",
    ownerId: "first",
    identity: wishlistProductIdentity(product),
    surfaceProductId: product.id,
    now: 0,
  });
  act(() =>
    firstCallback({ size: 1, docs: [{ id: "one", data: () => item }] }),
  );
  expect(result.current.items).toHaveLength(1);
  (auth as any).currentUser = { uid: "second" };
  rerender({});
  expect(result.current.items).toEqual([]);
  act(() => {
    firstCallback({ size: 1, docs: [{ id: "one", data: () => item }] });
    clearWishlistSession("first");
  });
  expect(result.current.uid).toBe("second");
  expect(result.current.items).toEqual([]);
  unmount();
});
