import { cacheKey } from "./personalStaging";
import { Platform } from "react-native";
import { getFunctions, httpsCallable } from "firebase/functions";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import { app, auth } from "./firebase";

export type WishlistPushAdapter = {
  permission: () => Promise<boolean>;
  token: () => Promise<string>;
};
export async function optInWishlistPush(
  adapter: WishlistPushAdapter,
  register: (token: string) => Promise<void>,
): Promise<"enabled" | "denied"> {
  if (!(await adapter.permission())) return "denied";
  const token = await adapter.token();
  await register(token);
  return "enabled";
}
const deviceKey = cacheKey("aura.wishlist.push.device");
const optInKey = cacheKey("aura.wishlist.push.owner");
async function deviceId() {
  let value = await AsyncStorage.getItem(deviceKey);
  if (!value) {
    value = Crypto.randomUUID();
    await AsyncStorage.setItem(deviceKey, value);
  }
  return value;
}
export const wishlistPushAvailable = () =>
  process.env.EXPO_PUBLIC_WISHLIST_PUSH_ENABLED === "true";
export async function enableWishlistPush(requestPermission = true) {
  if (!wishlistPushAvailable())
    throw new Error(
      "Push delivery is not enabled yet. You can view shopping updates inside AURA.",
    );
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in first.");
  if (!requestPermission && (await AsyncStorage.getItem(optInKey)) !== uid)
    return "denied";
  const Notifications = await import("expo-notifications");
  return optInWishlistPush(
    {
      permission: async () => {
        if (Platform.OS === "android")
          await Notifications.setNotificationChannelAsync("shopping", {
            name: "Shopping updates",
            importance: Notifications.AndroidImportance.DEFAULT,
          });
        const existing = await Notifications.getPermissionsAsync();
        return (
          existing.granted ||
          (requestPermission &&
            (await Notifications.requestPermissionsAsync()).granted)
        );
      },
      token: async () => {
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ||
          Constants.easConfig?.projectId;
        if (!projectId) throw new Error("Push configuration is incomplete.");
        return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      },
    },
    async (token) => {
      const id = await deviceId();
      if (auth.currentUser?.uid !== uid)
        throw new Error("Your account changed.");
      await httpsCallable(
        getFunctions(app),
        "wishlistDevice",
      )({ op: "register", deviceId: id, token });
      await AsyncStorage.setItem(optInKey, uid);
    },
  );
}
export async function revokeWishlistPush() {
  if (!auth.currentUser) return;
  const id = await AsyncStorage.getItem(deviceKey);
  if (!id) return;
  await httpsCallable(
    getFunctions(app),
    "wishlistDevice",
  )({ op: "revoke", deviceId: id });
  await AsyncStorage.removeItem(optInKey);
}
export async function listenWishlistPush(onOpen: (id: string) => void) {
  if (!wishlistPushAvailable()) return () => undefined;
  const Notifications = await import("expo-notifications");
  const uid = auth.currentUser?.uid;
  const open = (data: Record<string, unknown>) => {
    const id = data.itemId;
    if (
      auth.currentUser?.uid === uid &&
      typeof id === "string" &&
      /^[a-f0-9]{40}$/.test(id)
    )
      onOpen(id);
  };
  if (uid) void enableWishlistPush(false).catch(() => undefined);
  const latest = await Notifications.getLastNotificationResponseAsync();
  if (latest) {
    open(latest.notification.request.content.data);
    await Notifications.clearLastNotificationResponseAsync();
  }
  const sub = Notifications.addNotificationResponseReceivedListener((r) =>
    open(r.notification.request.content.data),
  );
  const tokenSub = Notifications.addPushTokenListener(() => {
    if (auth.currentUser?.uid === uid)
      void enableWishlistPush(false).catch(() => undefined);
  });
  return () => {
    sub.remove();
    tokenSub.remove();
  };
}
