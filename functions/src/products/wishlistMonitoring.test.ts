import { createHmac } from "node:crypto";
import {
  verifyWishlistWebhook,
  wishlistProviderObservation,
} from "./wishlistMonitoring";
import { wishlistPushEligible } from "./wishlistNotifications";
import {
  createWishlistItem,
  normalizeWishlistIdentity,
  type WishlistEvent,
} from "../../../shared/wishlist";
const now = 1796472000000,
  secret = `whsec_${Buffer.from("fixture-signing-key").toString("base64")}`;
const identity = normalizeWishlistIdentity({
  provider: "channel3",
  productId: "fixture",
  merchant: "merchant.example",
  country: "US",
  currency: "USD",
  selection: [{ name: "size", label: "l" }],
});
const raw = Buffer.from(
  JSON.stringify({ id: "event-1", type: "offer.price.changed" }),
);
function headers(at = now) {
  const timestamp = String(at / 1000),
    signature = createHmac("sha256", Buffer.from(secret.slice(6), "base64"))
      .update(`event-1.${timestamp}.`)
      .update(raw)
      .digest("base64");
  return {
    "svix-id": "event-1",
    "svix-timestamp": timestamp,
    "svix-signature": `v1,${signature}`,
  };
}
describe("authenticated hints never become stock proof", () => {
  test("accepts signed raw body", () =>
    expect(verifyWishlistWebhook(raw, headers(), secret, now)).toBe(true));
  test("rejects tampered body", () =>
    expect(
      verifyWishlistWebhook(Buffer.from("{}"), headers(), secret, now),
    ).toBe(false));
  test("rejects expired delivery", () =>
    expect(verifyWishlistWebhook(raw, headers(now - 600000), secret, now)).toBe(
      false,
    ));
  test("rejects future delivery", () =>
    expect(verifyWishlistWebhook(raw, headers(now + 600000), secret, now)).toBe(
      false,
    ));
  test("rejects missing signing secret", () =>
    expect(verifyWishlistWebhook(raw, headers(), "", now)).toBe(false));
  test("accepts rotation signature list", () =>
    expect(
      verifyWishlistWebhook(
        raw,
        {
          ...headers(),
          "svix-signature": `v1,bad ${headers()["svix-signature"]}`,
        },
        secret,
        now,
      ),
    ).toBe(true));
  test("provider refresh is still listed, with selected-size unknown", () => {
    const o = wishlistProviderObservation(
      {
        id: "fixture",
        variants: { selected: [{ name: "Size", label: "L" }] },
        offers: [
          {
            domain: "merchant.example",
            price: { price: 79, currency: "USD" },
            availability: "InStock",
          },
        ],
      },
      identity,
      now,
    );
    expect(o).toMatchObject({
      reliability: "listed",
      source: "provider",
      priceMinor: 7900,
      sizeStock: "unknown",
    });
  });
  test("another size's stock is ignored", () =>
    expect(
      wishlistProviderObservation(
        {
          id: "fixture",
          variants: { selected: [{ name: "Size", label: "M" }] },
        },
        identity,
        now,
      ),
    ).toBeNull());
  test("missing product not sold out", () =>
    expect(wishlistProviderObservation({}, identity, now)).toBeNull());
});
describe("mock notification eligibility", () => {
  const item = createWishlistItem({
    id: "one",
    ownerId: "owner",
    identity,
    surfaceProductId: "one",
    now,
    permitted: true,
  });
  item.alerts.enabled = true;
  item.alerts.target = true;
  const event: WishlistEvent = {
    id: "event",
    itemId: "one",
    type: "target",
    at: now,
    observationId: "observation",
    previousMinor: 11900,
    currentMinor: 7900,
    currency: "USD",
    size: "l",
    read: false,
    delivery: "pending",
  };
  item.targetMinor = 8000;
  item.latest = {
    id: "observation",
    identityKey: item.identityKey,
    at: now,
    priceMinor: 7900,
    currency: "USD",
    stock: "unknown",
    sizeStock: "unknown",
    selectedSize: "l",
    reliability: "verified",
    source: "fixture",
  };
  test("changed target cancels a queued target alert", () =>
    expect(
      wishlistPushEligible(
        { ...item, targetMinor: 7000 },
        event,
        settings,
        device,
        "owner",
        now,
      ),
    ).toBe(false));
  test("changed verified price suppresses an outdated notification", () =>
    expect(
      wishlistPushEligible(
        { ...item, latest: { ...item.latest!, priceMinor: 9900 } },
        event,
        settings,
        device,
        "owner",
        now,
      ),
    ).toBe(false));
  const settings = { shoppingEnabled: true, shoppingPush: true };
  const device = { ownerId: "owner", active: true, expiresAt: now + 60000 };
  test("opted-in current device eligible", () =>
    expect(
      wishlistPushEligible(item, event, settings, device, "owner", now),
    ).toBe(true));
  test.each([
    { active: false },
    { expiresAt: now - 1 },
    { ownerId: "another" },
  ])("logged out, expired or foreign device rejected %j", (patch) =>
    expect(
      wishlistPushEligible(
        item,
        event,
        settings,
        { ...device, ...patch },
        "owner",
        now,
      ),
    ).toBe(false),
  );
  test("retry after delivery suppressed", () =>
    expect(
      wishlistPushEligible(
        item,
        { ...event, delivery: "mocked" },
        settings,
        device,
        "owner",
        now,
      ),
    ).toBe(false));
  test("individual alert cancellation suppresses queued delivery", () =>
    expect(
      wishlistPushEligible(
        { ...item, alerts: { ...item.alerts, target: false } },
        event,
        settings,
        device,
        "owner",
        now,
      ),
    ).toBe(false));
  test("removed item suppressed", () =>
    expect(
      wishlistPushEligible(
        { ...item, status: "removed" },
        event,
        settings,
        device,
        "owner",
        now,
      ),
    ).toBe(false));
  test("global unsubscribe suppressed", () =>
    expect(
      wishlistPushEligible(
        item,
        event,
        { ...settings, shoppingEnabled: false },
        device,
        "owner",
        now,
      ),
    ).toBe(false));
  test("per-type unsubscribe suppressed", () =>
    expect(
      wishlistPushEligible(
        item,
        event,
        { ...settings, shoppingTargets: false },
        device,
        "owner",
        now,
      ),
    ).toBe(false));
  test("stale event suppressed", () =>
    expect(
      wishlistPushEligible(
        item,
        event,
        settings,
        { ...device, expiresAt: now + 3600000 },
        "owner",
        now + 1800000,
      ),
    ).toBe(false));
  test("snoozed item suppressed", () =>
    expect(
      wishlistPushEligible(
        { ...item, alerts: { ...item.alerts, snoozedUntil: now + 1 } },
        event,
        settings,
        device,
        "owner",
        now,
      ),
    ).toBe(false));
});
