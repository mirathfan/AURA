> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Actual model configuration and architecture — December 7, 2026

## Observed execution path

The private simulator build calls the existing `app/(tabs)/ai.tsx` `handleAsk`. Only synthetic authentication/weather and command capture are injected. It uses production classification, conversation construction, Firebase callables, retrieval, prompts, validation, persistence and rendering. The ordinary root source is not replaced with evaluation prompts. The evaluation transport adds a conservative output ceiling and pins the resolved model snapshot; it does not add fashion instructions beyond the actual source fixes being assessed.

Client routing: `auraChatHelpers.ts`, `auraAgentActions.ts`, shared financial/wishlist/wardrobe intent parsers and `auraConversationIntent.ts`. Server: `agentCallables.ts` → financial → wishlist → wardrobe analysis → stylist shopping → bounded closet graph. Deterministic routes can return without a model. The graph owns retrieval, candidate selection, generation, validation/repair and sanitization. Legacy general stylist calls use `askAura.ts`, which has different instructions and rendering. This difference mattered in A3, D4, B1 and the rain holdout.

| Concern | Actual boundary |
|---|---|
| Auth, consent, ownership | Authenticated emulator callable UID; AI consent checked; user-scoped documents; output IDs validated against eligible owned inventory |
| Context | Client recent conversation 12 turns; agent recent turns bounded to 8, prior outfit references to 8, selected IDs to 12; server query 2,000 chars and recent text 1,200 chars/turn |
| Candidate selection | Production retrieval/lexical fallback on unindexed synthetic closets; configured maximum 8 candidates/category; all selected IDs recorded |
| Generation | Structured JSON schema, typically 1–3 requested outfits; configured default maximum 5; actual A2 returns 3 |
| Repairs | Existing generation path can fan out up to 4 model requests; no repair fan-out occurred in the 17 upstream attempts |
| Memory | Saved profile preferences plus relevant stored style memories; new empty-memory preflight skips query embedding when there is nothing to search |
| Laundry / worn state | Actual availability filtering and recorded wear metadata; no returned laundry ID; diversity/older wear reasoning remains incompletely exercised |
| Weather / occasion | Controlled synthetic temperatures supplied through normal weather interface; instructions and garment metadata influence selection; inferred tags are not evidence of protection |
| Financial context | Deterministic stored-record arithmetic; financial turns removed from later external stylist context; hidden-money setting checked |
| Shopping | Actual provider adapter with authorized local response fixtures and original quota enforcement; no real catalog egress |
| Rendering | Existing AuraCard components/geometry, structured agent or legacy card, with corrected action and unowned-product explanatory copy |

## Models and effective parameters

Official pricing checked December 7, 2026. [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini): `gpt-5.4-mini-2026-03-17`, $0.75 input / $0.075 cached input / $4.50 output per million tokens. [GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4): `gpt-5.4-2026-03-05`, $2.50 / $0.25 / $15.00. Thirteen attempts used mini; four used full GPT-5.4. Default production model selection was not changed.

All observed upstream requests are non-streaming Responses requests (`stream` absent/false), `store:false`, standard service tier, maximum 4,096 output tokens imposed by the evaluation broker. No temperature or reasoning override was added. The effective default reasoning level is none; all reported reasoning counts were zero. [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) output limits include reasoning tokens. [Reasoning billing](https://developers.openai.com/api/docs/guides/reasoning) is counted as output, not charged twice. [Official pricing](https://developers.openai.com/api/docs/pricing) can include applicable processing uplifts; the 2× conservative reservation covers the documented uplifts used in this evaluation's check.

SDK retries are zero. The gateway performs one upstream fetch per pre-reserved attempt, disallows redirects and uses a 60-second timeout. Every request body and resulting token usage is in model evidence (local evidence). Real system instructions can be inspected there; they were not reconstructed for this report.

## Isolation and flags

Firebase uses fresh `demo-aura-local` data. Auth/Firestore/Storage/Functions are local. The real OpenAI credential is read only by the local broker; emulator and native processes use non-billable local gateway credentials. Non-loopback provider traffic is blocked by the private fixture boundary. Native external fetches are also denied. Initial memory embedding attempts were blocked in the zero-cost rehearsal; 13 later embedding operations used explicit local vectors (zero upstream embedding calls), including offline save feedback. These are not evaluated semantic retrieval quality.

Agent and stylist-shopping flags are enabled. Channel3 remains the primary adapter but is intercepted locally. Product search was mistakenly disabled during C2/C3 baseline, then enabled in the private harness for fixture checks. This is disclosed as a harness limitation, not counted as live catalog success. Wishlist fixture rights were enabled solely for authorized test images/history; permanent provider-image retention and optional photo polishing remain disabled. No production configuration was changed.
