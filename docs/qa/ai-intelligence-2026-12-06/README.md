> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# AURA end-to-end intelligence audit — December 6, 2026

## Executive summary

**The independent local audit and achievable corrections are complete. Overall beta readiness remains PARTIAL / NOT READY.** The current implementation is materially safer around explicit edits, negative feedback, financial scope, shopping persistence and unavailable garments. It has not established current live-model fashion quality, broad conversational reliability, or the proposed 95% / 4-of-5 behavioral targets.

Final validation: **1,076 Functions tests, 490 mobile tests and 145 authenticated emulator security/rules checks pass**. The new benchmark contains **213 asserted checks plus 36 explicitly unverified turn records across 249 records**, including twenty multi-turn sequences. The equivalent preserved-source comparison improved from **120 pass / 93 fail / 36 unverified** to **213 pass / 0 fail / 36 unverified**. This is deterministic helper/constraint evidence, not a live AI quality score. The initially held-out set passed 17/20, then 20/20 after fixes; it is now a regression set.

Actual iOS A–T flows were exercised with synthetic model/provider transport. Confirmed UI failures were reproduced and corrected: shopping replies now persist valid variant references without retaining catalog images; rediscovery no longer triggers calendar actions; deleted locked garments no longer silently become purchases; and an empty closet receives useful guidance. An upstream 503 recovers through Retry without a duplicated stored prompt/reply. Device-level network loss and true token streaming remain unverified.

**No paid/live model or shopping-provider request was made: USD 0 and zero Channel3 live credits.** Historical November 15 model outputs are assessed separately. A one-command future evaluation is prepared with a 30-attempt / $3 hard limit and a $2.5682 worst-case text reservation at reviewed prices; it was only run in plan mode. [Cost controls and exact command](LIVE_EVALUATION.md).

The original local QA state was restored and independently compared: **184 Firestore records, eight storage objects and two Auth accounts**. All synthetic profiles were removed; temporary services and the app are stopped. No deployment, push, TestFlight, production data/configuration, billing, notification or monitoring change occurred. Permanent provider-image retention and optional AI photo polishing remain disabled. Existing dirty work and AuraCard geometry were preserved.

## Report contents

- [Architecture, models, context and tool boundaries](ARCHITECTURE.md)
- [Benchmark design, all twenty conversation sequences and equivalent before/after evidence](BENCHMARK.md)
- [Confirmed defects, root causes, corrections and test integrity notes](DEFECTS.md)
- [Independent fashion/language review of historical model outputs and context ablations](QUALITY.md)
- [Regression commands/results, iOS A–T screenshots, performance and restoration](VERIFICATION.md)
- [Future live evaluation command, pricing and enforced limits](LIVE_EVALUATION.md)
- Changed-file manifest (local evidence), validation summary (local evidence), usage (local evidence), restoration (local evidence)

## Twenty separate verdicts

“PASS” applies only to the stated observed or deterministic scope. “PARTIAL” means meaningful evidence exists but the whole requested quality dimension is not established. Priorities describe remaining work; they do not turn missing evidence into a proven implementation failure.

### 1. AI architecture — PASS within source/local scope

The actual client routes, specialized handlers, bounded graph, model defaults, retrieval, validation and write boundaries are documented. It is deterministic orchestration with model generation, not unrestricted tool selection. Effective deployed overrides remain unverified. **P2:** reduce current/legacy routing duplication after feature freeze.

### 2. Fashion intelligence — PARTIAL

Twelve historical full-context outputs receive an independent eight-dimension review. They are generally plausible for the limited synthetic closet, with unsupported warmth/comfort claims and generic phrasing. Real fit, fabric, proportions, expressive silhouettes and current A–J behavior need new evaluation. **P1.**

### 3. Outfit compatibility — PARTIAL

Ownership, role composition, availability and explicit constraints pass deterministic checks. A combination validator and sample count cannot establish visually harmonious colors, patterns, silhouettes or intentional contrast across real photographs. **P1.**

### 4. Personalization — PARTIAL

Current instructions, negative feedback and one-turn overrides have targeted regression coverage. All ten profiles are isolated, but live differences in taste and long-term adaptation are unverified; some scale fixtures repeat garment types. **P1.**

