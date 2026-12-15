# Generation-only USD projections

Multiply active users by paid generations per user per month by the observed estimate per successful API generation. Light assumes 10, average 30, heavy 100. Change the inputs in the [offline calculator](../../../scripts/model-comparison-10b4/verify.py) via command arguments. Cost assumes the same mix of output sizes, cache hits, first attempts and reasoning. Extra routing or repair calls increase it. Deterministic selection is free of generation spend.

| Paid generations | Mini | Luna | Sol | Astra |
| --- | --- | --- | --- | --- |
| 100 | 0.510 | 0.087 | 1.402 | 5.300 |
| 1000 | 5.102 | 0.869 | 14.016 | 53.003 |
| 10000 | 51.022 | 8.689 | 140.157 | 530.033 |
| 100000 | 510.217 | 86.886 | 1401.571 | 5300.335 |

| Users | Monthly uses per user | Mini | Luna | Sol | Astra |
| --- | --- | --- | --- | --- | --- |
| 20 | 10 | 1.020 | 0.174 | 2.803 | 10.601 |
| 20 | 30 | 3.061 | 0.521 | 8.409 | 31.802 |
| 20 | 100 | 10.204 | 1.738 | 28.031 | 106.007 |
| 100 | 10 | 5.102 | 0.869 | 14.016 | 53.003 |
| 100 | 30 | 15.307 | 2.607 | 42.047 | 159.010 |
| 100 | 100 | 51.022 | 8.689 | 140.157 | 530.033 |
| 1000 | 10 | 51.022 | 8.689 | 140.157 | 530.033 |
| 1000 | 30 | 153.065 | 26.066 | 420.471 | 1590.100 |
| 1000 | 100 | 510.217 | 86.886 | 1401.571 | 5300.335 |
| 10000 | 10 | 510.217 | 86.886 | 1401.571 | 5300.335 |
| 10000 | 30 | 1530.651 | 260.658 | 4204.712 | 15901.004 |
| 10000 | 100 | 5102.171 | 868.860 | 14015.705 | 53003.347 |

These figures are illustrative, not invoices. Excluded services include Firebase, storage and transfer, vision, embeddings, shopping providers, monitoring, other infrastructure and taxes.
