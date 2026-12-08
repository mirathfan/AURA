import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "./firebase";
import * as Notifications from "expo-notifications";
import { enableWishlistPush, optInWishlistPush } from "./wishlistPush";
jest.mock("expo-constants", () => ({
  expoConfig: { extra: { eas: { projectId: "fixture-project" } } },
}));
jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: false })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: false })),
  getExpoPushTokenAsync: jest.fn(),
}));
jest.mock("./firebase", () => ({ app: {}, auth: { currentUser: null } }));
jest.mock("firebase/functions", () => ({
  getFunctions: jest.fn(),
  httpsCallable: jest.fn(),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "fixture-device" }));

test("permission denied never obtains a device token or registers", async () => {
  const token = jest.fn(),
    register = jest.fn();
  expect(
    await optInWishlistPush({ permission: async () => false, token }, register),
  ).toBe("denied");
  expect(token).not.toHaveBeenCalled();
  expect(register).not.toHaveBeenCalled();
});
test("explicit permission opt-in registers once", async () => {
  const register = jest.fn();
  expect(
    await optInWishlistPush(
      { permission: async () => true, token: async () => "mock:device" },
      register,
    ),
  ).toBe("enabled");
  expect(register).toHaveBeenCalledTimes(1);
});
test("failed registration is retryable, not reported as enabled", async () => {
  await expect(
    optInWishlistPush(
      { permission: async () => true, token: async () => "mock:device" },
      async () => {
        throw new Error("offline");
      },
    ),
  ).rejects.toThrow("offline");
});

test("token refresh never requests permission again", async () => {
  process.env.EXPO_PUBLIC_WISHLIST_PUSH_ENABLED = "true";
  (auth as any).currentUser = { uid: "fixture-owner" };
  await AsyncStorage.setItem("aura.wishlist.push.owner", "fixture-owner");
  try {
    expect(await enableWishlistPush(false)).toBe("denied");
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
  } finally {
    delete process.env.EXPO_PUBLIC_WISHLIST_PUSH_ENABLED;
    await AsyncStorage.removeItem("aura.wishlist.push.owner");
    (auth as any).currentUser = null;
  }
});