### 5. Weather intelligence — PARTIAL

Typed weather precedence, laundry/cold constraints and the actual warm-layer UI path are covered. Historical rain/warmth wording exceeds known insulation/waterproofing evidence in places. Icy traction, prolonged outdoor walking and indoor transitions require practical review. **P1.**

### 6. Occasion understanding — PARTIAL

Office/date/dinner and other labels flow through deterministic context checks; historical examples have useful supporting evidence. Broad weddings, airports, concerts and dress-code ambiguity are not proven by fixture labels. **P1.**

### 7. Conversation memory — PARTIAL

Exact selected IDs, one-turn override and financial-context redaction are tested; conversation reopens after relaunch. Long-term learned preference quality and every product/history reference are unverified. **P1.**

### 8. Multi-turn intelligence — PARTIAL

Twenty recorded sequences include 83 asserted turns and 36 explicitly unverified turns. Actual simulator edit/save/reopen flows pass their observed scope. Selection of a referenced earlier option, reversal to previous shoes, bare product budgets and named-item resolution still need exact end-to-end evaluations. **P1.**

### 9. Outfit diversity — PARTIAL

Three different ID sets render in the simulator. The twelve historical full-context outfits contain no exact duplicate set, but commonly reuse boots/trousers; repetition can be appropriate to the closet and request. Five/seven-day diversity and real photographic distinction remain unverified. **P1.**

### 10. Natural-language quality — PARTIAL

Historical text is usually concise and garment-specific but has repeated generic phrases, superlatives and unsupported practical assurances. Offline response text is intentionally labeled synthetic and cannot establish conversational quality. **P1.**

### 11. Agent tool intelligence — PASS for covered deterministic routes

Thirty explicit advisory routing probes pass; financial/wardrobe answers avoid model/provider calls, ordinary closet requests do not authorize shopping, and provider work stops for stale owned selections. This is bounded keyword routing, not a measured 95% rate over unseen natural language. **P2:** broaden unseen routing/reference coverage.

### 12. Shopping intelligence — PARTIAL

Strict budget, currency, ownership and explicit purchase gates have regression/security coverage. Real iOS mixed outfits and wishlist styling work with fixtures; variant identity persists without catalog snapshots. Fresh relevance, stock/price correctness, provider failures and merchant behavior remain unverified in this zero-spend goal. **P1.**

### 13. Wardrobe reasoning — PASS for recorded-data calculations

Inventory, subtype counts, laundry-ready versus potential combinations, sampled gap evidence and rediscovery are grounded in current owned records. No purchase need is invented for the covered complete wardrobe. These outputs are not proof of stylistic taste or exhaustive combination enumeration. **P2:** incomplete metadata and sampled coverage remain explicit limits.

### 14. Financial intelligence — PASS for verified calculations

Confirmed acquisition amounts, separate currencies, recorded wear, hidden-money privacy, selected scope and unknown values are grounded deterministically. Seven actual J CPW values and their supporting IDs were independently verified against stored amounts/wears. Multi-brand ambiguity clarifies instead of silently choosing one. **P2:** unrestricted natural-language financial scope is not claimed.

### 15. Hallucination resistance — PARTIAL

Foreign/unknown garment IDs are rejected; unowned products remain unowned; unsupported financial numbers are not generated in covered checks. This does not certify every free-text model assertion, catalog description, comfort claim or adversarial prompt. **P1.**

### 16. Failure recovery — PARTIAL

Actual upstream 503/retry, missing categories and deleted selections recover without invented outfits or duplicate saves. Consent stops new requests. Device-network interruption, all timeout races and Release-runtime behavior still need validation; development deep-link/reload instability was observed and recovered. **P2.**

### 17. Security and privacy — PASS within tested local boundaries

All 145 actual emulator checks pass, including ownership, forged writes, consent, deletion, media boundaries and concurrency/rate limits. Actual UI consent withdrawal produces authenticated rejection with zero added provider events. No cross-user leakage was observed in this scope; this is not an exhaustive production security certification. **P1 release gate:** verify deployment/rules/configuration in an authorized release process.

### 18. iOS experience — PARTIAL

