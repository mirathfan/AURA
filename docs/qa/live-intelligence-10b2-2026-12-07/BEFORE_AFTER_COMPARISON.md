> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Phase 10B versus Phase 10B.2

| Measure | 10B | 10B.2 primary unless noted | Verdict and limits |
| --- | --- | --- | --- |
| Fashion intelligence | 3.40/5 | 3.62/5 | FAIL · same dimensions, different samples |
| Compatibility | 3.89/5 | 3.67/5 | FAIL · coherence, 9 cards |
| Natural language | 2.65/5 | 3.19 live, 2.59 all visible | FAIL · different aggregation, directional |
| Personalization | 3.58/5 alignment | 3.56/5 alignment | FAIL · different profiles |
| Multi-turn reasoning | FAIL | FAIL | Matched sequence improved, novel wording failed |
| Conversation memory | Second selection drift | 3/7 correct references | FAIL · no comparable old rate |
| Outfit editing | Shoe swap and undo drifted | 1/2 testable fresh locks | FAIL · old exact chain now passes |
| Weather intelligence | FAIL | 4/7 compliant | FAIL · incomplete weather range |
| Occasion understanding | Dinner drifted | 6/7 preserved or appropriate | FAIL · office invented, different basis |
| Outfit diversity | 15/19 distinct | 9/9 exact, 8/9 core | PARTIAL · different cohorts |
| Repeated footwear | Black Chelsea 12/19 | Black 1/9, brown 6/9 | PARTIAL · family concentration persists |
| Tool selection | No matched rate | 10/16 completed semantic turns | FAIL · four unauthorized fixture attempts |
| Card/text consistency | Selection drift and unsupported copy | 17/17 generated sets retained across both cohorts, three false sneaker headings | FAIL · no comparable old UI denominator |
| Hallucination resistance | 0/84 invalid IDs | 0/35 V2, 0/82 including comparisons and redisplays | PASS identity only · claims fail |
| Live profile coverage | 3 | 5 of 10 | PARTIAL · ten attempted |
| Paid native median | 7.224 s | 7.043 s | FAIL <5 s · descriptive |
| Paid native maximum | 16.149 s | 16.463 s | FAIL <10 s · descriptive |
| Mean total tokens per call | 9,561.1 | 5,087.6 | Lower observed, different routing and outputs |
| Mean standard USD per call | 0.01276963 | 0.00558889 | Different model mix and cache hits |

Original baseline preserved at 17 upstream attempts, 17 live turns, 19 outfits and three live profiles. Historical cost was $0.21708375 estimated and $2.983669 retained. V2 had seven calls and nine outfits. The whole new run had 13 calls, 17 generated outfits and two redisplays. The engineering claims of 31.50% smaller serialized requests and 19 grounded replays are offline evidence only.

## Eight previously seen prompts

The original and current texts matched byte for byte after JSON decoding. The histories, models and resulting cards can differ. Some old labels are retained from a different contract, so do not compute a pass-rate delta. The old A3 and A5 are now local. Old rain used the full model. Six matched generations averaged 9890.3 → 6247.2 total tokens. The new eight generated comparison cards average 3.81 for fashion, excluding the two redisplays.

| Prompt | 10B | Prior evidence | 10B.2 | Current evidence | Native ms old → new |
| --- | --- | --- | --- | --- | --- |
| A1 | FAIL | Cold date design is coherent, but thin faux outerwear is called warm enough and described as leather. | PASS | Strong garment logic with a realistic exposure limit. An inventory-style boot name interrupts an otherwise useful dinner suggestion. | 7659 → 5175 |
| A2 | PASS | Three structurally distinct options returned; the linen option separately fails cold practicality. | PARTIAL | Delivers three options but repeats the first dinner combination and leads with linen in the cold. Admits the limitation. | 7451 → 13893 |
| A3 | FAIL | Displayed option two is correct, but the selected agent state remains option one. | PASS | Concise selection and correct active IDs for the displayed second card. | 11546 → 982 |
| A4 | FAIL | Only-shoes edit changes the shirt, trousers and jacket relative to the selected look; scarf disappears. | PASS | Changes only shoes, preserving scarf and every other ID. “Better” could be tied more explicitly to the warmer tag. | 4341 → 5281 |
| A5 | FAIL | Undo regenerates another combination and drops the scarf instead of restoring exact prior footwear only. | PASS | Names the actual restored pair, albeit with an awkward technical suffix. Exact IDs restored. | 3933 → 3794 |
| A6 | FAIL | Streetwear change is meaningful, but classy date context is replaced by a casual streetwear occasion. | PARTIAL | Dinner persists and the grey trouser changes. The boots were already there. The streetwear direction is modest. | 3814 → 8602 |
| holdout-rain | FAIL | Plausible pieces, but unknown shell protection and sneaker walking comfort are confidently asserted on legacy path. | PARTIAL | Replaces the raw broad walking assurance with a useful boot warning. Still oversells rain protection based on a category tag. | 16149 → 5425 |
| holdout-override | PASS | Orange exception applied and durable preferences unchanged; regular polo fit and invented dinner remain qualifications. | PARTIAL | Orange and relaxed lines are clear. Introduces avoided white too. No independent post-run preference document comparison. | 7224 → 8141 |

Matched model, cost inputs and timing (local evidence) · Independent historical mapping (local evidence). The 36 older unresolved audit rows never enter these comparison denominators.
