import { CAP, QA_CAP, budgetAfter, priceStagingRequest } from "./stagingBudget";
import { STAGING_PROJECT, isPersonalStaging } from "./personalStaging";
const url=new URL("https://api.openai.com/v1/responses");
const quote=(over={})=>priceStagingRequest(url,JSON.stringify({model:"gpt-6-luna",input:"A simple outfit",max_output_tokens:3072,store:false,service_tier:"default",...over}));
it("reserves cumulative integer microdollars with no underflow, reset or overspend",()=>{
  expect(budgetAfter(CAP-1,1,CAP)).toBe(CAP);
  for(const v of [undefined,-1,NaN,Infinity,CAP])expect(()=>budgetAfter(v,1,CAP)).toThrow();
  expect(()=>budgetAfter(QA_CAP,1,QA_CAP)).toThrow();
});
it("rejects unpriced transports and charges bounded output including reasoning",()=>{
  expect(quote().amount).toBeGreaterThan(3072*0.5);
  for(const extra of [{tools:[{type:"web_search"}]},{model:"gpt-5.4"},{previous_response_id:"prior"},{max_output_tokens:9000},{service_tier:"fast"},{input:"x".repeat(150000)}])expect(()=>quote(extra)).toThrow();
  expect(()=>priceStagingRequest(new URL("https://api.openai.com/v1/audio/transcriptions"),new FormData())).toThrow();
});
it("separates production, offline emulators and live staging",()=>{
  expect(isPersonalStaging({GCLOUD_PROJECT:"other-project"})).toBe(false);
  expect(isPersonalStaging({AURA_INTERNAL_STYLIST:"luna-low",GCLOUD_PROJECT:"demo-aura-beta"})).toBe(false);
  expect(isPersonalStaging({AURA_PERSONAL_STAGING:"1",GCLOUD_PROJECT:STAGING_PROJECT})).toBe(true);
  for(const env of [{GCLOUD_PROJECT:STAGING_PROJECT},{AURA_PERSONAL_STAGING:"1",GCLOUD_PROJECT:"other-project"},{AURA_PERSONAL_STAGING:"1",GCLOUD_PROJECT:STAGING_PROJECT,FIRESTORE_EMULATOR_HOST:"localhost"},{AURA_PERSONAL_STAGING:"1",GCLOUD_PROJECT:STAGING_PROJECT,FIREBASE_CONFIG:JSON.stringify({projectId:"other-project"})}])expect(()=>isPersonalStaging(env)).toThrow();
});
