import { onCall as firebaseOnCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { isPersonalStaging } from "./personalStaging";
export * from "firebase-functions/v2/https";
// Preserve the Firebase overloads and original handler in every non-staging environment.
export const onCall: typeof firebaseOnCall = ((...args: any[]) => {
  const make = firebaseOnCall as (...a:any[])=>any;
  if (!isPersonalStaging()) return make(...args);
  const handler=args.pop();
  return make(...args,async (request:any,...rest:any[])=>{
    if (!request.auth?.uid) throw new HttpsError("unauthenticated","Sign in to personal staging.");
    if ((await getFirestore().doc("stagingMembers/"+request.auth.uid).get()).get("enabled")!==true) throw new HttpsError("permission-denied","Personal staging access required.");
    return handler(request,...rest);
  });
}) as typeof firebaseOnCall;
