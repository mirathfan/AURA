# Monthly generation cost in USD

Active users × paid generations per user per month × measured mean cost per completed generation. This assumes the same prompt lengths, output caps and cache mix. Deterministic chat turns are outside the generation count.

| Users | Generations / user | Mini none | Luna low | Luna medium | Sol medium |
| --- | --- | --- | --- | --- | --- |
| 20 | 10 | 0.97 | 0.12 | 0.16 | 2.57 |
| 20 | 30 | 2.90 | 0.35 | 0.48 | 7.71 |
| 20 | 100 | 9.67 | 1.15 | 1.59 | 25.70 |
| 100 | 10 | 4.83 | 0.58 | 0.80 | 12.85 |
| 100 | 30 | 14.50 | 1.73 | 2.39 | 38.56 |
| 100 | 100 | 48.33 | 5.76 | 7.97 | 128.52 |
| 1,000 | 10 | 48.33 | 5.76 | 7.97 | 128.52 |
| 1,000 | 30 | 144.99 | 17.29 | 23.92 | 385.57 |
| 1,000 | 100 | 483.29 | 57.63 | 79.73 | 1,285.24 |
| 10,000 | 10 | 483.29 | 57.63 | 79.73 | 1,285.24 |
| 10,000 | 30 | 1,449.86 | 172.88 | 239.19 | 3,855.72 |
| 10,000 | 100 | 4,832.87 | 576.27 | 797.31 | 12,852.42 |
| 100,000 | 10 | 4,832.87 | 576.27 | 797.31 | 12,852.42 |
| 100,000 | 30 | 14,498.62 | 1,728.81 | 2,391.94 | 38,557.25 |
| 100,000 | 100 | 48,328.75 | 5,762.70 | 7,973.12 | 128,524.17 |

Vision analysis, embeddings, shopping providers, Functions, Firestore, Storage, monitoring and network egress each contribute **zero to this table**. Their production costs were unmeasured. Use the separately labeled workload and tier assumptions in the [Phase 9 operating model](../engineering-audit-2026-12-06/API_COSTS.md) before estimating a total bill. No invoice, free-tier entitlement or production cache hit rate is implied.
