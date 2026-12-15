import { conversationalModel, useLiveLuna, LUNA, STAGING_PROJECT } from "./personalStaging";
import { outfitGenerationConfig } from "../ai/wardrobeIntelligence/config";

const env = { GCLOUD_PROJECT: "live-example", AURA_LUNA_PROJECT: "live-example" };

it("keeps the deployed model opt-in scoped to the configured project", () => {
  expect(useLiveLuna(env)).toBe(true);
  expect(useLiveLuna({GCLOUD_PROJECT: "live-example"})).toBe(false);
  expect(useLiveLuna({...env, GOOGLE_CLOUD_PROJECT: "other"})).toBe(false);
  expect(useLiveLuna({...env, FIREBASE_CONFIG: "invalid"})).toBe(false);
  expect(useLiveLuna({...env, FUNCTIONS_EMULATOR: "true"})).toBe(false);
  expect(useLiveLuna({GCLOUD_PROJECT: STAGING_PROJECT, AURA_PERSONAL_STAGING: "1"})).toBe(true);
  expect(() => useLiveLuna({...env, AURA_PERSONAL_STAGING: "1"})).toThrow();
});

it("uses the same low-effort model in chat and outfit generation", () => {
  const previous = process.env;
  try {
    process.env = {...env};
    expect(conversationalModel()).toMatchObject({model: LUNA, reasoning: {effort: "low"}, store: false});
    expect(outfitGenerationConfig()).toMatchObject({model: LUNA, liveLunaLow: true});
  } finally {
    process.env = previous;
  }
});
