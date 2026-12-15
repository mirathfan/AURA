> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Phase-only changes

The tree already contained extensive user work. The reference is the phase-entry snapshot, including untracked source, at HEAD 6511a286722cab4ef567b4b490889ff73997a1de. The protected local archive is `[local path]`. Its SHA-256 and the original file inventory were verified. The temporary directory is machine-local and may be cleaned by the OS. The phase-only patch (local evidence) and before/after file digests (local evidence) live with this report.

The patch covers 40 existing and four new source and test files. Reports and evidence under this directory are separate. No prior dirty changes are included in the phase delta. The read-only `git apply --reverse --check` succeeded. No reset, checkout, index update, commit or push was performed. If later edits intervene, compare digests and review hunks in a disposable copy before attempting a rollback.

|Path|Change|
|---|---|
|`app/(tabs)/ai.tsx`|Modified|
|`functions/src/ai/wardrobeIntelligence/__tests__/agentShopping.test.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/__tests__/outfitContext.test.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/__tests__/outfitGeneration.test.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/agentCallables.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/agentGraph.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/agentIntent.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/agentNodes.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/agentResponse.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/agentShopping.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/agentTypes.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/agentWishlist.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/outfitContext.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/outfitGeneration.ts`|Modified|
|`functions/src/ai/wardrobeIntelligence/outfitValidation.ts`|Modified|
|`functions/src/askAura.ts`|Modified|
|`functions/src/askAuraStream.ts`|Modified|
|`functions/src/shared/aiConsent.ts`|Modified|
|`functions/src/shared/auraLinkIntent.ts`|Modified|
|`functions/src/shared/catalogAuthority.ts`|Added|
|`functions/src/shared/laundryIntent.test.ts`|Added|
|`functions/src/shared/laundryIntent.ts`|Modified|
|`shared/auraAvailability.ts`|Added|
|`shared/auraConversationIntent.ts`|Modified|
|`shared/auraConversationState.ts`|Modified|
|`shared/auraGrounding.ts`|Modified|
|`shared/auraReferences.ts`|Added|
|`shared/auraStylingIntelligence.ts`|Modified|
|`shared/stylistShopping.ts`|Modified|
|`shared/wardrobeAnalysisIntent.ts`|Modified|
|`src/components/ai/AuraReplyCard.tsx`|Modified|
|`src/components/ai/ChatMessage.tsx`|Modified|
|`src/components/aura/AuraLookCard.tsx`|Modified|
|`src/lib/aiChats.ts`|Modified|
|`src/lib/auraAgentActions.test.ts`|Modified|
|`src/lib/auraAgentActions.ts`|Modified|
|`src/lib/auraAgentCount.ts`|Modified|
|`src/lib/auraOutfitSave.ts`|Modified|
|`src/lib/auraRemediation.test.ts`|Modified|
|`src/lib/auraStylingAgent.ts`|Modified|
|`src/lib/items.ts`|Modified|
|`src/lib/savedOutfits.ts`|Modified|
|`src/types/aura.ts`|Modified|
|`src/types/auraAgent.ts`|Modified|

The graph, shared intent and grounding files enforce constraints before and after generation. The client changes resolve references, persist selection, present a confirmed laundry action and ground saved headings. The test files contain the adversarial controls. [Architecture](ARCHITECTURE.md) maps each module to its responsibility. The native harness, temporary emulator configuration and provider instrumentation stayed outside the product tree.