A–T were exercised on the real simulator with actual local Firebase. Core rendering, edits, saves, persistence, privacy and no-data behavior are evidenced. Reused authorized images, QA-only warning-overlay suppression, absence of physical-device/Release validation, and unmeasured true streaming limit the verdict. **P2.**

### 19. Live-model quality — PARTIAL / CURRENT QUALITY UNVERIFIED

No new live model run was authorized or performed. Twelve 21-day-old paired outputs are preserved and independently reviewed, with their narrower hard checks and original judge scores separated from current results. The future hard-capped runner is ready. **P1.**

### 20. Overall beta readiness — PARTIAL / NOT READY

Local corrections and the independent audit are complete, but the behavioral release targets are not established. Broad live quality, untouched held-out conversations, practical fashion review and the inherited production gates below remain. **P1.**

## Proposed beta targets and observed limits

| Target | What this audit can support |
|---|---|
| Zero cross-user leakage | No observed failure in the scoped ownership/security cases; no universal claim. |
| Zero fabricated closet IDs / unowned marked owned | Validator, ownership, mixed-save and actual card-ID checks pass; live free-text coverage remains limited. |
| Zero strict-budget violations | Deterministic shopping tests enforce exact minor-unit caps/currency, and actual fixture prices display correctly. No fresh merchant price claim. |
| Zero fabricated financial values | Existing financial scenarios plus seven independent J calculations pass; unknown prices/costs remain explicitly unknown. |
| Zero unauthorized provider requests / known consent bypasses | No live request occurred; actual revocation blocks a new authenticated call and transport gates are tested. |
| Zero duplicate saves per action | Actual one-action save produced one record; idempotency/concurrency regressions pass. Retry stored one user prompt and one successful reply. |
| 95% instruction / locked-garment adherence | Exact deterministic cases and one actual shoes-only edit pass; no statistically representative live rate established. |
| 95% correct conversation references | Not established; exact unresolved references and other unasserted turns are retained as unverified. |
| 95% relevant tool selection | Thirty deterministic routing probes pass; no general unseen-language rate established. |
| 95% weather/occasion compliance | Historical full-context hard checks pass 12/12 in their limited rubric; current live compliance is unverified. |
| Mean subjective quality ≥4/5 | Not established. Individual historical ratings are not a current aggregate or a human wearer study. |

## Prioritized release blockers

**P0:** No unresolved P0 was demonstrated in the tested local scope. This is not a statement about untested production behavior.

**P1:** Authorize and run a fresh bounded live evaluation, then independently assess current outputs and real garment images. Use an untouched hold-out set and exact multi-turn selection/reversion cases; establish the proposed adherence, weather/occasion and subjective targets without excluding failures. Review unsupported rain/warmth/comfort claims and cold-weather footwear practicality. Verify production model/feature configuration, deployed rules/indexes/secrets and physical-device/Release behavior through the normal authorized release process. Resolve provider-data retention/history permissions before enabling durable provider media/history; validate fresh offers and any monitoring/push lifecycle before enabling them.

**P2:** Reconcile the three pre-existing standalone shopping benchmark contracts; keep their failures visible meanwhile. Broaden mixed-outfit owned-role edits, incomplete metadata, financial phrasing, sparse closets and device-network recovery. Investigate development startup/deep-link/large-list behavior and measure real transport/token latency, memory and cost. Review production SDK retry/output ceilings separately from the stricter future-evaluation harness.

**P3:** Improve readability and consolidation of duplicated client/server intent rules after feature freeze, and reduce remaining lint/dependency warnings without unrelated behavioral churn.

## Preserved prior acceptance

The audit read and builds on the seven existing reports: [Channel3 primary](../channel3-primary-2026-12-04/README.md), [shopping](../channel3-shopping-2026-12-04/README.md), [visual search](../channel3-visual-2026-12-04/README.md), [stylist](../channel3-stylist-2026-12-04/README.md), [wardrobe intelligence](../wardrobe-intelligence-2026-12-04/README.md), [wishlist](../wishlist-intelligence-2026-12-05/README.md), and [financial](../wardrobe-financial-2026-12-05/README.md). Their earlier authorized live results remain historical evidence. This audit does not reopen resolved local credential blockers, repeat their credit allocations, or claim their production release gates are completed.
