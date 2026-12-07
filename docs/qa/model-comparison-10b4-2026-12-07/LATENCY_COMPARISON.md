# Comparable latency

| Measure | Mini | Luna | Sol | Astra |
| --- | --- | --- | --- | --- |
| Attempts | 19 | 19 | 19 | 19 |
| Mean body bytes | 20449 | 20444 | 20425 | 20438 |
| Median generation seconds | 3.5364 | 6.5082 | 11.4102 | 10.281 |
| Median validation ms | 28.8552 | 28.835 | 29.5444 | 29.7327 |
| Median total seconds | 3.7475 | 6.5434 | 11.6543 | 10.3191 |
| Maximum total seconds | 6.9365 | 20.057 | 19.1608 | 22.3253 |

Intervals cover prompt construction inside the loaded harness, wall time from direct HTTPS dispatch through response read, and a replay of schema validation, semantic validation and final display construction after the response. Totals add those three intervals. They exclude process startup, replay setup, ledger writes, emulator transport, retrieval and screen rendering. Non-streaming Responses provides no first-token time here. All 19 attempts count, even when the card was blocked. The same four-arm concurrent pattern was used with rotating start order. Mini alone passed the median target. These small, clustered samples cannot estimate production percentiles.
