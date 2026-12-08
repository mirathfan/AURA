import { assertActiveInTransaction } from "./accountLifecycle";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { STAGING_PROJECT, LUNA, verifyStagingPrincipal } from "./personalStaging";
import { isCurrentAiConsent, AI_CONSENT_DOCUMENT } from "../../../shared/aiConsent";

export const CAP = 2000000, QA_CAP = 250000; // integer micro-USD
const exhausted = () => new HttpsError("resource-exhausted","Personal testing AI budget is unavailable. Manual wardrobe actions remain available.",{code:"STAGING_AI_BUDGET"});
const blocked = () => new HttpsError("failed-precondition","This provider operation is unavailable in personal staging.");
type Pricing = {model:string;input:number;output:number;maxInput:number;maxOutput:number;amount:number};
const amount = (i:number,o:number,ir:number,or:number) => Math.ceil(i*ir+o*or);
const safe = (n:unknown): n is number => typeof n==="number" && Number.isSafeInteger(n) && n>=0;
export function budgetAfter(current:unknown, cost:number, cap:number) {
  if (!safe(current) || !safe(cost) || !cost || current+cost>cap) throw exhausted();
  return current+cost;
}
/** A narrow bound for the photo-ingestion Chat Completions payload. Other image shapes retain the full context reservation. */
function boundedMiniPhotoTokens(body: Record<string, any>, bytes: number): number | null {
  if (body.model !== "gpt-5.4-mini" || !Array.isArray(body.messages) || bytes > 64000 ||
      Object.keys(body).some(k => !["model","messages","max_completion_tokens","service_tier","store","temperature","response_format"].includes(k))) return null;
  let images = 0;
  for (const message of body.messages) {
    if (!message || !["system","user"].includes(message.role) || Object.keys(message).some(k => !["role","content"].includes(k))) return null;
    if (typeof message.content === "string") continue;
    if (!Array.isArray(message.content)) return null;
    for (const part of message.content) {
      if (part?.type === "text" && typeof part.text === "string" && Object.keys(part).length === 2) continue;
      const image = part?.image_url;
      if (part?.type !== "image_url" || Object.keys(part).length !== 2 || image?.detail !== "high" ||
          typeof image.url !== "string" || !image.url.startsWith("https://") || Object.keys(image).length !== 2) return null;
      images++;
    }
  }
  // The published high-detail maximum is 2,500 patches at a 1.2 multiplier. Allow 5,000 per image plus framing.
  return images >= 1 && images <= 3 ? bytes * 2 + 8192 + images * 5000 : null;
}
export function priceStagingRequest(url:URL,body:unknown):Pricing {
  if (url.origin!=="https://api.openai.com" || url.search || typeof body!=="string") throw blocked();
  const b=JSON.parse(body), route=url.pathname;
  if (!["/v1/responses","/v1/chat/completions","/v1/embeddings"].includes(route) || b.tools?.length || b.previous_response_id || b.conversation || b.background || b.n>1 || b.service_tier && b.service_tier!=="default" || /"(?:file_id|input_file|input_audio|audio_url|prompt_cache_retention)"\s*:/.test(body)) throw blocked();
  const embedding=route==="/v1/embeddings", vision=/"(?:image_url|input_image)"\s*[:,]/.test(body);
  if (b.prompt || b.modalities || b.audio || b.web_search_options || b.tools || b.tool_choice || b.n !== undefined && b.n !== 1 || embedding && !(typeof b.input==="string" || Array.isArray(b.input) && b.input.every((v:unknown)=>typeof v==="string"))) throw blocked();
  const model=String(b.model);
  if (embedding ? model!=="text-embedding-3-large" : ![LUNA,"gpt-5.4-mini","gpt-5.4"].includes(model)) throw blocked();
  if (model!==LUNA && !embedding && !vision) throw blocked(); // legacy styling cannot fall back
  const bytes=Buffer.byteLength(body);
  const maxOutput=embedding?0:b.max_output_tokens??b.max_completion_tokens;
  if (!safe(maxOutput) || maxOutput>8192 || (!embedding && !maxOutput) || bytes>(vision?24*1024*1024:144000)) throw blocked();
  // UTF-8 bytes bound ordinary text tokens. Add framing per wire byte plus a fixed protocol allowance.
  // Remote images use the model's full context bound, including any high-resolution image tokens.
  const photoBound = vision && route === "/v1/chat/completions" ? boundedMiniPhotoTokens(b,bytes) : null;
  const maxInput=vision?photoBound ?? (model===LUNA?1050000:model==="gpt-5.4"?1050000:400000):Math.min(embedding?300000:272000,bytes*2+8192);
  if (!vision && !embedding && bytes*2+8192>272000) throw blocked();
  const input=embedding ? 0.13 : model===LUNA ? (vision ? 0.50 : 0.25) : model==="gpt-5.4" ? 5 : 0.75;
  const output=embedding ? 0 : model===LUNA ? (vision ? 0.75 : 0.50) : model==="gpt-5.4" ? 22.5 : 4.5;
  return {model,input,output,maxInput,maxOutput,amount:amount(maxInput,maxOutput,input,output)};
}
// Best-effort retrieval must leave room for the outfit and follow-up turns.
export function stagingMinuteAvailable(count: number, model: string) {
  return safe(count) && count < (model.startsWith("text-embedding-") ? 9 : 12);
}

