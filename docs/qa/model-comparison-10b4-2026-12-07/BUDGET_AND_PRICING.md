# Dedicated USD 5 cap

[Initial plan before access check](evidence/pre-access.json) and [frozen dry plan](evidence/freeze.json) precede paid generation. GET /v1/models was the sole discovery query. Four initial groups covered personal style, celebration, snow and work with an actual dry bound of $1.84618775. The conditional plan was 19 groups of four, spanning eight synthetic profiles, subject to each entire group fitting before any dispatch. The independent group maximum of $0.76028 uses 40,000 input and 4,096 output tokens across all four arms.

## Standard USD per million tokens

| Model | Ordinary | Cached | 30m write ceiling | Output | Max USD per call |
| --- | --- | --- | --- | --- | --- |
| [Mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | 0.75 | 0.075 | 0.75 | 4.5 | 0.048432 |
| [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) | 0.1 | 0.01 | 0.125 | 0.5 | 0.007048 |
| [Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol) | 2.0 | 0.1 | 2.5 | 10.0 | 0.140960 |
| [Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra) | 8.0 | 0.4 | 10.0 | 40.0 | 0.563840 |

Ordinary input equals input less cache reads and writes. [Short cache writes](https://developers.openai.com/api/docs/guides/prompt-caching) were charged at the write rate, reads at the cached rate. All returned 12-hour counts were zero. Mini reported no writes. Output includes [reasoning tokens](https://developers.openai.com/api/docs/guides/reasoning) once. No separate judge, batch, priority, file, image or tool charges.

## Enforcement and reconciliation

An independent private SQLite ledger uses synchronous FULL, immediate transactions, unique scenario/model pairs and unique body hashes. Each matched group reserves its maximum together, then claims individual dispatches once before direct HTTPS. The transport has no automatic retries. UTF-8 size bounds ordinary text tokens, with 4,096 additional tokens for wrapping and schema overhead. Text-only requests are capped at 35,904 bytes plus that margin. Single answers allow 3,072 output tokens and multi-look answers 4,096. These are deliberately conservative short-context bounds for the frozen schema. Every observed input was checked against its reservation.

Only completed, known-model, default-tier responses with consistent usage reduce the hold. Uncertain outcomes retain full exposure. Upper accounting prices all input at the maximum short-write rate, even cache hits. Offline reconciliation verified every returned cache split and all 76 held amounts against private per-request hashes. No failed transport, retries, paid repairs, ledger resets or other paid providers. The T8 stop occurred before any transmission. Ledger integrity passed and all 76 rows settled. Historical ledgers retained their hashes.

Estimated **$1.386811585**, upper **$1.666385500**, authorization remaining against the upper **$3.333614500**. Estimates exclude taxes and account-specific adjustments. This authorization has finished. Do not reuse the remainder.
