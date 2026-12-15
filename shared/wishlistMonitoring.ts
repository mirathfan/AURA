import type { WishlistItem } from "./wishlist";

export type WishlistMonitorPolicy = {
  enabled: boolean;
  retentionAllowed: boolean;
  emergencyStop: boolean;
  concurrency: number;
  batchSize: number;
  dailyRequests: number;
  requestsPerMinute: number;
  dailyCredits: number;
  monthlyCredits: number;
  maxRetries: number;
  activeMs: number;
  inactiveMs: number;
  leaseMs: number;
};
export const DEFAULT_WISHLIST_MONITOR_POLICY: WishlistMonitorPolicy = {
  enabled: false,
  retentionAllowed: false,
  emergencyStop: false,
  concurrency: 2,
  batchSize: 20,
  dailyRequests: 100,
  requestsPerMinute: 20,
  dailyCredits: 0,
  monthlyCredits: 0,
  maxRetries: 3,
  activeMs: 86400000,
  inactiveMs: 7 * 86400000,
  leaseMs: 90000,
};
export type WishlistMonitorState = {
  key: string;
  nextAt: number;
  leaseUntil: number;
  leaseOwner: string | null;
  failures: number;
  circuitUntil: number;
  lastSuccess: number | null;
  priority: number;
};
export function monitorPriority(item: WishlistItem, now: number): number {
  if (
    item.status !== "saved" ||
    !item.alerts.enabled ||
    item.alerts.snoozedUntil > now
  )
    return 0;
  const score =
    (item.alerts.target && item.targetMinor !== null ? 40 : 0) +
    (item.alerts.restock || item.alerts.sizeRestock ? 25 : 0) +
    (now - item.updatedAt < 7 * 86400000 ? 10 : 1) +
    (item.targetMinor &&
    item.latest?.priceMinor &&
    item.latest.priceMinor <= item.targetMinor * 1.1
      ? 15
      : 0);
  return now - item.updatedAt > 30 * 86400000 ? Math.min(score, 24) : score;
}
export function canLeaseMonitor(
  state: WishlistMonitorState,
  policy: WishlistMonitorPolicy,
  now: number,
): boolean {
  return (
    policy.enabled &&
    policy.retentionAllowed &&
    !policy.emergencyStop &&
    state.priority > 0 &&
    state.nextAt <= now &&
    state.leaseUntil <= now &&
    state.circuitUntil <= now
  );
}
export function monitorAfterAttempt(
  state: WishlistMonitorState,
  policy: WishlistMonitorPolicy,
  now: number,
  result: "ok" | "timeout" | "quota" | "unauthorized" | "missing",
): WishlistMonitorState {
  if (result === "ok")
    return {
      ...state,
      failures: 0,
      leaseUntil: 0,
      leaseOwner: null,
      lastSuccess: now,
      nextAt:
        now + (state.priority >= 25 ? policy.activeMs : policy.inactiveMs),
      circuitUntil: 0,
    };
  const failures = state.failures + 1;
  const circuit =
    result === "unauthorized" ||
    result === "quota" ||
    failures >= policy.maxRetries;
  const delay =
    result === "missing"
      ? policy.inactiveMs
      : Math.min(3600000, 5000 * 2 ** Math.min(failures - 1, 10));
  return {
    ...state,
    failures,
    leaseUntil: 0,
    leaseOwner: null,
    nextAt: now + delay,
    circuitUntil: circuit ? now + 86400000 : 0,
  };
}
export function monitorBudgetAllows(
  input: {
    requestsToday: number;
    requestsThisMinute: number;
    creditsToday: number;
    creditsMonth: number;
    requestCredits: number;
  },
  policy: WishlistMonitorPolicy,
): boolean {
  return (
    Object.values(input).every((n) => Number.isSafeInteger(n) && n >= 0) &&
    input.requestsToday < policy.dailyRequests &&
    input.requestsThisMinute < policy.requestsPerMinute &&
    input.creditsToday + input.requestCredits <= policy.dailyCredits &&
    input.creditsMonth + input.requestCredits <= policy.monthlyCredits
  );
}
export function monitoringForecast(
  users: number,
  perUser: number,
  overlap: number,
  checksPerDay: number,
) {
  const uniqueProducts = Math.ceil(users * perUser * (1 - overlap));
  const requestsDaily = Math.ceil(uniqueProducts * checksPerDay);
  return {
    users,
    perUser,
    overlap,
    checksPerDay,
    uniqueProducts,
    requestsDaily,
    requestsMonthly: requestsDaily * 30,
    detailCredits: 0,
    detailProviderDollars: 0,
    exceedsDefaultDailyQuota: requestsDaily > 10000,
  };
}