export async function reserveStagingRequest(owner:string, price:Pricing, revision:number) {
  await verifyStagingPrincipal();
  const db=getFirestore(),ledger=db.doc("releaseControl/openAi10c4"),entry=ledger.collection("requests").doc(),member=db.doc("stagingMembers/"+owner),quota=member.collection("providerMinutes").doc(String(Math.floor(Date.now()/60000)));
  await db.runTransaction(async tx=>{
    await assertActiveInTransaction(tx,owner,false);
    const [l,m,q,c,control]=await tx.getAll(ledger,member,quota,db.doc("users/"+owner+"/"+AI_CONSENT_DOCUMENT),db.doc("releaseControl/ai"));
    const consent=c.data();
    if (!l.exists || l.get("project")!==STAGING_PROJECT || l.get("capMicros")!==CAP || l.get("enabled")!==true || control.get("enabled")!==true) throw exhausted();
    if (!m.exists || m.get("enabled")!==true || !["qa","personal"].includes(m.get("kind")) || !isCurrentAiConsent(consent) || consent?.revision!==revision) throw new HttpsError("permission-denied","Staging AI requires an authorized active account with current consent.");
    const count=q.exists?q.get("count"):0;if(!stagingMinuteAvailable(count, price.model)) throw new HttpsError("resource-exhausted","Short-term AI limit reached. Try again in a minute.");
    const qa=m.get("kind")==="qa";const held=budgetAfter(l.get("committedMicros"),price.amount,CAP);const qaHeld=qa?budgetAfter(l.get("qaCommittedMicros"),price.amount,QA_CAP):l.get("qaCommittedMicros");
    tx.update(ledger,{committedMicros:held,qaCommittedMicros:qaHeld,requests:FieldValue.increment(1)});
    tx.set(quota,{count:count+1});tx.create(entry,{state:"reserved",qa,model:price.model,reservedMicros:price.amount,createdAt:FieldValue.serverTimestamp()});
  });
  return async (event:Record<string,any>)=>{
    const usage=event?.usage;if(!usage)return;
    const i=usage.input_tokens??usage.prompt_tokens,o=usage.output_tokens??usage.completion_tokens??(price.maxOutput===0?0:undefined);
    if (!safe(i)||!safe(o)||i>price.maxInput||o>price.maxOutput) return;
    const model=String(event.model??"");if(model!==price.model&&!new RegExp("^"+price.model.replace(/[.]/g,"\\.")+"-\\d{4}-\\d{2}-\\d{2}$").test(model))return;
    // Keep the upper price on all reported input, including cache writes when no separate count is provided.
    const charged=amount(i,o,price.input,price.output),refund=price.amount-charged;
    await db.runTransaction(async tx=>{await assertActiveInTransaction(tx,owner,false);const snap=await tx.get(entry);if(snap.get("state")!=="reserved")return;
      tx.update(entry,{state:"accounted",providerModel:model,inputTokens:i,outputTokens:o,cachedTokens:usage.input_tokens_details?.cached_tokens??0,reasoningTokens:usage.output_tokens_details?.reasoning_tokens??0,accountedMicros:charged});
      tx.update(ledger,{committedMicros:FieldValue.increment(-refund),...(snap.get("qa")?{qaCommittedMicros:FieldValue.increment(-refund)}:{})});});
  };
}
