import { act, renderHook } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
const mockAuth: { currentUser: { uid: string } | null } = {
  currentUser: { uid: "a" },
};
const mockCall = jest.fn();
const mockSubscriptions: {
  path: string;
  callback: (snap: any) => void;
  stop: jest.Mock;
}[] = [];
jest.mock("./firebase", () => ({ app: {}, auth: mockAuth, db: {} }));
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ user: mockAuth.currentUser }),
}));
jest.mock("firebase/functions", () => ({
  getFunctions: () => ({}),
  httpsCallable: () => mockCall,
}));
jest.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...parts: string[]) => parts.join("/"),
  query: (path: string) => path,
  orderBy: jest.fn(),
  limit: jest.fn(),
  where: jest.fn(),
  onSnapshot: (path: string, callback: any) => {
    const stop = jest.fn();
    mockSubscriptions.push({ path, callback, stop });
    return stop;
  },
}));
import {
  clearFinancialSession,
  financialAction,
  recordAdditionalWear,
  useFinancialState,
} from "./wardrobeFinancial";
beforeEach(async () => {
  clearFinancialSession();
  mockAuth.currentUser = { uid: "a" };
  mockCall
    .mockReset()
    .mockResolvedValue({ data: { ok: true, complete: true } });
  mockSubscriptions.length = 0;
  await AsyncStorage.clear();
});
it("coalesces concurrent purchase requests for the same authenticated account", async () => {
  let finish: (v: any) => void = () => {};
  mockCall.mockReturnValue(new Promise((r) => (finish = r)));
  const a = financialAction({ op: "purchase", itemId: "jacket" }),
    b = financialAction({ op: "purchase", itemId: "jacket" });
  expect(mockCall).toHaveBeenCalledTimes(1);
  finish({ data: { ok: true } });
  await Promise.all([a, b]);
});
it("additional wear creates one receipt even before storage resolves", async () => {
  await Promise.all([
    recordAdditionalWear("a", ["jacket"], "2026-12-04"),
    recordAdditionalWear("a", ["jacket"], "2026-12-04"),
  ]);
  expect(mockCall).toHaveBeenCalledTimes(1);
  expect(mockCall.mock.calls[0][0]).toMatchObject({
    op: "wear",
    itemIds: ["jacket"],
  });
});
it("ambiguous failure reuses the receipt on the next attempt", async () => {
  mockCall.mockRejectedValueOnce(new Error("network"));
  await expect(
    recordAdditionalWear("a", ["jacket"], "2026-12-04"),
  ).rejects.toThrow("network");
  const key = mockCall.mock.calls[0][0].actionId;
  clearFinancialSession();
  await recordAdditionalWear("a", ["jacket"], "2026-12-04");
  expect(mockCall.mock.calls[1][0].actionId).toBe(key);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});
it("successful separate actions get distinct event identities", async () => {
  await recordAdditionalWear("a", ["jacket"], "2026-12-04");
  await recordAdditionalWear("a", ["jacket"], "2026-12-04");
  expect(mockCall.mock.calls[0][0].actionId).not.toBe(
    mockCall.mock.calls[1][0].actionId,
  );
});
it("rejects stale-account writes before making a request", async () => {
  mockAuth.currentUser = { uid: "b" };
  await expect(
    financialAction({ op: "settings", hideMoney: true }, "a"),
  ).rejects.toThrow("Sign in");
  expect(mockCall).not.toHaveBeenCalled();
});
it("discards responses arriving after account switch", async () => {
  let finish: (v: any) => void = () => {};
  mockCall.mockReturnValue(new Promise((r) => (finish = r)));
  const pending = financialAction({ op: "settings", hideMoney: true });
  mockAuth.currentUser = { uid: "b" };
  finish({ data: { ok: true } });
  await expect(pending).rejects.toThrow("Account changed");
});
it("clears listeners and private data when another account takes over", async () => {
  const h = renderHook(() => useFinancialState());
  const first = mockSubscriptions.find((s) => s.path === "users/a/purchases")!;
  await act(async () => {
    first.callback({
      size: 1,
      docs: [
        { id: "jacket", data: () => ({ ownerId: "a", amountMinor: 12000 }) },
      ],
    });
  });
  expect(h.result.current.purchases).toHaveLength(1);
  mockAuth.currentUser = { uid: "b" };
  h.rerender({});
  expect(h.result.current.purchases).toEqual([]);
  expect(first.stop).toHaveBeenCalled();
  await act(async () => {
    first.callback({
      size: 1,
      docs: [
        { id: "late", data: () => ({ ownerId: "a", amountMinor: 99999 }) },
      ],
    });
  });
  expect(h.result.current.purchases).toEqual([]);
  h.unmount();
  clearFinancialSession();
});
