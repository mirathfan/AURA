# Proposed matched reasoning-effort comparison

**Ready for a separately authorized preflight. Current authorization is $0.00.** The [manifest](evidence/future-plan.json) and [dry-run program](../../../scripts/application-intelligence-10b5/future.py) have no provider dispatch. Production model selection, optional polishing and hybrid routing are unchanged.

| Evaluation arm | Reasoning | Historical median | Historical cost per 1,000 |
| --- | --- | --- | --- |
| gpt-5.4-mini-2026-03-17 | none | 3.75 s | $5.10 |
| gpt-6-luna | low | Unmeasured | Unmeasured |
| gpt-6-luna | medium | 6.54 s | $0.87 |
| gpt-6.2-sol | medium | 11.65 s | $14.02 |

The generator supplies explicit occasion and context fields to hold the model inputs fixed. In the future preflight, also verify the public parser on the exact prompts.

Fourteen ordered inputs include two zero-dispatch controls and twelve matched generation cases. Four new prompts cover a bookshop presentation, a client meeting before a performance, hosting in a warm kitchen, and a gallery with plans afterwards. The remaining cases cover small and large wardrobes, professional, relaxed and feminine styling, exact selection and shoe edits, critique, a cold edit, wet walking, and three distinct looks. The local refusal and sparse-closet gates must complete without model work.

Freeze the same inventory, prompt, candidate IDs, predecessor responses, rubric, structured schema, token caps and ordering across the four arms. For conversation edits use the same frozen Luna predecessor for every arm. Prompt-specific targets, individual source and per-arm request body hashes, inventory, rubric and code hashes are in the manifest. Rebuild Functions before regenerating it. The four new prompts have no recorded model responses.

| Future ceiling | Matched paid groups | Max initial requests | Two free gates | Conservative upper estimate |
| --- | ---: | ---: | ---: | ---: |
| $1 | 7 | 28 | Included | $0.925913625 |
| $2 | 12 | 48 | Included | $1.541992500 |
| $3 | 12 | 48 | Included | $1.541992500 |

**$2 is the smallest proposed ceiling that covers the full comparison.** $1 supports a narrower screen. The estimate reserves serialized request bytes plus 4,096 as a conservative input allowance, the short-cache-write rate, and the full output cap (3,072 or 4,096 tokens). It does not fund retries, repairs or unplanned cache tiers.

Before authorization is used, independently verify official model access, supported effort, current input/output/cache prices, default service tier, request size and maximum billable output. Recalculate the manifest if anything changes. Reserve a whole matched group atomically before sending any member. Stop on missing price, failed local gate, insufficient ceiling, unpinned inputs or unmatched model configuration. Keep failed rows and separately report billed usage, repair attempts, refusal attempts, latency and instruction adherence. Blind fashion and language ratings before unblinding. No new live score, latency, or pricing claim is made here.
