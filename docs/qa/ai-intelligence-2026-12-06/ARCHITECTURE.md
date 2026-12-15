> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Architecture and context audit

Reviewed December 6, 2026 against the existing dirty checkout. This describes source configuration and observed local execution. Deployed production environment overrides were not inspected or changed.

## Actual request flow

```mermaid
flowchart TD
  UI[iOS chat and selected outfit] --> Local[Client intent and explicit action routing]
  Local --> Agent[Authenticated styling callable]
  Local --> Legacy[Legacy chat and streaming paths]
  Agent --> Gate[Consent and per-user rate limit]
  Gate --> Finance[Financial handler]
  Finance --> Wishlist[Wishlist handler]
  Wishlist --> Wardrobe[Wardrobe analysis handler]
  Wardrobe --> Shopping[Shopping handler]
  Shopping --> Graph[Closet graph when no earlier handler answers]
  Graph --> Intent[Classify request and resolve selected IDs]
  Intent --> Memory[Optional style memory]
  Memory --> Context[Owner closet retrieval and current constraints]
  Context --> Model[Structured outfit generation]
  Model --> Validate[Validate and bounded repair or retry]
  Validate --> Cards[Sanitized response and exact-ID cards]
  Cards --> Save[Explicit save or wear action]
```

The arrows between specialized handlers represent ordered fall-through, not calls to every provider. Financial, wishlist and wardrobe questions can finish without model or shopping requests. [agentGraph.ts](../../../functions/src/ai/wardrobeIntelligence/agentGraph.ts), [agentCallables.ts](../../../functions/src/ai/wardrobeIntelligence/agentCallables.ts) and [client routing](../../../src/lib/auraAgentActions.ts) are the primary boundaries.

The graph uses deterministic mode classification and a fixed node registry, with at most ten graph steps. It is not an unconstrained model choosing arbitrary tools. Generation/refinement retrieves memory and candidates, explanation uses the selected response, and feedback records a grounded action. `update_style_profile` is a no-op registry entry, not evidence that every conversation automatically learns a persistent preference. Current agent and legacy chat/streaming paths coexist; duplicated routing and context construction remain a maintenance risk.

## Models actually configured in source

| Feature | Source default | Configuration / limitation |
|---|---|---|
| Structured closet generation and refinement | `gpt-5.4-mini` | `AURA_OUTFIT_GENERATION_MODEL`; Responses structured output. |
| Closet and style retrieval embeddings | `text-embedding-3-large`, 2,048 dimensions | `AURA_EMBEDDING_MODEL` and bounded dimensions override. |
| Legacy `askAura` / `askAuraStream` | `gpt-5.4` | Separate context and response paths. |
| Legacy outfit engine, swipe batch, V1 generation/chat, intent parser | `gpt-4.1-mini` | Shared outfit-engine default and parser literal. |
| Garment photo ingestion | `gpt-5.4-mini` | Optional metadata processing; consent transport. |
| Candidate preview and outfit-item detection/quality assessment | `gpt-5.4-mini` | These are separate feature calls, not automatically needed for each styling response. |
| Outfit photo analysis | `gpt-5.4` | Vision path, separate from closet text generation. |
| Optional product/accessory photo polishing/layout image work | `gpt-image-1`, with `gpt-5.4-mini` quality checks | Not enabled by this audit. |
| Voice transcription | `gpt-4o-mini-transcribe` | Separate voice action. |

[Configuration](../../../functions/src/ai/wardrobeIntelligence/config.ts), [generation](../../../functions/src/ai/wardrobeIntelligence/outfitGeneration.ts), [consented transport](../../../functions/src/shared/consentedOpenAI.ts). Floating aliases do not establish the deployed snapshot. The future evaluation command pins dated snapshots separately.

## Context construction and precedence

The server normalizes the current query to 2,000 characters. Conversation context retains up to eight recent turns (1,200 characters each), eight prior outfit references, eight IDs per reference, twelve selected IDs and twelve feedback signals. Financial conversations and their assistant replies are removed from subsequent external-model context. Exact selected garment IDs, current manual attributes, deletion/return/processing state, laundry state, typed weather, target date, occasion and explicit exclusions constrain candidate retrieval and validation.

