# Which model produced the earlier results?

The structured stylist uses AURA_OUTFIT_GENERATION_MODEL, default gpt-5.4-mini. The local runtime inspection found no active override for the comparison. The live baseline pins gpt-5.4-mini-2026-03-17, returned by all 13 Phase 10B.2 paid attempts. Their recorded reasoning effort was none. Phase 10B also used the full model four times. These are recorded observations, not assertions about a remote production environment.

Legacy askAura and askAuraStream contain gpt-5.4 paths. parseOutfitIntent uses gpt-4.1-mini. Garment ingestion and extraction include gpt-5.4-mini vision, with optional gpt-image-1 image work disabled here. Retrieval defaults to text-embedding-3-large via AURA_EMBEDDING_MODEL. The optional AURA_EVAL_JUDGE_MODEL defaults to gpt-4.1-mini. This comparison called none of those auxiliary routes. Model selection is confined to the offline evaluator's transport. Historical evidence was read from local response envelopes before minimization.

| Phase | Attempt | Scenario | Requested | Returned |
| --- | --- | --- | --- | --- |
| 10B | 1 | A1 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 2 | A2 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 3 | A3 | gpt-5.4 | gpt-5.4-2026-03-05 |
| 10B | 4 | A4 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 5 | A5 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 6 | A6 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 7 | D1 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 8 | D2 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 9 | D3 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 10 | D4 | gpt-5.4 | gpt-5.4-2026-03-05 |
| 10B | 11 | C1 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 12 | C4 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 13 | B1 | gpt-5.4 | gpt-5.4-2026-03-05 |
| 10B | 14 | retest-A4 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 15 | retest-D3 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B | 16 | holdout-rain | gpt-5.4 | gpt-5.4-2026-03-05 |
| 10B | 17 | holdout-override | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 1 | 10B2v2-A-1 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 2 | 10B2v2-A-2 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 3 | 10B2v2-H-1 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 4 | 10B2v2-H-2 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 5 | 10B2v2-E-2 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 6 | 10B2v2-C-1 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 7 | 10B2v2-I-1 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 8 | comparison-A1 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 9 | comparison-A2 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 10 | comparison-A4 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 11 | comparison-A6 | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 12 | comparison-holdout-rain | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
| 10B.2 | 13 | comparison-holdout-override | gpt-5.4-mini | gpt-5.4-mini-2026-03-17 |
