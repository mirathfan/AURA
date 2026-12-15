> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Cumulative cost and measured latency — December 7, 2026

**Enforcement PASS; efficiency PARTIAL.** One original authorization and ledger cover the entire phase, initial calls, retests, failures and any retries. No replacement budget or reset was used. The final ledger retains all reservations even after accurate usage arrives. Paid execution stopped with the gateway disabled and then its process stopped.

- Authorized ceiling: **$3.00 and 30 upstream attempts**.
- Actual upstream attempts: **17** (13 baseline, 4 retest/holdout).
- Retained conservative upper bound: **$2.983669**.
- Token-price estimate from complete usage: **$0.21708375**, not an invoice or confirmed charge.
- Remaining conservative authorization: **$0.016331**; 13 count slots remain but are unusable under the configured safe reservation.
- Tokens: **155,103 input**, of which **19,712 cached**; **7,436 output**, including **0 reported reasoning**. All 17 report complete usage.
- Standard estimate per paid evaluated interaction: **$0.01276963** (sum / 17), selected local sample only.
- Live Channel3 / SerpApi / other paid provider calls: **0**. No purchase or paid overage.

## Guard implementation and dry proof

`cumulativeEvalBudget.cjs` uses atomic exclusive locking, durable write/rename, a persistent authorization marker and integrity checks. Deleting or moving the ledger cannot silently recreate authorization. The full serialized UTF-8 request byte count plus 4,096 overhead bounds input; supported context is capped at 100,000. Model IDs and current pricing are pinned. Maximum output is 4,096 including reasoning, with twice uncached published price reserved before the single upstream fetch. Cached-input discounts only affect the reported estimate; they do not refund the retained ceiling. Unknown/missing usage, ambiguous failures and model/usage-bound mismatch fail closed or retain the full reserve. Concurrency, crash/reset resistance, missing usage and transport gating have deterministic tests.

Zero-cost dry evidence was required before live mode. The broker verifies a frozen scenario hash and proof; dry request records (local evidence) show no upstream call. Initial empty-memory embedding requests were blocked, then represented with explicit zero-cost fixtures. No paid judging call occurred. The heat request was denied before upstream reservation/transmission because the remaining authorization could not cover it. Its app error is preserved rather than counted as model output.

All observed Responses requests were **non-streaming**. First-body-byte measurements are not token TTFT and are usually close to completion. The app may stream/animate already-produced text; this run does not establish real upstream token streaming. Time-to-validated-card is not independently instrumented; native completion includes state update and a 300 ms harness capture settle. Median native duration is **7.224 s**, range **3.433–16.149 s**; model median **3.669 s**, range **2.408–9.982 s**. Local Debug emulator and fixture conditions cannot guarantee production latency.

## Per-attempt accounting

Input includes cached tokens; reasoning is included in output, not added twice. Table reservation amounts are rounded to six decimals; the ledger retains exact integer nanodollars. “Remaining” is the cumulative retained reservation remainder.

| # | Scenario | Model | Input | Cached | Output | Reasoning | Reserved USD | Usage estimate USD | Remaining USD | Model ms | First body byte ms | Native ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | A1 | mini | 9107 | 0 | 353 | 0 | 0.106202 | 0.00841875 | 2.893798 | 3790 | 3785 | 7659 |
| 2 | A2 | mini | 9581 | 0 | 872 | 0 | 0.109063 | 0.01110975 | 2.784735 | 6255 | 6253 | 7451 |
| 3 | A3 | 5.4 | 13896 | 0 | 649 | 0 | 0.459855 | 0.04447500 | 2.324880 | 8543 | 8540 | 11546 |
| 4 | A4 | mini | 9715 | 0 | 309 | 0 | 0.109715 | 0.00867675 | 2.215165 | 2943 | 2941 | 4341 |
| 5 | A5 | mini | 9608 | 0 | 321 | 0 | 0.108882 | 0.00865050 | 2.106283 | 2745 | 2744 | 3933 |
| 6 | A6 | mini | 9069 | 0 | 318 | 0 | 0.105430 | 0.00823275 | 2.000853 | 2442 | 2441 | 3814 |
| 7 | D1 | mini | 5315 | 0 | 305 | 0 | 0.080072 | 0.00535875 | 1.920781 | 3669 | 3667 | 7578 |
| 8 | D2 | mini | 5904 | 0 | 317 | 0 | 0.083804 | 0.00585450 | 1.836978 | 2481 | 2478 | 3433 |
| 9 | D3 | mini | 5986 | 0 | 310 | 0 | 0.084336 | 0.00588450 | 1.752642 | 2408 | 2407 | 3513 |
| 10 | D4 | 5.4 | 10788 | 5888 | 613 | 0 | 0.393220 | 0.02291700 | 1.359422 | 8650 | 8648 | 11850 |
| 11 | C1 | mini | 8369 | 0 | 326 | 0 | 0.101106 | 0.00774375 | 1.258316 | 2630 | 2629 | 3777 |
| 12 | C4 | mini | 9312 | 0 | 308 | 0 | 0.107046 | 0.00837000 | 1.151270 | 2522 | 2519 | 3733 |
| 13 | B1 | 5.4 | 13476 | 5888 | 630 | 0 | 0.452590 | 0.02989200 | 0.698680 | 8535 | 8533 | 11683 |
| 14 | retest-A4 | mini | 9825 | 0 | 383 | 0 | 0.110674 | 0.00909225 | 0.588005 | 4388 | 4386 | 7366 |
| 15 | retest-D3 | mini | 6193 | 0 | 363 | 0 | 0.085760 | 0.00627825 | 0.502246 | 3611 | 3408 | 4830 |
| 16 | holdout-rain | 5.4 | 10230 | 7936 | 676 | 0 | 0.381935 | 0.01785900 | 0.120311 | 9982 | 9981 | 16149 |
| 17 | holdout-override | mini | 8729 | 0 | 383 | 0 | 0.103980 | 0.00827025 | 0.016331 | 3905 | 3902 | 7224 |

## Efficiency findings

A3 originally used full GPT-5.4 to acknowledge a selection ($0.044475 estimated); the corrected local selection used zero model calls. Exact shoe undo also now uses zero calls. Empty-memory retrieval no longer requests an embedding. Legacy full-model context is expensive and consumed disproportionate conservative allocation. Shorter, correctly scoped prompts and reliable deterministic routing would improve both latency and evaluation coverage without changing the default model blindly.

No cache hit is inferred merely from repeated output. Reported cached input totals come from actual provider usage. Repeated C2/C3 shopping behavior is fixture/cache evidence, not paid catalog consumption. Reusing selected/undo state is a local action, not a model cache. This sample supports its own measured costs only; no guaranteed production operating-cost projection is made. The evaluation ledger is not a production global spend circuit breaker; that earlier release blocker remains.

Pricing sources and exact snapshots are in [MODEL_CONFIGURATION](MODEL_CONFIGURATION.md). Full costs and proof hashes are in cost-ledger.json (local evidence).
