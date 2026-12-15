> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# AURA message path and decision ownership

The user’s current turn supplies intent. The app can resolve an exact local action. The server decides whether a graph operation may access providers. The generator can propose a combination only from the supplied candidate set.

## Execution map

1. `app/(tabs)/ai.tsx` accepts the prompt, resolves the signed-in account and active chat, records the user message and builds a turn-scoped request. Local selection, restore, keep, combine, save and clarification can finish without generation. The QA command bridge lived in a separate app copy.
2. `src/lib/auraAgentActions.ts` resolves references against displayed responses in that chat. `shared/auraReferences.ts` checks named pieces. Missing or stale references stop before a speculative replacement. `shared/auraConversationIntent.ts` and `shared/wardrobeAnalysisIntent.ts` distinguish styling from counting. The client no longer makes an arbitrary recent upload a required piece.
3. `src/lib/auraStylingAgent.ts` sends the selected base, current brief and message coordinates. In `functions/src/ai/wardrobeIntelligence`, agentCallables authenticates, parses and scopes catalog access. agentGraph and agentIntent route through agentNodes to memory, closet queries, wishlist, shopping or styling. User-scoped reads and consent still apply.
4. outfitContext retrieves eligible pieces. outfitGeneration serializes ranked candidates, instructions, schema, locks and weather. Validation checks IDs, roles, availability, constraints and whole outfits. A constrained repair can run. agentResponse grounds the final sorted cards and text. Provider dispatch and durable changes are outside the model's authority.
5. `src/lib/aiChats.ts` stores messages, selectedCardId within the existing agent response and the scoped brief. ChatMessage, AuraReplyCard and AuraLookCard render the returned order. auraOutfitSave and savedOutfits handle idempotent save and readback. Laundry goes through a separate explicit UI transaction.

## Responsibility matrix

|State or capability|Authoritative evidence|Decision on conflict|
|---|---|---|
|Active conversation|Signed-in uid and current chat ID, latest applicable message|Ignore completion for an obsolete view or user|
|Objective|Current user instruction plus that chat’s typed brief|New explicit direction supersedes old constraints|
|Displayed alternatives|Final persisted assistant batch in display order|Never sort by generated ID to resolve a position|
|Active outfit|Selected card in its message and full role/ID composition|Clarify missing, tied or even middle|
|Selected piece|Unique match against live owned items or explicit tapped item ID|Refuse deleted, mismatched and stale records|
|Prior versions|Ordered same-chat assistant batches|Require compatible non-shoe composition for undo|
|Action|Local action resolver, server intent and operation-specific gate|An assertion in model prose grants no permission|
|Shopping|Current directive, persisted current user turn, scoped server check and consent|Veto supersedes memory, revalidate at dispatch|
|Budget|Explicit currency and integer minor-unit limits, only applicable refinements inherit|Preserve hard ceilings, no implied purchase|
|Temporary constraints|Scoped brief and one-turn override|Release superseded walking, palette and item locks|
|Last successful operation|Returned validated card, committed record or confirmed save|A failed generation supplies no edit base|

## Remaining parallel paths

The legacy askAura and askAuraStream paths still handle general requests, explicit link actions and laundry. They now use the shared intent and grounding safeguards where relevant. Legacy and graph routing remain distinct. Product import, standalone visual discovery and scheduled tracking have their own permissions. The chat gate is scoped to interactive work. Client guardrails improve UX but cannot establish backend ownership. See [authorization](SHOPPING_AUTHORIZATION.md), [state](CONVERSATION_STATE.md) and phase diff (local evidence).
