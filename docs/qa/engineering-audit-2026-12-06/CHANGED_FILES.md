> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Phase 9 changed files — 2026-12-06

Comparison is against the private pre-audit manifest, not HEAD. The checkout already had 214 dirty paths. Branch `fix/toast-date-format` and HEAD `6511a286722cab4ef567b4b490889ff73997a1de` are unchanged. **39 existing files changed in Phase 9; no checkpoint file is missing.** The remaining added paths are tests, audit scripts, authorized fixtures and reports.

All 11 existing Aura card/canvas source and test files checked against the checkpoint are byte-identical. No card geometry was redesigned. Generated ignored Functions/native/export build outputs are not source changes.

## Modified existing files

- `app/(auth)/login.tsx`
- `app/(auth)/register.tsx`
- `app/(tabs)/ai.tsx`
- `app/(tabs)/closet.tsx`
- `app/(tabs)/index.tsx`
- `app/insights.tsx`
- `firestore.rules`
- `functions/package-lock.json`
- `functions/package.json`
- `functions/src/ai/wardrobeIntelligence/__tests__/agentIntent.test.ts`
- `functions/src/ai/wardrobeIntelligence/agentIntent.ts`
- `functions/src/ai/wardrobeIntelligence/hybridRetrieval.ts`
- `functions/src/shared/aiConsent.test.ts`
- `functions/src/shared/aiConsent.ts`
- `functions/src/shared/consentedOpenAI.ts`
- `functions/src/shared/safeFetch.ts`
- `scripts/personalized-shopping-recommendations-eval.cjs`
- `scripts/shopping-recommendation-scoring-eval.cjs`
- `scripts/shopping-wardrobe-gaps-eval.cjs`
- `scripts/test-media-safety.cjs`
- `shared/aiConsent.ts`
- `shared/auraConversationIntent.ts`
- `shared/privacyPolicy.ts`
- `src/addItem/hooks/useItemExtraction.retry.test.tsx`
- `src/addItem/hooks/useItemExtraction.ts`
- `src/auth/userProfile.ts`
- `src/components/closet/ClosetHeader.tsx`
- `src/contexts/AuthContext.test.tsx`
- `src/contexts/AuthContext.tsx`
- `src/lib/auraAgentActions.test.ts`
- `src/lib/auraAgentActions.ts`
- `src/lib/auraAgentCount.ts`
- `src/lib/items.ts`
- `src/lib/productRecommendations.ts`
- `src/lib/shoppingDiscovery.test.ts`
- `src/lib/shoppingRecommendationScoring.ts`
- `src/lib/shoppingWardrobeGaps.ts`
- `src/privacy/AiConsentProvider.test.tsx`
- `src/profile/screens.tsx`

## Added source, tests and tools

- `functions/src/ai/wardrobeIntelligence/__tests__/hybridRetrievalBudget.test.ts`
- `functions/src/shared/safeFetch.test.ts`
- `scripts/audit-engineering-inventory.cjs`
- `scripts/benchmark-engineering-scale.cjs`
- `scripts/engineering-cost-model.cjs`
- `scripts/fixtures/engineering-audit/README.md`
- `scripts/fixtures/engineering-audit/images/aura-fixture-basic.png`
- `scripts/fixtures/engineering-audit/images/aura-fixture-bottom.png`
- `scripts/fixtures/engineering-audit/images/aura-fixture-jacket.png`
- `scripts/fixtures/engineering-audit/images/aura-fixture-shoe.png`
- `scripts/fixtures/engineering-audit/model-fixture.cjs`
- `scripts/fixtures/engineering-audit/provider-fixture.cjs`
- `scripts/lib/offline-shopping-boundary.cjs`
- `scripts/load-engineering-emulator.cjs`
- `scripts/load-engineering-generation.cjs`
- `scripts/resize-engineering-closet.cjs`
- `scripts/seed-engineering-emulator.cjs`
- `scripts/test-engineering-failures.cjs`
- `scripts/test-engineering-write-race.cjs`
- `src/auth/profileSetup.ts`
- `src/auth/userProfile.test.ts`
- `src/lib/engineeringConversationContracts.test.ts`
- `src/lib/items.subscription.test.ts`
- `src/lib/shoppingInventoryCompleteness.test.ts`
- `src/profile/profileMeasurements.test.ts`
- `src/profile/profileMeasurements.ts`
- `src/profile/useProfileState.test.tsx`
- `src/profile/useProfileState.ts`

## Audit artifacts

The fourteen requested Markdown documents are in this directory, alongside `PROGRESS.md`, sanitized `evidence/` JSON/screenshots and `screenshots/`. Machine-readable file delta (local evidence) lists the added paths individually. The cost input/model output and portable provider fixtures are included. Private raw logs, account credentials, source archives and emulator exports remain outside Git.

## Preservation and recovery

The private checkpoint is `[local path]`, with archive, SHA-256 manifest, initial Git status and working/index patches. Archive SHA-256: `[local digest]`. Do not reset or clean the shared checkout to recover; consult its `RESTORE.md` and compare only Phase 9 paths.

The separate QA clone and simulator data were restored; emulator restoration is independently verified in restoration.json (local evidence). No commits, pushes, deployments, production configuration changes or tester invitations were made.
