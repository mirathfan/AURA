# Model decision
**Select `gpt-6-luna` with `reasoning.effort=low` as the single candidate for a controlled internal Phase 10C beta. Keep the deployed default unchanged. No tested arm cleared every external acceptance threshold.**

| Owner question | Decision |
| --- | --- |
| Best overall value? | Luna low. It delivered 12/12 card turns, passed all applicable instruction, occasion and weather checks, and cost about $0.58 per 1,000 completed generations. |
| Did low retain medium's quality? | On 11 common delivered briefs, fashion was 3.986 vs 3.992 and compatibility 3.939 vs 3.936. Medium scored higher on personalization. Low scored higher on conversation and creativity. This sample supports comparable quality without establishing equivalence. |
| Was low fast enough? | Yes on this run. Median 2.94 s, maximum 5.31 s against targets below 5 and 10 s. |
| Best fashion advice? | Sol gave the strongest explanations and practical advice, with conversation 4.614/5. Mini had the highest garment-fashion mean, 4.010, only 0.010 above Sol. Those garment scores do not establish a reliable winner. |
| Primary stylist? | Luna low for controlled internal testing. External activation remains gated. |
| Keep Mini as preferred baseline? | Retain it as the unchanged deployed baseline and comparison reference. Luna low was faster at the median, cheaper and delivered the cold edit that Mini missed. Mini had the lower observed maximum. |
| Hybrid routing? | No. The observed advantages of Sol's prose do not justify a second production path, its 21.40 s maximum, or its roughly 22× higher per-generation cost. |
| Model-independent issues? | Equivalent compound occasion labels can fail validation. Grounding can remove the useful part of an edit. Native candidate sets can differ from the frozen evaluation set. |
| Exact recommended beta configuration? | Responses with model `gpt-6-luna`, `reasoning.effort=low`, default service tier, `store=false`, existing structured schema and validation. For the tested workloads, 3,072 max output tokens for one look and 4,096 for three. Preserve deterministic refusal, selection and undo. No production configuration or routing change was made. |
| Proceed to Phase 10C? | Yes, internally. No external beta approval. Close the demonstrated validator/formatter issues and verify the two remaining quality thresholds before release. |

Luna low's unrounded garment-fashion and compatibility means were **3.9926 and 3.9549**. Both fall below 4.0. Its personalization was 4.167 and conversation 4.021. A rounded display of 4.0 does not close a gate. Two successful weather cases are useful engineering evidence and provide no statistical assurance of 95% population compliance.
