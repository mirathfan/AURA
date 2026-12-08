import { HttpsError } from "firebase-functions/v2/https";

export const STAGING_PROJECT = "aura-rehearsal-20261011";
export const STAGING_NUMBER = "1087494190017";
export const STAGING_PRINCIPAL = "aura-personal-runtime@" + STAGING_PROJECT + ".iam.gserviceaccount.com";
export const LUNA = "gpt-6-luna";
export function isPersonalStaging(env: NodeJS.ProcessEnv = process.env) {
  const projects = [env.GCLOUD_PROJECT, env.GOOGLE_CLOUD_PROJECT].filter(Boolean);
  if (env.FIREBASE_CONFIG) {
    try { const id = JSON.parse(env.FIREBASE_CONFIG).projectId; if (id) projects.push(id); } catch { if (env.AURA_PERSONAL_STAGING || projects.includes(STAGING_PROJECT)) throw new Error("Invalid staging configuration"); }
  }
  if (!projects.includes(STAGING_PROJECT) && !env.AURA_PERSONAL_STAGING) return false;
  if (!projects.length || projects.some(id => id !== STAGING_PROJECT) || env.AURA_PERSONAL_STAGING !== "1" || env.FUNCTIONS_EMULATOR || env.FIRESTORE_EMULATOR_HOST || env.AURA_INTERNAL_STYLIST) throw new HttpsError("failed-precondition","Personal staging configuration is unavailable.");
  return true;
}
export function conversationalModel() {
  return isPersonalStaging() ? {model:LUNA,reasoning:{effort:"low" as const},service_tier:"default" as const,store:false} : {model:"gpt-5.4"};
}
let verified = false;
export async function verifyStagingPrincipal() {
  if (!isPersonalStaging() || !process.env.K_SERVICE) throw new HttpsError("permission-denied","Staging service required.");
  if (verified) return;
  const read = async (key:string) => {
    const res = await fetch("http://metadata.google.internal/computeMetadata/v1/"+key,{headers:{"Metadata-Flavor":"Google"},redirect:"error",signal:AbortSignal.timeout(3000)});
    if (!res.ok || res.headers.get("Metadata-Flavor")!=="Google") throw new Error("Runtime identity unavailable");
    return (await res.text()).trim();
  };
  const [id,no,principal]=await Promise.all([read("project/project-id"),read("project/numeric-project-id"),read("instance/service-accounts/default/email")]);
  if (id!==STAGING_PROJECT || no!==STAGING_NUMBER || principal!==STAGING_PRINCIPAL) throw new HttpsError("permission-denied","Unexpected staging service identity.");
  verified=true;
}
