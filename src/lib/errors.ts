import { serviceNotice } from "./auraServiceNotice";

import { earlyAccessErrorMessage, isEarlyAccessError } from "@/src/lib/earlyAccess";

export { isRateLimitError } from "./auraServiceNotice";

export function getFriendlyErrorMessage(error: unknown): string {
  const consentError = error as { code?: string; details?: { code?: string } };
  const releaseMessages: Record<string, string> = {
    CLIENT_UPGRADE_REQUIRED: "Update AURA in TestFlight to continue. Your account and wardrobe are kept. Contact support@getaura.app if you need help.",
    MEDIA_BUSY: "Photos are being maintained. Please try saving again shortly.",
    MEDIA_RETIRED: "This photo has been removed. Upload it again to continue.",
  };
  const releaseMessage = releaseMessages[consentError?.details?.code ?? ""];
  if (releaseMessage) return releaseMessage;
  const notice = serviceNotice(error);
  if (notice) return notice;
  if (
    (error as { code?: string })?.code === "functions/failed-precondition" &&
    (error as { details?: { code?: string } })?.details?.code === "REQUIRES_RECENT_LOGIN"
  ) {
    return "For your security, sign out and sign back in, then return to Account to delete your account.";
  }
  if (isEarlyAccessError(error)) {
    return earlyAccessErrorMessage(error);
  }
  return "Something went wrong. Please try again.";
}
