# Reliability and attribution

| Measure | Mini | Luna | Sol | Astra |
| --- | --- | --- | --- | --- |
| Schema valid / 19 | 19 | 19 | 19 | 19 |
| Outside prompt or ineligible IDs | 0 | 0 | 0 | 0 |
| Visible turns / 19 | 17 | 18 | 18 | 18 |
| Visible message changed | 10 | 5 | 10 | 6 |
| Visible set changed | 0 | 0 | 1 | 0 |
| Primary instruction | 13/18 | 15/18 | 17/18 | 17/18 |
| Primary missed steps | ['D', 'C', 'T6', 'T7', 'G'] | ['D', 'G', 'L'] | ['D'] | ['D'] |
| Occasion | 10/12 | 11/12 | 11/12 | 11/12 |

All 76 generations passed schema checks. No unknown, foreign or unavailable IDs appeared in raw or final selections. The ID check compares each raw pick with the offered shortlist and every pick with owned eligible IDs. No fabricated shoe change, incorrect displayed selection, unauthorized mutation, shopping dispatch or external tool action was observed. These capabilities were isolated, so this cannot estimate the production incident rate. The separate 254-check suite tests application boundaries. No paid retry occurred. Message rewrites include ordinary ranking templates and safety edits. A changed set includes trimming a fourth suggestion, not simple reordering.

## Misses and repairs

- **D, all four.** The raw occasion was exactly office to dinner. The dinner/work cross-check in outfitValidation.ts rejects a mixed occasion even when the input and output agree. Four valid proposals reached the semantic repair branch. This isolated reproduction sets the compound occasion directly. A mobile parser may supply different wording. Do not blame these four cases on generation.
- **Mini.** C asserted standing suitability without evidence. B's raw cold assurance was replaced. F incorrectly described a new knit, jeans and puffer as retained. T6 lacked the requested stylistic change and T7 triggered the fifth repair request. G lost the explicit critique after rendering.
- **Luna.** G lost the diagnosis through display filtering. L reused the shirt, jacket and shoes across two options, differing only in the trousers. The stricter diversity criterion failed despite unique IDs.
- **Sol and Astra.** Only D missed the primary instruction threshold. Sol's extra L proposal was within the permitted batch schema. AURA selected three. Both still encountered T8, which is a separate application result.
- **All four.** The contextual refusal attempted an extra closet generation. It never reached the provider. AURA sometimes replaces authored text with fragments, mechanical inventories and repeated weather caveats. No independent shopping, persistent-write or model-identity incident was observed.

Only delivered results count for instruction, weather and occasion. 17/18 is 94.44%, below the 95% target. 11/12 is 91.67%. [Per-turn fields and rejected constraints](evidence/measurements.json) and [scores, originals and displayed versions](evidence/blind.json) distinguish raw and final evidence. No rate here is statistically stable.
