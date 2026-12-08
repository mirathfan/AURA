> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Independent comparison plan · execution disabled

**Design ready for independent review. Execution requires new authorization and a reviewed broker.** No model or account API was queried. No production default changed. The request library and pricing calculation (local evidence) contain 12 hashed synthetic inputs, scoring criteria, integer reservations and execute=false.

## Effective generation model

All 13 prior paid requests asked for gpt-5.4-mini and returned **gpt-5.4-mini-2026-03-17**. They used the default tier, structured JSON and reasoning none. Recorded totals were 66,980 input and 6,116 output tokens, zero cached and zero reasoning tokens. The earlier response defaults included temperature 1 and top_p 0.98. Do not force these sampling controls on a model that does not support them. Per-call hashes, reasoning and timing (local evidence) identify each response.

|Attempt|Scenario|Input|Output|
|---:|---|---:|---:|
|1|10B2v2-A-1|5676|1098|
|2|10B2v2-A-2|6291|375|
|3|10B2v2-H-1|3701|406|
|4|10B2v2-H-2|4152|389|
|5|10B2v2-E-2|3302|316|
|6|10B2v2-C-1|3738|404|
|7|10B2v2-I-1|5443|322|
|8|comparison-A1|6098|393|
|9|comparison-A2|6332|930|
|10|comparison-A4|6576|356|
|11|comparison-A6|6432|383|
|12|comparison-holdout-rain|3683|395|
|13|comparison-holdout-override|5556|349|

The graph reads AURA_OUTFIT_GENERATION_MODEL and defaults to gpt-5.4-mini. The previous evaluation broker pinned the snapshot. Legacy askAura and askAuraStream also contain gpt-5.4 routes, with zero paid full-model responses in this cohort. AURA_EMBEDDING_MODEL defaults to text-embedding-3-large for retrieval. AURA_EVAL_JUDGE_MODEL defaults to gpt-4.1-mini for the optional judge. Neither is an alternative stylist generation override.

## Compatibility and price review

The official model pages document Responses and structured output capability. These are standard short-context USD rates per million tokens, reviewed December 7, 2026. Public listing does not establish project access, a working schema for this exact account or a quality preference.

|Official source|Input|Cached read|Short cache write|Output|Reasoning|
|---|---:|---:|---:|---:|---|
|[GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini)|0.75|0.075|Use input|4.50|none by default, low through xhigh available|
|[GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna)|0.10|0.01|0.125|0.50|none, low, medium by default, high, xhigh, max|
|[GPT-6.2 Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol)|2.00|0.10|2.50|10.00|none rejected. Omit effort and record effective setting.|
|[GPT-6.2 Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra)|8.00|0.40|10.00|40.00|none rejected. Omit effort and record effective setting.|

Use the Responses API and identical stored input, instructions and text.format schema across arms. Leave optional sampling and reasoning arguments unset for the primary default-settings comparison. This compares effective defaults, including unequal reasoning. Record actual effort and billed reasoning tokens. A separately budgeted matched-effort study would require a common supported level. See [OpenAI reasoning guidance](https://developers.openai.com/api/docs/guides/reasoning?api-mode=chat).

## Zero-cost dry plans

|Future ceiling|Cases for each of four models|Max output per request|Requests|Conservative hold|
|---|---|---:|---:|---:|
|$1|E-2|2,048|4|$0.78896025|
|$3|H-1 and H-2|4,096|8|$2.124085|
|$5|A-1, A-2, H-1 and I-2|3,584|16|$4.843045|

Each alternative is independent. The $5 plan with 4,096 output would reserve $5.068325 and was rejected. The offline calculator (local evidence) uses serialized UTF-8 bytes plus 4,096 framing and 128 extra, no assumed cache discount, the short-write or input rate and the full output cap including reasoning, all doubled. No long cache, paid tools, judge, unplanned retries or overflow. Measure the actual serialized request again and reserve before every attempt. Fail closed on unknown rates, model drift, over-limit bodies or missing usage. These plans are small pilots with no power to establish a universal winner.

## Independent procedure

1. Reconfirm pricing, account access, allowed model snapshots, schema and usage accounting under a new approval. The historical broker only allows the reviewed mini and full snapshots. Create a separate allowlisted budget ledger. Do not draw on the historic balance.
2. Check fixture hashes, freeze candidate order, constraints, history, prior base and raw inputs. Randomize model order within each case, blind identifiers for review and preserve failures. Evaluate raw responses and the same validator's final outputs separately. Do not reroll poor answers.
3. Apply the attached 18 fashion and 11 language dimensions, personal alignment and coherence, weather truth, lock fidelity, exact roles, cross-turn continuity, invented items and refusal compliance. Any unauthorized call, wrong durable action, invented ID or fabricated edit is a veto. Report omissions and truncation separately.
4. Capture latency, input, cached, write, output and reasoning tokens, total cost and cost per completed interaction. Compare matched cases and show denominators. Frozen predecessor turns isolate response quality. A later independently budgeted closed-loop run must measure divergent follow-ups, cancellation and recovery.

None of the proposed ceilings is spending authority. The only current authorization is $0.00.
