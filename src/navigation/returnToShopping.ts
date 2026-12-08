import { router } from "expo-router";

/** Return from shopping overlays to the existing Home screen. */
export function returnToShopping() {
  router.dismissTo("/(tabs)");
}
