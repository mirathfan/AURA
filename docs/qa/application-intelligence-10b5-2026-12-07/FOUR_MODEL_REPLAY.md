# Independent replay of four recorded models

This comparison holds the historical synthetic wardrobe, eligible shortlist, response, and predecessor history constant. We first ran the harness on the published tree and matched all 92 historical compact outputs. We then ran the same inputs through the corrected Functions path and mobile formatter. No forward simulation assumes an unobserved reply. Nineteen authored responses and four local controls per arm give 76 recorded generations and 16 control turns.

| Historical → corrected | Mini | Luna | Sol | Astra |
| --- | ---: | ---: | ---: | ---: |
| Generations delivering cards, out of 19 | 17 → 18 | 18 → 19 | 18 → 19 | 18 → 19 |
| Individual delivered cards | 21 → 22 | 22 → 23 | 22 → 23 | 22 → 23 |
| Requested semantic repairs | 2 → 1 | 1 → 0 | 1 → 0 | 1 → 0 |
| T8 unnecessary model attempts | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 0 |
| Delivered chat text differing from authored text | 10 → 7 | 5 → 2 | 10 → 6 | 6 → 3 |
| Repeated automatic weather cautions | 2 → 0 | 2 → 0 | 2 → 0 | 2 → 0 |
| Previously delivered card sequences whose item IDs or order changed | 0 | 0 | 0 | 0 |
| Primary instruction checks, out of 18 | 13 → 15 | 15 → 17 | 17 → 18 | 17 → 18 |

The last row is a conservative case-level reassessment. D now meets the two-setting requirement for all four arms. Mini and Luna also regain the G critique they previously lost. Mini C remains incomplete on standing, Mini T6 has a weak style transition, Mini T7 lacks an acceptable response, and Luna L still offers near-duplicates. The historical blind scores, paid usage, model latency, and identity key are unchanged. This reassessment is independent of them. A different raw response or future end-to-end thread can change these results.

The corrected run delivered 75 of 76 generations, including all four D proposals. The one rejected Mini T7 reached the semantic repair boundary. The transport captured the attempted operation and supplied no response. T8 took the acknowledgement branch in all four histories without generation, retrieval for shopping or a fabricated response. Subsequent real selected-outfit edits are tested in the native acceptance.

[All 92 before/after rows](evidence/replay.json) · [All 76 language comparisons](evidence/language-audit.json) · [Machine-readable totals](evidence/metrics.json) · [Original benchmark](../model-comparison-10b4-2026-12-07/README.md)

To reproduce from the integration root with the project dependencies installed:

```sh
npm --prefix functions run build
python3 -B scripts/application-intelligence-10b5/public_controls.py /tmp/aura-10b5-occasions.json
python3 -B scripts/application-intelligence-10b5/replay.py /tmp/aura-10b5-replay.json
python3 -B scripts/application-intelligence-10b5/future.py /tmp/aura-10b5-plan.json
python3 -B scripts/application-intelligence-10b5/verify.py --replayed /tmp/aura-10b5-replay.json --planned /tmp/aura-10b5-plan.json
```
