import { retailLinkHint } from "../../shared/retailLink";

// Keep links out of navigation history. An unrelated Add session cannot inherit the hint.
let pending: { uid: string; session: string; expires: number; hint: NonNullable<ReturnType<typeof retailLinkHint>> } | undefined;
export function beginLinkReview(uid: string, url: string) {
  const hint = retailLinkHint(url);
  if (!hint) return null;
  const session = "link-" + Date.now() + "-" + Math.random().toString(36).slice(2);
  pending = { uid, session, hint, expires: Date.now() + 300000 };
  return session;
}
export function linkReviewForSession(uid: string, key: string) {
  return pending && pending.uid === uid && pending.expires > Date.now() &&
    key.startsWith("create:" + pending.session + ":") ? pending.hint : null;
}
