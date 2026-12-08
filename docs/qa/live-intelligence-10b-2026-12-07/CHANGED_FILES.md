> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Changed files and scope — December 7, 2026

Twenty code/test files were changed or added relative to the private Phase 10B checkpoint; the repository was already dirty and is not reset to Git HEAD. All work remains local and uncommitted. The checkpoint/archive and original Git index remain intact.

## Existing files intentionally edited

- `app/(tabs)/ai.tsx`
- `functions/src/ai/wardrobeIntelligence/__tests__/agentFinancial.test.ts`
- `functions/src/ai/wardrobeIntelligence/__tests__/agentWardrobeAnalysis.test.ts`
- `functions/src/ai/wardrobeIntelligence/__tests__/styleMemory.test.ts`
- `functions/src/ai/wardrobeIntelligence/outfitPrompt.ts`
- `functions/src/ai/wardrobeIntelligence/styleMemory.ts`
- `shared/auraConversationIntent.ts`
- `shared/wardrobeAnalysisIntent.ts`
- `shared/wardrobeFinancialIntent.ts`
- `src/lib/auraAgentActions.test.ts`
- `src/lib/auraAgentActions.ts`
- `src/lib/auraAgentDisplay.test.ts`
- `src/lib/auraAgentDisplay.ts`
- `src/lib/auraChatHelpers.ts`
- `src/types/auraAgent.ts`

The client changes implement exact local selection/undo, action display, explicit outfit routing, temporary style override priority, account/chat selection clearing, and truthful wishlist ownership text. Shared parsers handle singular financial items and natural rediscovery word order. Backend changes add empty-memory preflight and general grounded material/weather instructions. Nearby tests cover these behaviors. Final code review also excludes choice-plus-garment constraints such as “second one with sneakers” from the local selection shortcut; those stay on the ordinary edit path, with positive/negative regression cases.

## New files

- `functions/scripts/lib/cumulativeEvalBudget.cjs`
- `functions/scripts/lib/cumulativeEvalTransport.cjs`
- `functions/scripts/runAuraCumulativeBroker.cjs`
- `functions/src/ai/wardrobeIntelligence/__tests__/cumulativeEvalBudget.test.ts`
- `functions/src/ai/wardrobeIntelligence/__tests__/cumulativeEvalTransport.test.ts`

These add one persistent, atomic, conservative evaluation ledger and one non-retrying transport with frozen-plan/dry-run gates. They do not enable production spending automatically or reset the existing authorization. Fifteen budget and eight transport tests exercise failure/concurrency/usage/egress cases without real model calls.

## Documentation and private harness

Sixteen dated reports, frozen profiles/expectations, complete sanitized model requests/responses, native observations/conversations, 342 fashion ratings, language/failure assessments, token/cost records, regressions, screenshots and restoration receipts are under this directory. `PROGRESS.md` now points to the final report. The original frozen-plan hash was not changed.

The private native controller, synthetic seeds, fixture adapter, local gateway configuration, credentials and recoverable QA checkpoints remain outside Git. Real credential values and synthetic account passwords are excluded from this evidence. No production resource, production secret, default model, AuraCard geometry, provider image-retention permission or optional polishing flag was changed. The original QA source is restored byte-for-byte; temporary services are stopped.
