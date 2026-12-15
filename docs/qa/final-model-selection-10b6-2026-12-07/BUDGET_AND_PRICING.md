# Budget and pricing
The owner authorized a fresh USD 2.00 cumulative limit. The dry run reserved USD 1.541992500 before any live dispatch. All 48 Responses POSTs completed and had authoritative usage. The two local gates, authenticated model listing and offline reviewer added no generation cost. Estimated spend was **$0.228706490**. Conservative settled exposure was **$0.264474500**. Unused authorization against that upper bound was **$1.735525500**. These are token-price estimates, not an account invoice. This phase has ended.

| Standard USD per million tokens | Ordinary input | Cached input | Maximum short write | Output including reasoning |
| --- | ---: | ---: | ---: | ---: |
| [Mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | 0.75 | 0.075 | 0.75 | 4.50 |
| [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) | 0.10 | 0.01 | 0.125 | 0.50 |
| [Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol) | 2.00 | 0.10 | 2.50 | 10.00 |

The [cache guide](https://developers.openai.com/api/docs/guides/prompt-caching) confirms the default short retention. Every returned 12-hour write count was zero. The estimate prices ordinary input, cache reads and short writes separately and includes reasoning in output once. Conservative settlement charges every input token at the maximum short-write rate. Each original reservation used the exact serialized UTF-8 length plus 4,096 for framing and the full 3,072 or 4,096 output cap. All inputs stayed below the 40,000-token bound.

Private SQLite transactions reserved the matched groups together, then claimed each exact SHA once, with synchronous durable writes and unique keys. The live path uses direct TLS to api.openai.com without SDK retries, redirects, tools, images or repair dispatch. Unconfirmed usage retains the original hold. All 48 claims settled. Restart, concurrent claim, cap rollback and unsigned-body tests passed. [Freeze](evidence/freeze.json), [usage and running exposure](evidence/requests.json), [historical ledger preservation](evidence/preservation.json). No external judge, Channel3 credits, SerpApi calls or other paid providers were used.