Owner-only structured retrieval reads at most 501 records and rejects a closet exceeding the documented 500-item bound. Six role queries run in parallel and share that closet read. Default candidate retention is eight per category, configurable up to twenty; selected anchors are preserved. Current structured attributes override stale embeddings. Missing vector/provider availability falls back to structured retrieval, while consent and account-deletion errors propagate. This does not establish semantic retrieval quality with real embeddings: the local adapter returned a fixed vector.

Current explicit instructions should override stored taste. The corrected one-turn “ignore my usual preference” path omits style memory and stored taste for that request, retaining wardrobe mode and all ownership/availability rules. It does not erase or rewrite preferences. Negative feedback is recognized before positive “like” language. Scoped exclusions such as “no white sneakers” do not ban all white clothing. A “just/only” garment replacement locks unrelated selected IDs. These are tested grammar cases; broad paraphrase understanding and long-term adaptation remain unverified.

The developer prompt measures 4,304 UTF-8 bytes in the reviewed generation path. Twelve fixture contexts across seven variants produced 84 prompt constructions with user payloads of 19,264–22,839 bytes. These are not token counts. The historic live corpus lacks token usage; synthetic zero usage is not an estimate. Context evidence (local evidence) and [quality assessment](QUALITY.md) document the ablations and their limitations.

## Tool and write boundaries

| Capability | Actual behavior and audit finding |
|---|---|
| Closet retrieval | Owner path, ready garment filtering, explicit 500-record limit; no absent garment fabricated to fill a role. |
| Style memory / feedback | Saved preferences and positive/negative memories can influence context; explicit one-turn override bypasses taste. Historical/new-chat boundaries tested deterministically. No current evidence of long-term learned taste quality. |
| Outfit generation | Structured IDs are validated for ownership, role, constraints and availability. One repair within an attempt; the production retry wrapper allows at most four logical model calls and an 18-second deadline before starting another attempt. SDK transport retries are separate: the simulated 503 caused three transport attempts. |
| Explanation | Grounded selected-outfit explanation and deterministic fallbacks exist. Naturalness and practical claims still require real-model evaluation. |
| Save / wear / calendar | Explicit client actions plus guarded server persistence; stable IDs and transaction/idempotency tests. The calendar parser now requires an action instead of treating any mention of “worn” as permission to mutate state. |
| Wardrobe analysis | Pure inventory, coverage, combinations and gap evidence. Sampled combination totals are labeled samples, not the exact number of every possible outfit. Ready-to-wear and potential owned combinations are distinct. |
| Financial analysis | Deterministic confirmed records, integer minor units, separate currencies, recorded wear counts and privacy preference. Unknown cost is not zero. Named scopes are matched as words; ambiguous multi-brand requests clarify. Evidence now includes displayed garments from every currency. |
| Wishlist | Saved products remain unowned references. Reopened prices can be unknown; no stale price is presented as live. Styling uses current owned garments plus the saved idea. |
| Shopping / visual search | Explicit purchase intent, category and budget gates precede bounded searches. Same-request maps deduplicate search/detail calls. An unavailable selected owned item now stops editing before provider work. Permission to shop shoes does not silently authorize a trouser purchase. |
| Media | Temporary provider preview remains distinct from permanent storage. Safe variant name/label identity can persist; nested images/prices in that reference remain rejected. Provider-image permanent retention stays disabled. |

The financial and wardrobe handlers use templates rather than asking a language model to calculate values or choose purchase gaps. Their routing is keyword-based and can still need clarification. The explicit clarification for editing an owned role in a mixed outfit is a safe recovery, not a complete implementation of every conversational edit.

## Failure, privacy and diagnostic review

Unexpected graph/provider exceptions now return a generic public error in both graph runners. Selected-item diagnostics and missing-index warnings no longer echo the underlying exception. Known `HttpsError` messages remain feature-specific; this is not a claim that every historic endpoint's error surface has been redesigned.

Consent is checked at the callable and provider transport, including SDK retries. The actual iOS revocation was confirmed by a subsequent authenticated call returning `AI_CONSENT_REQUIRED` with zero added fixture-provider events. The security suites cover ownership, forged references, missing-parent descendants, transactions, revocation and rate limits. The test counts describe sampled boundaries, not a proof against every possible prompt injection or production configuration error.

The structured agent callable returns a completed response, while the client animates its presentation and loading state. This audit observed loading, keyboard/scroll interaction and retry recovery; it did not measure token-by-token streaming responsiveness of the separate legacy streaming endpoint. Production latency, model-token averages, real photographic coherence, and the effective deployed model/feature flags remain release evidence gaps.
