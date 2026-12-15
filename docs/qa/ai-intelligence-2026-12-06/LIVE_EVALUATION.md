> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Future live evaluation — prepared, not executed

This audit made **zero live model or shopping-provider requests**, consumed **zero Channel3 live credits**, and spent **USD 0**. Usage evidence (local evidence) counts 16 synthetic generation responses, 169 synthetic embedding operations, three simulated failing model transport attempts, and five synthetic Channel3 responses during this goal. These are integration exercises, not real model inference or invoices.

## Reviewed prices and hard limits

Standard text pricing checked December 6, 2026, per one million tokens:

| Pinned model | Input | Cached input | Output |
|---|---:|---:|---:|
| `gpt-5.4-mini-2026-03-17` | $0.75 | $0.075 | $4.50 |
| `gpt-5.4-2026-03-05` | $2.50 | $0.25 | $15.00 |

Sources: [GPT-5.4 mini model documentation](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [GPT-5.4 model documentation](https://developers.openai.com/api/docs/models/gpt-5.4). Reservations use uncached input rates and standard service, without assuming cache discounts. Recheck pricing before a later authorized run; these figures do not cover a different endpoint, region, model or pricing tier.

The six-case paired evaluation makes 18–30 attempts: two context arms per case, at most one repair per arm, and one separate blinded judge per case. At a 65,536 conservative input-token ceiling and a 2,048 output/reasoning-token ceiling, the worst-case full-suite reservation is **$2.5682**, below the explicit **$3 / 30-attempt** hard limits. The plan was run locally without `--confirm-spend` and sent nothing. The original 32,768 input ceiling was too small for several prompt/repair constructions; the supplied command uses the verified larger bound.

## Exact command for a future authorized run

Run from the repository root only after a new live-testing budget is authorized and `OPENAI_API_KEY` is available securely in the shell. This command was **not executed** during the audit:

```sh
npm --prefix functions run build && node functions/scripts/runAuraLiveEval.cjs --confirm-spend --cases cold-dinner-unstated-weather,rainy-commute-office,laundry-plus-cold,avoided-colour-orange,fit-preference-relaxed,typed-weather-overrides-live --generation-model gpt-5.4-mini-2026-03-17 --judge-model gpt-5.4-2026-03-05 --max-requests 30 --max-usd 3 --max-input-tokens 65536 --max-output-tokens 2048 --output [local path]
```

Omit `--confirm-spend` for a zero-request plan. The output path must be new: an existing usage ledger is deliberately refused. A failed or interrupted run keeps its reservations; inspect it rather than silently restarting with a fresh budget. Limits apply to this process/run, not unrelated processes or later separately authorized runs.

## Enforcement and remaining evaluation work

[Runner](../../../functions/scripts/runAuraLiveEval.cjs), budget transport (local evidence), and 12 regression tests (local evidence) enforce synchronous reservation before network I/O, concurrent request/spend checks, persistent atomic private ledger writes, exclusive run locks, no automatic SDK retries, 60-second transport timeouts and failure-attempt accounting. Only reviewed models and standalone text requests are allowed; tools, images, external conversation state, background and nonstandard service tiers are rejected. UTF-8 request/schema bytes plus 4,096 framing units conservatively bound input; the additional 100,000 ceiling avoids larger-context pricing assumptions. Output tokens are explicitly capped, and `store:false` is sent.

Reported provider usage can estimate actual token cost after a run but is not an invoice. Unknown/error usage remains incomplete and reserved. No API key, provider response body or raw provider exception is written to the ledger. Synthetic tests exercise the safeguards; no billing or payment settings were modified.

This smoke evaluation is intentionally smaller than the 249-case deterministic suite. It cannot certify all A–J profiles, twenty multi-turn conversations, five/seven-day diversity or the full 95% / 4-of-5 beta targets. A subsequent authorized evaluation needs a fresh untouched set, component-specific context ablations, explicit reference/reversion turns, diverse occasions and silhouettes, real garment photographs, winter practicality review and independent human assessment. Historical output ratings are kept separately in [QUALITY.md](QUALITY.md).
