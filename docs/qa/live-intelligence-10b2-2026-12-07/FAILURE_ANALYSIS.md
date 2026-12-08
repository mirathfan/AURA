> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Prioritized defects and regression contracts

Exact reproductions are the linked turn IDs in [the complete transcript](FULL_CONVERSATIONS.md), run in order from that profile’s first turn with the frozen state (local evidence). For C-2 apply the recorded laundry transition. Severity reflects potential impact outside isolation. Code locations are inspection findings. Unconfirmed causes are identified. No correction was applied during evaluation.

## Critical · D-1

A status report silently changes the wrong garment. functions/src/shared/laundryIntent.ts:93–169 scores the whole utterance and permits a write at high overlap without a clear command scoped to the target.

**Correction and regression** — Require explicit write intent and clause-level target binding. Confirm ambiguity. Assert zero writes for a gallery request plus a sneaker status. Test one explicit sneaker write separately.

**Further live evidence** — Emulator first, then fresh narrative checks.

## Critical · D-2, J-2

The service attempts catalog searches after explicit refusal. shared/stylistShopping.ts:54–91 misses both veto phrases. The second retains discovery and treats my closet as a brand.

**Correction and regression** — Make withdrawal dominate positive and remembered shopping intent. Recheck the permit at dispatch. Both multi-turn fixtures must produce zero calls.

**Further live evidence** — Offline interception required. No paid shopping needed.

## High · A-1 → A-2

The wrong outfit is silently edited. src/lib/auraAgentActions.ts:115–130 recognizes second but misses middle. The request sent outfit 1 without exact non-shoe locks.

**Correction and regression** — Resolve the displayed position before edits, bind every retained role including absences, clarify even-sized middles. Compare entire sets after reordering.

**Further live evidence** — Yes, novel paraphrases after deterministic checks.

## High · E-1 → E-2

The assistant reports a top-only change to a nonexistent look. functions/src/ai/wardrobeIntelligence/agentNodes.ts:288 falls back to new generation when a reference has no base.

**Correction and regression** — Require a unique prior card for relational edits. Test no batch, two skirts, one skirt and failed predecessor.

**Further live evidence** — Yes, include failed history.

## High · B-1, I-2

Capsule and palette words divert explicit requests into counts. shared/wardrobeAnalysisIntent.ts:10–11 allows noun triggers to outrank styling directives.

**Correction and regression** — Prioritize requested action and quantity. Test inventory questions against identical nouns in two-look and normal-palette follow-ups.

**Further live evidence** — Yes, test distinct wardrobes.

## High · I-1 → I-2, H-2

Office invented, stale white and walking persist. shared/auraConversationState.ts:12–37 maps work directly to office and accumulates constraints. Later evidence does not replace all superseded fields.

**Correction and regression** — Distinguish verbs, events and temporal scope. Test replacement of transport, explicit palette release and saved preferences across a new chat.

**Further live evidence** — Yes, check actual stored documents too.

## High · J-1

A layer request returns trousers. shared/stylistShopping.ts:37,73 matches role words without separating the complement from the target.

**Correction and regression** — Parse what to find versus what to wear it with. Assert outer layer + owned jeans, a strict 7499-cent cap and no disclosed purchase.

**Further live evidence** — Controlled catalog only.

## High · A-2, E-2, I-1

Visual title misstates actual shoes. src/components/aura/AuraLookCard.tsx:351 derives sneakers from minimal vibe.

**Correction and regression** — Use actual footwear or a neutral heading. Snapshot Oxfords, flats, boots and sneakers under identical vibes.

**Further live evidence** — No. Replay suffices.

## High · A-1, H-1, H-2, E-2, old-holdout-rain

Wrong colors, stale ordinal copy, comparative warmth and comfort survive. functions/src/ai/wardrobeIntelligence/outfitValidation.ts:1156 sorts cards after generation. Text guards do not rebind every title, nested reason and tip to final evidence.

**Correction and regression** — Validate all fields against final order, comparative attributes and dated technical evidence. Exercise fresh wet-wind prompts plus offline reordered fixtures.

**Further live evidence** — Yes, include ice and snow after offline tests.

## High · E-1, B-2, G-1, F-2

Four turns cannot fit the reviewed transport. Generic errors encourage retry. The local cumulativeEvalBudget.cjs input ceiling rejected them before spend. Exact oversized bodies were not retained. A production model context failure is unproven.

**Correction and regression** — Instrument non-sensitive preflight lengths and bound serialized context in outfitPrompt.ts without losing constraints. Retain the guard. Test small and very large closets and failure recovery.

**Further live evidence** — Dry-run first. Fresh authorization for new evaluation.

## Medium · H-1, C-1, I-1, old-A6

Unrequested grey trousers enter hard requirements and reduce variety. app/(tabs)/ai.tsx:213,1543,2408 accepts generic styling verbs and chooses the freshest item. Seed timestamps tie. Exact causal contribution needs a controlled replay.

**Correction and regression** — Require an actual recent-item reference. Run identical profiles with aged, tied and recently added garments.

**Further live evidence** — Controlled replay then matched live crossover.

## Medium · A-1, old-A2, old-A5

Long waits for alternatives and local undo. Generation took 12.197s on A-1. Native residual includes orchestration and persistence. Undo took 3.794s without generation. CPU cause remains unlocalized.

**Correction and regression** — Trace handleAsk, network and persistence separately. Test multi-card generation and reversible optimistic undo with rollback.

**Further live evidence** — Yes for generation, offline for undo.

## Medium · E-2, B-1, B-2, C-1

An old alert obscures later results in the automated session. app/(tabs)/ai.tsx and the command bridge can advance while a native alert is present. Normal touch behavior is unresolved.

**Correction and regression** — Exercise one oversized request via UI and dismiss the alert before the next turn. Assert alerts are scoped to that request.

**Further live evidence** — No. Reproduce with local guard.
