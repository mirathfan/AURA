> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Changed files — December 7, 2026

The repository was already dirty. Changes below are compared with the recoverable **pre-10B.1 working-copy checkpoint**, not merely with Git HEAD. The archive includes 1,761 source/QA files; no checkpoint file is missing. Exactly 29 existing files differ from that checkpoint, with six new implementation/test/measurement files. The 18 reports and their sanitized evidence/screenshots are additional QA artifacts.

Checkpoint: `[local path]` (private, retain locally). SHA-256: `[local digest]`. The checkpoint also preserves the index, original patch/status and manifest. Git HEAD and index are unchanged; nothing was committed or pushed. Preservation proof (local evidence) and final source hashes (local evidence) delimit this phase. The phase-only source patch (local evidence) compares against that dirty checkpoint, preserving unrelated prior work.

| Area | Purpose |
|---|---|
| Shared typed state and client context | Bounded event/weather/fit/selection/rejection/version state, scoped inheritance and clearing; persistence without an extra pre-read. |
| Client action resolver and AI route | Exact displayed references, role restoration/undo/no-op, actual history, product-only shopping context. |
| Graph/types/callables | Carry the typed request between graph nodes and keep contracts aligned. |
| Retrieval/metadata/intent | Retain explicit occasion and fit, preserve numeric warmth, exclude negative color clauses from positive filters, keep exact unedited roles. |
| Generation/prompt/validation | Compact factual candidates, warm-layer/cold-base checks, bounded recent-item ranking and core alternative deduplication. |
| Shared grounding and legacy endpoints | Final card/reply grounding after validation, no extra paid prose repair; one structured final-response stream path. |
| Firestore rules | Bounded owner-only session fields using the existing media/ownership protection. |
| Tests and measurement | 178 additional Jest cases, 12 session-security cases, same-candidate offline context benchmark. |

Navigation, AuraCard component geometry, image ingestion/background removal, Channel3 provider selection, money data storage and existing performance patches were not rewritten. No dependencies or production settings were changed by this phase. Temporary native hooks live only in the private test copy.

## Exact source paths

- app/(tabs)/ai.tsx (local evidence)/ai.tsx) — modified-existing.
- [firestore.rules](../../../firestore.rules) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/__tests__/agentGraph.test.ts](../../../functions/src/ai/wardrobeIntelligence/__tests__/agentGraph.test.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/__tests__/agentIntent.test.ts](../../../functions/src/ai/wardrobeIntelligence/__tests__/agentIntent.test.ts) — modified-existing.
- functions/src/ai/wardrobeIntelligence/__tests__/agentShopping.test.ts (local evidence) — modified-existing.
- functions/src/ai/wardrobeIntelligence/__tests__/agentWardrobeAnalysis.test.ts (local evidence) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/agentCallables.ts](../../../functions/src/ai/wardrobeIntelligence/agentCallables.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/agentGraph.ts](../../../functions/src/ai/wardrobeIntelligence/agentGraph.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/agentIntent.ts](../../../functions/src/ai/wardrobeIntelligence/agentIntent.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/agentNodes.ts](../../../functions/src/ai/wardrobeIntelligence/agentNodes.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/agentResponse.ts](../../../functions/src/ai/wardrobeIntelligence/agentResponse.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/agentTypes.ts](../../../functions/src/ai/wardrobeIntelligence/agentTypes.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/metadata.ts](../../../functions/src/ai/wardrobeIntelligence/metadata.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/outfitContext.ts](../../../functions/src/ai/wardrobeIntelligence/outfitContext.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/outfitGeneration.ts](../../../functions/src/ai/wardrobeIntelligence/outfitGeneration.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/outfitPrompt.ts](../../../functions/src/ai/wardrobeIntelligence/outfitPrompt.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/outfitTypes.ts](../../../functions/src/ai/wardrobeIntelligence/outfitTypes.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/outfitValidation.ts](../../../functions/src/ai/wardrobeIntelligence/outfitValidation.ts) — modified-existing.
- [functions/src/ai/wardrobeIntelligence/retrievalQuery.ts](../../../functions/src/ai/wardrobeIntelligence/retrievalQuery.ts) — modified-existing.
- [functions/src/askAura.ts](../../../functions/src/askAura.ts) — modified-existing.
- [functions/src/askAuraStream.ts](../../../functions/src/askAuraStream.ts) — modified-existing.
- shared/auraConversationIntent.ts (local evidence) — modified-existing.
- [shared/auraMemory.ts](../../../shared/auraMemory.ts) — modified-existing.
- shared/stylistShopping.ts (local evidence) — modified-existing.
- [src/lib/auraAgentActions.ts](../../../src/lib/auraAgentActions.ts) — modified-existing.
- [src/lib/auraConversationContext.ts](../../../src/lib/auraConversationContext.ts) — modified-existing.
- [src/lib/auraMemory.ts](../../../src/lib/auraMemory.ts) — modified-existing.
- [src/lib/auraStylingAgent.ts](../../../src/lib/auraStylingAgent.ts) — modified-existing.
- [src/types/auraAgent.ts](../../../src/types/auraAgent.ts) — modified-existing.
- shared/auraConversationState.ts (local evidence) — new.
- shared/auraGrounding.ts (local evidence) — new.
- src/lib/auraRemediation.test.ts (local evidence) — new.
- functions/src/ai/wardrobeIntelligence/__tests__/remediation10b1.test.ts (local evidence) — new.
- scripts/test-aura-session-security.cjs (local evidence) — new.
- scripts/measure-aura-remediation.cjs (local evidence) — new.

The existing conventional evaluation-gate reports were restored after copying the fresh output into this report directory. The original QA source, native binary/data, clipboard and emulator export were preserved independently; these are not rolled into the source-change count.
