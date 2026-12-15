import { AI_CONSENT_MESSAGE, AI_CONSENT_REQUIRED } from "../../shared/aiConsent";

const RATE_LIMIT_ERROR_CODE = "functions/resource-exhausted";

export function isRateLimitError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === RATE_LIMIT_ERROR_CODE
  );
}

function quotaMessage(error: unknown): string {
  const { retryAt, window } = (error as { details?: { retryAt?: unknown; window?: unknown } }).details ?? {};
  const daily = window === "day";
  const now = Date.now();
  if (typeof retryAt !== "number" || !Number.isSafeInteger(retryAt) ||
      retryAt <= now || retryAt - now > 86_400_000) {
    return daily ? "You’ve reached the daily limit. Please try again later." :
      "You're going a bit fast — please wait a moment and try again.";
  }
  const seconds = Math.ceil((retryAt - now) / 1000);
  if (!daily && seconds <= 60) {
    return `You’ve reached the short-term limit. Try again in ${seconds} second${seconds === 1 ? "" : "s"}.`;
  }
  const reset = new Date(retryAt).toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
  return `You’ve reached the ${daily ? "daily " : ""}limit. Try again after ${reset}.`;
}

// Chat persists this message. Only render known codes and bounded reset metadata.
export function serviceNotice(error: unknown): string | undefined {
  const e = error as { code?: unknown; details?: { code?: unknown } };
  if (e?.code === AI_CONSENT_REQUIRED || e?.details?.code === AI_CONSENT_REQUIRED) return AI_CONSENT_MESSAGE;
  if (e?.details?.code === "AI_MAINTENANCE") {
    return "AURA AI is temporarily unavailable. You can still manage your wardrobe and account settings.";
  }
  if (isRateLimitError(error)) return quotaMessage(error);
  return undefined;
}
