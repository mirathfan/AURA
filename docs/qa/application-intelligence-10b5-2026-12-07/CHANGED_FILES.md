# Changed files

The list covers the application and evaluation changes after the published Phase 10B.4 commit. The acceptance documents and sanitized evidence live together in this directory. No AuraCard canvas or geometric layout code, Firebase rules, model default, production secret, retailer provider route, polishing control or image-retention policy changed.

## Conversation and mobile

- `app/(tabs)/ai.tsx`
- `shared/auraConversationIntent.ts`
- `shared/auraConversationState.ts`
- `shared/auraGrounding.ts`
- `shared/auraOccasions.ts`
- `shared/stylistShopping.ts`
- `src/lib/auraAgentActions.test.ts`
- `src/types/auraAgent.ts`

## Functions

- `functions/src/ai/wardrobeIntelligence/__tests__/agentGraph.test.ts`
- `functions/src/ai/wardrobeIntelligence/__tests__/compoundOccasions.test.ts`
- `functions/src/ai/wardrobeIntelligence/__tests__/outfitContext.test.ts`
- `functions/src/ai/wardrobeIntelligence/__tests__/responseGrounding.test.ts`
- `functions/src/ai/wardrobeIntelligence/agentGraph.ts`
- `functions/src/ai/wardrobeIntelligence/agentIntent.ts`
- `functions/src/ai/wardrobeIntelligence/agentResponse.ts`
- `functions/src/ai/wardrobeIntelligence/agentTypes.ts`
- `functions/src/ai/wardrobeIntelligence/outfitContext.ts`
- `functions/src/ai/wardrobeIntelligence/outfitGeneration.ts`
- `functions/src/ai/wardrobeIntelligence/outfitValidation.ts`

## Account, privacy and listeners

- `src/lib/firebase.ts`
- `src/lib/items.subscription.test.ts`
- `src/lib/items.ts`
- `src/lib/sharedSubscription.ts`
- `src/privacy/AiConsentProvider.test.tsx`
- `src/privacy/AiConsentProvider.tsx`
- `src/utils/dailyOutfits.subscription.test.ts`
- `src/utils/dailyOutfits.ts`

## Evaluation tools

- `scripts/application-intelligence-10b5/future.py`
- `scripts/application-intelligence-10b5/public_controls.py`
- `scripts/application-intelligence-10b5/recorded.json`
- `scripts/application-intelligence-10b5/replay.py`

- `scripts/application-intelligence-10b5/verify.py` verifies the checked-in receipts and can compare independently regenerated runs.

## Evidence files

- `evidence/replay.json`, `language-audit.json`, `metrics.json`, `public-occasions.json` and `public-scope.json` cover authored text, validated cards, control cases and attempted repairs.
- `evidence/native.json`, `subscriptions.json`, `financial-isolation.json`, `consent-retry.json`, `native-interview.json`, `session.json` and the JPEG screenshots cover the simulator runs.
- `evidence/preflight.json`, `regression.json`, `verification.json`, `cleanup.json` and `future-plan.json` cover preservation, test counts, cleanup and future spending assumptions.
