> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Bounded OpenAI text evaluation

**13 of 23 attempts** · estimated USD 0.07775700 · retained USD 1.0303545 · remaining USD 1.9696455. The remainder is unused authorization, not a new allocation. The gateway is stopped. No billing invoice was queried. All conservative holds remain.

## Reviewed before transmission

Official [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4), [standard prices](https://developers.openai.com/api/docs/pricing) and [Responses output accounting](https://developers.openai.com/api/reference/resources/responses/methods/create) were checked on December 7. Prices below are USD per million text tokens.

| Pinned snapshot | Input | Cached | Output including reasoning | Ceiling | Worst single hold |
|---|---:|---:|---:|---:|---:|
| gpt-5.4-mini-2026-03-17 | 0.75 | 0.075 | 4.50 | 20 | $0.096864 |
| gpt-5.4-2026-03-05 | 2.50 | 0.25 | 15 | 3 | $0.322880 |

The reviewed $3 plan bounds 20 mini and three full attempts at $2.905920 total, leaving $0.094080 even in that case. Expected coverage was 20 V2 turns across ten profiles with conditional comparisons. A turn can fan out to four requests. Each request, including any repair, needs its own reservation. Neither alternate plan was activated. The historical dry-plan fields execute=false and authorizationUSD=0 remain intact. The independent owner instruction is represented by the dedicated authorization (local evidence).

Each hold doubles the sum of full uncached input and all possible output. The guard uses serialized UTF-8 bytes for the entire request plus 4,096 framing allowance, at most 40,000 input and 4,096 output tokens. Text and structured format overhead are included. Oversized inputs, extra parts beyond limits, tools, images, nonstandard tiers and unknown model paths fail closed. No cache benefit, lower reasoning setting or partial completion is needed to stay within bounds. Dry proof (local evidence) and bounds (local evidence) include a preserved A1 transport exercise with no upstream request.

## Enforcement and actual costs

Only the local broker could send Responses text. It used a single timed fetch with redirects refused and SDK retries disabled. File locking, a synced atomic replacement and validation against a persistent authorization precede transmission. Unknown outcomes keep their reservation. Scenario gating and a short expiry stop stale work. Functions used controlled provider adapters. Frozen implementation (local evidence) · preflight (local evidence) · final ledger (local evidence).

All 13 were standard mini with a JSON schema, store disabled, no tools, no judge, no repair and no automatic retry. Response metadata records temperature 1, top-p 0.98, zero frequency and presence penalties, disabled truncation and payer openai. The estimate is a standard-rate equivalent. The payer field cannot establish a cash debit. Effective reasoning was none. All reported cached, cache-write and reasoning counts were zero. Raw usage sums to 66,980 input and 6,116 output. The estimate uses 750 and 4,500 nano-USD per token and is recomputed independently per result. The prior ledger stays separate at 17 calls, $0.21708375 estimated and $2.983669 retained. No live shopping, search, embedding or other paid service was used.
