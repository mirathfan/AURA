# Matched results

| Measure | Mini none | Luna low | Luna medium | Sol medium |
| --- | --- | --- | --- | --- |
| Live attempts / completed | 12 / 12 | 12 / 12 | 12 / 12 | 12 / 12 |
| Delivered turns / outfits | 11 / 13 | 12 / 14 | 11 / 13 | 11 / 13 |
| Repair requested / paid | 1 / 0 | 0 / 0 | 1 / 0 | 1 / 0 |
| Fashion / 5 | 4.010 | 3.993 | 3.992 | 4.000 |
| Compatibility / 5 | 4.004 | 3.955 | 3.936 | 3.966 |
| Personalization / 5 | 4.182 | 4.167 | 4.273 | 4.273 |
| Conversation / 5 | 3.848 | 4.021 | 3.962 | 4.614 |
| Instruction | 10/12 | 12/12 | 10/12 | 10/12 |
| Weather | 1/2 | 2/2 | 2/2 | 2/2 |
| Occasion | 9/10 | 10/10 | 9/10 | 9/10 |
| Matched history edits | 1/2 | 2/2 | 2/2 | 2/2 |
| Three meaningfully distinct looks | No | Yes | No | No |
| Median / maximum generation, seconds | 3.36 / 4.90 | 2.94 / 5.31 | 5.73 / 12.94 | 7.15 / 21.40 |
| Mean total tokens | 4,421 | 4,430 | 4,872 | 4,644 |
| USD / generation | 0.0048329 | 0.0005763 | 0.0007973 | 0.0128524 |
| USD / 1,000 generations | 4.833 | 0.576 | 0.797 | 12.852 |

Quality means use the delivered turns. A missed card fails the applicable compliance checks. Ten briefs had an explicit or inherited setting, two specifically tested weather, and two tested an edit against fixed conversation history. All twelve are included in instruction adherence. For each arm there was one three-look brief. Every arm produced three cards there. Only Luna low delivered three meaningfully distinct directions in the blind review.

| Brief | Mini none | Luna low | Luna medium | Sol medium |
| --- | --- | --- | --- | --- |
| dual occasion regression | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| style preference | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| critique | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| cold edit | 0 card(s), miss | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| holdout · afternoon talk | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| holdout · desk to performance | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| large inventory | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| held middle shoe edit | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| wet walking | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| holdout · minimal hosting | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass | 1 card(s), pass |
| holdout · museum lights | 1 card(s), pass | 1 card(s), pass | 0 card(s), miss | 0 card(s), miss |
| three directions | 3 card(s), miss | 3 card(s), pass | 3 card(s), miss | 3 card(s), miss |

[Full request-level evidence](evidence/requests.json). The deterministic refusal and sparse-closet response both completed locally. They are excluded from paid denominators.
