import { sharedWishlistTransaction } from "../shared/sharedWishlistTransaction";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onRequest } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { safeFetch } from "../shared/safeFetch";
import {
  assertActiveInTransaction,
  deletionRef,
} from "../shared/accountLifecycle";
import {
  DEFAULT_WISHLIST_MONITOR_POLICY,
  monitorPriority,
  canLeaseMonitor,
  monitorAfterAttempt,
  monitorBudgetAllows,
  type WishlistMonitorPolicy,
  type WishlistMonitorState,
} from "../../../shared/wishlistMonitoring";
import {
  normalizeWishlistIdentity,
  wishlistIdentityKey,
  wishlistMinor,
  type WishlistIdentity,
  type WishlistItem,
  type WishlistObservation,
} from "../../../shared/wishlist";
import {
  recordWishlistObservation,
  wishlistHash,
  wishlistHistoryRights,
} from "./wishlist";

const secret = process.env.WISHLIST_WEBHOOK_ENABLED === "true" ? defineSecret("CHANNEL3_WEBHOOK_SECRET") : undefined;
const apiKey = process.env.WISHLIST_MONITORING_ENABLED === "true" ? defineSecret("CHANNEL3_API_KEY") : undefined;
function bounded(name: string, fallback: number, min: number, max: number) {
  const n = Number(process.env[name] ?? fallback);
  return Number.isSafeInteger(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
export function wishlistMonitorPolicy(): WishlistMonitorPolicy {
  return {
    ...DEFAULT_WISHLIST_MONITOR_POLICY,
    enabled: process.env.WISHLIST_MONITORING_ENABLED === "true",
    retentionAllowed: wishlistHistoryRights(),
    emergencyStop: process.env.WISHLIST_EMERGENCY_STOP === "true",
    concurrency: bounded("WISHLIST_CONCURRENCY", 2, 1, 4),
    batchSize: bounded("WISHLIST_BATCH_SIZE", 20, 1, 50),
    dailyRequests: Math.min(
      bounded("WISHLIST_DAILY_REQUEST_LIMIT", 100, 0, 10000),
      bounded("CHANNEL3_DAILY_REQUEST_LIMIT", 100, 0, 10000),
    ),
    requestsPerMinute: Math.min(
      bounded("WISHLIST_REQUESTS_PER_MINUTE", 20, 0, 100),
      bounded("CHANNEL3_REQUESTS_PER_MINUTE", 20, 0, 100),
    ),
    dailyCredits: bounded("WISHLIST_DAILY_CREDIT_LIMIT", 0, 0, 100),
    monthlyCredits: bounded("WISHLIST_MONTHLY_CREDIT_LIMIT", 0, 0, 1000),
    activeMs: bounded("WISHLIST_ACTIVE_REFRESH_HOURS", 24, 6, 168) * 3600000,
    inactiveMs:
      bounded("WISHLIST_INACTIVE_REFRESH_HOURS", 168, 24, 720) * 3600000,
  };
}
export function verifyWishlistWebhook(
  raw: Buffer,
  headers: Record<string, string | undefined>,
  signingSecret: string,
  now = Date.now(),
): boolean {
  const id = headers["svix-id"],
    timestamp = headers["svix-timestamp"],
    signatures = headers["svix-signature"];
  if (
    !id ||
    !timestamp ||
    !signatures ||
    !/^\d+$/.test(timestamp) ||
    Math.abs(now - Number(timestamp) * 1000) > 300000 ||
    raw.length > 256000 ||
    !/^whsec_[A-Za-z0-9+/=]+$/.test(signingSecret)
  )
    return false;
  const expected = createHmac(
    "sha256",
    Buffer.from(signingSecret.slice(6), "base64"),
  )
    .update(`${id}.${timestamp}.`)
    .update(raw)
    .digest();
  return signatures.split(" ").some((s) => {
    const [version, encoded] = s.split(",");
    if (version !== "v1" || !encoded) return false;
    const candidate = Buffer.from(encoded, "base64");
    return (
      candidate.length === expected.length &&
      timingSafeEqual(candidate, expected)
    );
  });
}
/** Webhook availability is only a hint: another size can have caused the event. */
export async function queueWishlistWebhook(
  body: unknown,
  deliveryId: string,
  now = Date.now(),
) {
  const b = body as {
    id?: string;
    type?: string;
    timestamp?: string;
    data?: { subscription_id?: string };
  };
  if (
    !b ||
    typeof b.id !== "string" ||
    !/^[a-zA-Z0-9_-]{1,160}$/.test(b.id) ||
    !deliveryId ||
    deliveryId.length > 160 ||
    ![
      "offer.price.changed",
      "offer.availability.changed",
      "offer.created",
      "offer.deleted",
    ].includes(b.type || "") ||
    typeof b.data?.subscription_id !== "string"
  )
    return false;
  const db = getFirestore();
  const subscription = await db
    .doc(
      `wishlistProviderSubscriptions/${wishlistHash(b.data.subscription_id)}`,
    )
    .get();
  const key = subscription.data()?.monitorKey;
  if (typeof key !== "string" || !/^[a-f0-9]{40}$/.test(key)) return false;
  const receipt = db.doc(`wishlistWebhookReceipts/${wishlistHash(b.id)}`),
    monitor = db.doc(`wishlistMonitors/${key}`);
  return sharedWishlistTransaction(async (tx) => {
    const [seen, existing] = await tx.getAll(receipt, monitor);
    if (seen.exists || !existing.exists) return false;
    tx.create(receipt, { expiresAt: Timestamp.fromMillis(now + 7 * 86400000) });
    tx.update(monitor, { nextAt: now });
    return true;
  });
}

type PendingFanout = {
  observation: WishlistObservation | null;
  checkedAt: number;
  status: "verified" | "unverified" | "missing";
  cursor: string | null;
  priority: number;
};
const FANOUT_PAGE_SIZE = 200;
async function reserveLease(
  key: string,
  owner: string,
  policy: WishlistMonitorPolicy,
  now: number,
): Promise<{
  identity: WishlistIdentity;
  state: WishlistMonitorState;
  pending: PendingFanout | null;
} | null> {
  const db = getFirestore(),
    monitor = db.doc(`wishlistMonitors/${key}`),
    day = new Date(now).toISOString().slice(0, 10),
    month = day.slice(0, 7);
  return sharedWishlistTransaction(async (tx) => {
    const daily = db.doc(`providerUsage/channel3-${day}`),
      monthly = db.doc(`providerUsage/channel3-month-${month}`),
      controls = db.doc("serviceControls/wishlist");
    const [m, d, mo, c] = await tx.getAll(monitor, daily, monthly, controls);
    const state = m.data() as WishlistMonitorState | undefined;
    if (
      !state ||
      c.data()?.disabled === true ||
      !canLeaseMonitor(state, policy, now)
    )
      return null;
    const identity = normalizeWishlistIdentity(m.get("identity"));
    const pending = (m.get("pendingFanout") || null) as PendingFanout | null;
    const usage = d.data() || {},
      monthUsage = mo.data() || {},
      minute = Math.floor(now / 60000);
    const second = Math.floor(now / 1000);
    if (
      !pending &&
      usage.second === second &&
      Number(usage.secondRequests || 0) >= 10
    )
      return null;
    const creditsToday =
      Number(usage.lookupRequests || 0) +
      Number(usage.searchRequests || 0) +
      Number(usage.visualRequests || 0);
    if (
      !pending &&
      !monitorBudgetAllows(
        {
          requestsToday: Number(usage.requests || 0),
          requestsThisMinute:
            usage.minute === minute ? Number(usage.minuteRequests || 0) : 0,
          creditsToday: 0,
          creditsMonth: 0,
          requestCredits: 0,
        },
        policy,
      )
    )
      return null;
    // Free details never turn into search/lookup. Record requests separately from paid credits.
    if (!pending) {
      tx.set(daily, {
        ...usage,
        lookupRequests: Number(usage.lookupRequests || 0),
        catalogRequests: Number(usage.catalogRequests || 0),
        searchRequests: Number(usage.searchRequests || 0),
        visualRequests: Number(usage.visualRequests || 0),
        second,
        secondRequests:
          (usage.second === second ? Number(usage.secondRequests || 0) : 0) + 1,
        requests: Number(usage.requests || 0) + 1,
        detailRequests: Number(usage.detailRequests || 0) + 1,
        wishlistRequests: Number(usage.wishlistRequests || 0) + 1,
        minute,
        minuteRequests:
          (usage.minute === minute ? Number(usage.minuteRequests || 0) : 0) + 1,
      });
      tx.set(monthly, {
        ...monthUsage,
        wishlistRequests: Number(monthUsage.wishlistRequests || 0) + 1,
        wishlistCredits: Number(monthUsage.wishlistCredits || 0),
        observedProviderCreditsToday: creditsToday,
      });
    }
    tx.update(monitor, { leaseOwner: owner, leaseUntil: now + policy.leaseMs });
    return {
      identity,
      pending,
      state: { ...state, leaseOwner: owner, leaseUntil: now + policy.leaseMs },
    };
  });
}
function object(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}
/** A fresh provider listing is not proof of a fresh merchant check. Keep it listed. */
export function wishlistProviderObservation(
  raw: unknown,
  identity: WishlistIdentity,
  now = Date.now(),
): WishlistObservation | null {
  const p = object(raw),
    variants = object(p.variants),
    selected = Array.isArray(variants.selected)
      ? variants.selected.map(object)
      : [];
  if (
    p.id !== identity.productId ||
    !identity.selection.every((s) =>
      selected.some(
        (o) =>
          String(o.name).toLowerCase() === s.name &&
          String(o.label).toLowerCase() === s.label,
      ),
    )
  )
    return null;
  const offer = (Array.isArray(p.offers) ? p.offers : [])
    .map(object)
    .find(
      (o) =>
        String(o.domain).toLowerCase() === identity.merchant &&
        object(o.price).currency === identity.currency,
    );
  if (!offer) return null;
  const price = object(offer.price);
  const at = now;
  const stock =
    offer.availability === "InStock"
      ? "available"
      : offer.availability === "OutOfStock"
        ? "out_of_stock"
        : "unknown";
  return {
    id: wishlistHash(`${wishlistIdentityKey(identity)}:${at}`),
    identityKey: wishlistIdentityKey(identity),
    at,
    priceMinor: wishlistMinor(price.price, identity.currency),
    currency: identity.currency,
    stock,
    sizeStock: "unknown",
    selectedSize:
      identity.selection.find((s) => s.name === "size")?.label || null,
    reliability: "listed",
    source: "provider",
  };
}
async function fetchWishlistDetail(identity: WishlistIdentity, now: number) {
  if (
    identity.provider !== "channel3" ||
    !/^[a-zA-Z0-9_-]{1,120}$/.test(identity.productId)
  )
    throw new Error("missing");
  const params = new URLSearchParams({
    country: identity.country,
    currency: identity.currency,
    language: "en",
    website_ids: identity.merchant,
  });
  for (const option of identity.selection)
    params.set(`option_${option.name}`, option.label);
  const key = process.env.CHANNEL3_API_KEY?.trim();
  if (!key) throw new Error("unauthorized");
  const response = await safeFetch(
    `https://api.trychannel3.com/v1/products/${encodeURIComponent(identity.productId)}?${params}`,
    {
      method: "GET",
      headers: { "x-api-key": key },
      timeoutMs: 8000,
      maxRedirects: 0,
      expectedKind: "jsonrpc",
    },
  );
  if (!response.ok)
    throw new Error(
      response.status === 429
        ? "quota"
        : [401, 402, 403].includes(response.status)
          ? "unauthorized"
          : response.status === 404
            ? "missing"
            : "timeout",
    );
  return wishlistProviderObservation(JSON.parse(response.text), identity, now);
}
export async function runWishlistMonitorBatch(
  hooks: {
    now?: number;
    policy?: WishlistMonitorPolicy;
    refresh?: (
      identity: WishlistIdentity,
      now: number,
    ) => Promise<WishlistObservation | null>;
  } = {},
) {
  const now = hooks.now || Date.now(),
    policy = hooks.policy || wishlistMonitorPolicy(),
    db = getFirestore();
  if (!policy.enabled || !policy.retentionAllowed || policy.emergencyStop)
    return { requests: 0, observations: 0 };
  const rows = await db
    .collection("wishlistMonitors")
    .where("nextAt", "<=", now)
    .orderBy("nextAt")
    .limit(policy.batchSize)
    .get();
  const monitors = rows.docs.sort(
    (a, b) => Number(b.get("priority") || 0) - Number(a.get("priority") || 0),
  );
  let requests = 0,
    observations = 0;
  for (let start = 0; start < monitors.length; start += policy.concurrency)
    await Promise.all(
      monitors.slice(start, start + policy.concurrency).map(async (row) => {
        // Only one page is processed per shared product in a batch. The durable cursor
        // continues fanout without another provider request, including after a retry.
        if (
          !row.get("pendingFanout") &&
          (await row.ref.collection("subscribers").limit(1).get()).empty
        ) {
          await sharedWishlistTransaction(async (tx) => {
            const latest = await tx.get(row.ref);
            if (latest.exists && Number(latest.get("leaseUntil") || 0) <= now)
              tx.update(row.ref, { nextAt: now + policy.inactiveMs });
          });
          return;
        }
        const owner = randomUUID(),
          lease = await reserveLease(row.id, owner, policy, now);
        if (!lease) return;
        let pending = lease.pending;
        try {
          if (!pending) {
            const anySubscriber = await row.ref
              .collection("subscribers")
              .limit(1)
              .get();
            if (anySubscriber.empty) {
              await sharedWishlistTransaction(async (tx) => {
                const latest = await tx.get(row.ref);
                if (latest.get("leaseOwner") === owner)
                  tx.update(row.ref, {
                    leaseOwner: null,
                    leaseUntil: 0,
                    priority: 0,
                    nextAt: now + policy.inactiveMs,
                  });
              });
              return;
            }
            requests++;
            const observation = await (hooks.refresh || fetchWishlistDetail)(
              lease.identity,
              now,
            );
            pending = {
              observation:
                observation?.reliability === "verified" ? observation : null,
              checkedAt: now,
              status:
                observation?.reliability === "verified"
                  ? "verified"
                  : observation
                    ? "unverified"
                    : "missing",
              cursor: null,
              priority: 0,
            };
            const captured = pending;
            const retained = await sharedWishlistTransaction(async (tx) => {
              const latest = await tx.get(row.ref);
              if (latest.get("leaseOwner") !== owner) return false;
              tx.update(row.ref, { pendingFanout: captured });
              return true;
            });
            if (!retained) return;
          }
          let query = row.ref
            .collection("subscribers")
            .orderBy("__name__")
            .limit(FANOUT_PAGE_SIZE + 1);
          if (pending.cursor) query = query.startAfter(pending.cursor);
          const subscribers = await query.get(),
            page = subscribers.docs.slice(0, FANOUT_PAGE_SIZE);
          let priority = pending.priority;
          for (const sub of page) {
            const { ownerId, itemId } = sub.data();
            if (
              typeof ownerId !== "string" ||
              typeof itemId !== "string" ||
              ownerId.includes("/") ||
              itemId.includes("/")
            ) {
              await sub.ref.delete();
              continue;
            }
            if ((await deletionRef(ownerId).get()).exists) {
              await sub.ref.delete();
              continue;
            }
            const ref = db.doc(`users/${ownerId}/wishlist/${itemId}`),
              item = (await ref.get()).data() as WishlistItem | undefined;
            if (
              !item ||
              item.status !== "saved" ||
              !item.alerts.enabled ||
              item.identityKey !== wishlistIdentityKey(lease.identity)
            ) {
              await sub.ref.delete();
              continue;
            }
            priority = Math.max(priority, monitorPriority(item, now), 1);
            if (pending.observation) {
              await recordWishlistObservation(
                ownerId,
                itemId,
                pending.observation,
                now,
              );
              observations++;
            } else
              await db.runTransaction(async (tx) => {
                await assertActiveInTransaction(tx, ownerId, false);
                const latest = await tx.get(ref);
                if (latest.exists && latest.get("status") === "saved")
                  tx.update(ref, {
                    lastCheckedAt: pending!.checkedAt,
                    lastCheckStatus: pending!.status,
                  });
              });
          }
          const more = subscribers.size > FANOUT_PAGE_SIZE;
          const continuation = more
            ? { ...pending, cursor: page.at(-1)!.id, priority }
            : null;
          await sharedWishlistTransaction(async (tx) => {
            const latest = await tx.get(row.ref);
            if (latest.get("leaseOwner") !== owner) return;
            tx.update(row.ref, {
              ...monitorAfterAttempt(
                { ...lease.state, priority: Math.max(priority, 1) },
                policy,
                now,
                "ok",
              ),
              pendingFanout: continuation,
              ...(more ? { nextAt: now } : {}),
            });
          });
        } catch (error) {
          const kind = error instanceof Error ? error.message : "timeout";
          const result = ["quota", "unauthorized", "missing"].includes(kind)
            ? (kind as "quota" | "unauthorized" | "missing")
            : "timeout";
          await sharedWishlistTransaction(async (tx) => {
            const latest = await tx.get(row.ref);
            if (latest.get("leaseOwner") === owner)
              tx.update(
                row.ref,
                monitorAfterAttempt(lease.state, policy, now, result),
              );
          });
        }
      }),
    );
  return { requests, observations };
}

// No recurring resource or webhook endpoint is registered by default.
export const scheduledWishlistMonitoring =
  process.env.WISHLIST_SCHEDULE_ENABLED === "true"
    ? onSchedule(
        {
          schedule: "every 5 minutes",
          timeoutSeconds: 300,
          maxInstances: 1,
          concurrency: 1,
          secrets: apiKey ? [apiKey] : [],
        },
        async () => {
          await runWishlistMonitorBatch();
        },
      )
    : undefined;
export const channel3WishlistWebhook =
  secret
    ? onRequest({ timeoutSeconds: 15, secrets: [secret] }, async (req, res) => {
        if (
          req.method !== "POST" ||
          !verifyWishlistWebhook(
            req.rawBody,
            {
              "svix-id": req.get("svix-id"),
              "svix-timestamp": req.get("svix-timestamp"),
              "svix-signature": req.get("svix-signature"),
            },
            secret.value(),
          )
        ) {
          res.status(401).end();
          return;
        }
        await queueWishlistWebhook(req.body, req.get("svix-id")!);
        res.status(204).end();
      })
    : undefined;
