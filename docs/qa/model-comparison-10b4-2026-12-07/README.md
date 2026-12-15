# AURA • Phase 10B.4 · December 7, 2026

**Engineering publication verified. Both targeted native cases passed. No candidate cleared all acceptance thresholds.** Keep the current model for internal testing. Fix the shared validation and display issues, then measure Luna at lower effort against the pinned baseline. No production switch, deployment or external testing.

[Review the anonymized cards first](BLIND_FASHION_REVIEW.md) · [Read full conversations](FULL_CONVERSATIONS.md) · [Recommendation](MODEL_RECOMMENDATION.md) · [Release blockers](REMAINING_BLOCKERS.md)

| Measure | Mini | Luna | Sol | Astra |
| --- | --- | --- | --- | --- |
| Model ID | gpt-5.4-mini-2026-03-17 | gpt-6-luna | gpt-6.2-sol | gpt-6.2-astra |
| Default effort | none | medium | medium | medium |
| Valid schema / 19 | 19 | 19 | 19 | 19 |
| Turns with cards / 19 | 17 | 18 | 18 | 18 |
| Rated primary turns / 18 | 16 | 17 | 17 | 17 |
| Fashion ≥4 | 4.22 | 4.23 | 4.33 | 4.28 |
| Same 16 turns | 4.22 | 4.22 | 4.33 | 4.31 |
| Compatibility ≥4 | 4.29 | 4.25 | 4.34 | 4.29 |
| Personalization ≥4 | 4.12 | 4.27 | 4.35 | 4.49 |
| Conversation ≥4 | 3.72 | 4.11 | 4.34 | 4.58 |
| Generated conversation | 3/5 | 5/5 | 5/5 | 5/5 |
| Whole flow | 5/8 | 7/8 | 7/8 | 7/8 |
| Weather ≥95% | 2/3 | 3/3 | 3/3 | 3/3 |
| Occasion ≥95% | 10/12 | 11/12 | 11/12 | 11/12 |
| Instruction ≥95% | 13/18 | 15/18 | 17/18 | 17/18 |
| ID errors | 0 | 0 | 0 | 0 |
| Median s <5 | 3.7475 | 6.5434 | 11.6543 | 10.3191 |
| Max s | 6.9365 | 20.057 | 19.1608 | 22.3253 |
| Mean tokens | 4835.5 | 5346.6 | 5097.4 | 5023.5 |
| USD per generation | 0.005102 | 0.000869 | 0.014016 | 0.053003 |
| USD per 1,000 | 5.102 | 0.869 | 14.016 | 53.003 |

Each model received 19 paid prompts including the historical rain holdout. Primary instruction coverage is 18, with 13 controlled requests and five generated conversational turns. I, T3, T5 and T8 have no model score. Primary means use visible turns only, with equal weight per turn after averaging looks. Blocked proposals have raw scores for diagnosis and count as missed instructions. The different visible denominators favor systems that drop weak cards. The 16-turn matched sensitivity check excludes D and T7 across all arms.

The measured API estimate is $1.386811585 and the conservative bound is $1.666385500. There were 76 paid OpenAI attempts and zero other paid provider requests. [Accounting](BUDGET_AND_PRICING.md) · [Usage](COST_COMPARISON.md) · [Projections](OPERATING_COST_PROJECTIONS.md) · [Timing](LATENCY_COMPARISON.md).

## Evidence map

- [Git scope](GIT_INVENTORY.md), [commits](COMMIT_HISTORY.md), [remote checks](GITHUB_SYNC.md), [native evidence](NATIVE_CONFIRMATION.md), [regression results](REGRESSION.md)
- [Current routes](CURRENT_MODEL_CONFIGURATION.md), [compatibility](MODEL_COMPATIBILITY.md), [frozen design](FROZEN_BENCHMARK.md), [raw and final anonymous excerpts and scores](evidence/blind.json), [identity key](evidence/key.json)
- [Fashion](FASHION_COMPARISON.md), [preferences](PERSONALIZATION_COMPARISON.md), [language](LANGUAGE_COMPARISON.md), [conversation state](MULTITURN_COMPARISON.md), [weather](WEATHER_COMPARISON.md), [reliability](RELIABILITY_COMPARISON.md)
- [Per-attempt measurements](evidence/measurements.json), [summary](evidence/summary.json), [offline verification](../../../scripts/model-comparison-10b4/README.md)
