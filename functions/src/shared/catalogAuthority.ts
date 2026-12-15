import { AsyncLocalStorage } from "node:async_hooks";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { catalogDirective, parseStylistShoppingIntent, readShoppingContext } from "../../../shared/stylistShopping";
import { wishlistIntent } from "../../../shared/wishlistIntent";

type Turn = {chatId: string; messageId: string};
type Scope = {uid: string; check: () => Promise<boolean>};
const authority = new AsyncLocalStorage<Scope>();

/** Interactive styling cannot grant itself an unbounded capability. Other entry
 * points (explicit import, search, visual consent and scheduled refresh) have
 * their own authorizers and no implicit access to this chat capability. */
export async function checkCatalogDispatch(uid: string) {
  const scope = authority.getStore();
  if (scope && (scope.uid !== uid || !await scope.check())) {
    throw new HttpsError("cancelled", "This shopping request is no longer active.");
  }
}

export function withCatalogScope<T>(uid: string, check: Scope["check"], run: () => Promise<T>) {
  return authority.run({uid,check},run);
}

export function currentCatalogTurn(uid: string, turn: Turn | undefined, query: string) {
  return async () => {
    if (!turn || ![turn.chatId,turn.messageId].every(id => /^[\w-]{1,160}$/.test(id))) return false;
    const directive = catalogDirective(query);
    if (directive.denied) return false;
    const messages = getFirestore().collection("users").doc(uid).collection("aiChats").doc(turn.chatId).collection("messages");
    const recent = await messages.orderBy("createdAt","desc").limit(12).get();
    const [latest,prior] = recent.docs;
    if (!latest || latest.id !== turn.messageId || latest.get("type") !== "user" ||
        String(latest.get("text") ?? "").trim() !== query.trim() ||
        Date.now() - latest.createTime.toMillis() > 240_000) return false;
    if (wishlistIntent(query) === "style" || parseStylistShoppingIntent(query).permitted) return true;
    const context = prior?.get("type") === "assistant" ? readShoppingContext(prior.get("agentResponse.shoppingContext")) : undefined;
    return !!context?.permitted && parseStylistShoppingIntent(query,context).permitted;
  };
}
