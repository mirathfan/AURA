> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Latency and cost by acquisition path

**Both native speed targets missed.** Primary paid median 7.043s and maximum 16.463s against targets below 5s and 10s. Original 17 paid turns measured 7.224s and 16.149s. The combined new paid sample reached 7.043s and 16.463s. Unequal scenarios, model mix, output length and local startup effects limit inference.

| Cohort | n | Input | Output | Mean total tokens | Mean USD | Usage USD | Upstream median / max s | Native median / max s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| V2 | 7 | 32303 | 3310 | 5087.6 | 0.00558889 | 0.03912225 | 4.734 / 12.197 | 7.043 / 16.463 |
| Comparison | 6 | 34677 | 2806 | 6247.2 | 0.00643913 | 0.03863475 | 4.207 / 9.932 | 6.783 / 13.893 |
| All paid | 13 | 66980 | 6116 | 5622.8 | 0.00598131 | 0.077757 | 4.243 / 12.197 | 7.043 / 16.463 |

The six prompts with generation on both runs averaged 9890.3 → 6247.2 total tokens. Their native median was 7.338s → 6.783s. The same eight prompts including newly local actions show 7.338s → 5.353s. Matched pairs (local evidence) show changes in routing and models. The previous 31.50% reduction was a same-candidate serialized-byte experiment. The token figures here come directly from API usage.

V2 cost per attempted interaction including denials and local actions was $0.00195611. All 28 planned turns cost $0.00277704 each on average. Save excluded. A3 selection took 982 ms and A5 undo took 3,794 ms. They avoid generation, but undo is far from immediate. Nine V2 turns used local decisions or fixtures and four hit the input guard. None of these 13 are in the primary speed sample.

## Attempt measurements

All times in ms. The broker measures through body completion. Header arrival is recorded as firstByteMs and is not time to first token. The calls did not stream. Native measurement brackets the actual handler and capture wait, including validation, bridge overhead and persistence, excluding manual typing and screenshots. Residual subtracts upstream duration and cannot isolate CPU time. A separate exact validation-complete timestamp was unavailable. Node timings and final handler time (local evidence) give intermediate evidence and an upper bound. No upstream transport errors or reported structured validation failures occurred. Semantic failures are reviewed independently.

| # | Turn | Bytes | In | Out | Upstream | Residual | Native | Est. $ | Hold $ | Running $ | Left $ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 10B2v2-A-1 | 26671 | 5676 | 1098 | 12197 | 4266 | 16463 | 0.00919800 | 0.0830145 | 0.0830145 | 2.9169855 |
| 2 | 10B2v2-A-2 | 29150 | 6291 | 375 | 3284 | 1396 | 4680 | 0.00640575 | 0.0867330 | 0.1697475 | 2.8302525 |
| 3 | 10B2v2-H-1 | 17648 | 3701 | 406 | 7330 | 3413 | 10743 | 0.00460275 | 0.0694800 | 0.2392275 | 2.7607725 |
| 4 | 10B2v2-H-2 | 19615 | 4152 | 389 | 5051 | 1299 | 6350 | 0.00486450 | 0.0724305 | 0.3116580 | 2.6883420 |
| 5 | 10B2v2-E-2 | 15812 | 3302 | 316 | 3891 | 3152 | 7043 | 0.00389850 | 0.0667260 | 0.3783840 | 2.6216160 |
| 6 | 10B2v2-C-1 | 17904 | 3738 | 404 | 4734 | 3163 | 7897 | 0.00462150 | 0.0698640 | 0.4482480 | 2.5517520 |
| 7 | 10B2v2-I-1 | 25609 | 5443 | 322 | 3544 | 1082 | 4626 | 0.00553125 | 0.0814215 | 0.5296695 | 2.4703305 |
| 8 | comparison-A1 | 28559 | 6098 | 393 | 4171 | 1004 | 5175 | 0.00634200 | 0.0858465 | 0.6155160 | 2.3844840 |
| 9 | comparison-A2 | 29527 | 6332 | 930 | 9932 | 3961 | 13893 | 0.00893400 | 0.0872985 | 0.7028145 | 2.2971855 |
| 10 | comparison-A4 | 30345 | 6576 | 356 | 4033 | 1248 | 5281 | 0.00653400 | 0.0885255 | 0.7913400 | 2.2086600 |
| 11 | comparison-A6 | 29742 | 6432 | 383 | 4014 | 4588 | 8602 | 0.00654750 | 0.0876210 | 0.8789610 | 2.1210390 |
| 12 | comparison-holdout-rain | 17595 | 3683 | 395 | 4375 | 1050 | 5425 | 0.00453975 | 0.0694005 | 0.9483615 | 2.0516385 |
| 13 | comparison-holdout-override | 25990 | 5556 | 349 | 4243 | 3898 | 8141 | 0.00573750 | 0.0819930 | 1.0303545 | 1.9696455 |

Per-attempt configuration and usage (local evidence) · Reconciliation (local evidence) · Four pre-transmission denials (local evidence).
