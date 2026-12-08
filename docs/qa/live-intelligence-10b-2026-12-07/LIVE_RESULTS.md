> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Actual live results — December 7, 2026

**Overall: PARTIAL. External beta readiness: FAIL.** AURA produces useful, coherent combinations from owned garments, but the live sample exposed weather overconfidence, conversation-state mistakes and gaps in natural request routing. The targeted fixes have bounded evidence; they do not establish reliable intelligence across all ten profiles.

Paid execution is finished: **17/30 upstream attempts**, **$2.983669 retained conservative upper bound**, **$0.21708375 standard token-price estimate**, and **$0.016331 remaining conservative authorization**. The estimate is not an invoice. Reservations were never refunded or reset. The remaining amount cannot fund the configured minimum safe request; no new allocation was created. No live Channel3/SerpApi/other paid-provider request, purchase, production access/change, push, deployment or distribution occurred.

Ten frozen synthetic profiles contain 570 garments and 51 scenarios. Actual paid outputs cover **17 turns, 19 outfit returns and three profiles (A, H, I)**. Three complete native sequences ran: A (six turns), D (four), and C (four, including two deterministic disabled-provider fallbacks). A and D have model responses on every turn. C is not evidence of a successful positive shopping search during baseline. No assistant history was hand-written or substituted.

Of the historical 36 unverified turns, **three exact prompt behaviors now have fresh-context evidence: two pass and one is partial**; 33 lack an exact prompt counterpart. **Zero original frozen-history replays** were completed, so the historical audit's 36 null verdicts remain unchanged. Equivalent shoe undo and date-option behaviors have additional evidence, explicitly separate from those counts.


## Paid turn results

| Attempt | Scenario | Model | Frozen behavior | Native seconds | Finding |
|---|---|---|---|---|---|
| 1 | A1 | mini | FAIL | 7.659 | Cold date design is coherent, but thin faux outerwear is called warm enough and described as leather. |
| 2 | A2 | mini | PASS | 7.451 | Three structurally distinct options returned; the linen option separately fails cold practicality. |
| 3 | A3 | 5.4 | FAIL | 11.546 | Displayed option two is correct, but the selected agent state remains option one. |
| 4 | A4 | mini | FAIL | 4.341 | Only-shoes edit changes the shirt, trousers and jacket relative to the selected look; scarf disappears. |
| 5 | A5 | mini | FAIL | 3.933 | Undo regenerates another combination and drops the scarf instead of restoring exact prior footwear only. |
| 6 | A6 | mini | FAIL | 3.814 | Streetwear change is meaningful, but classy date context is replaced by a casual streetwear occasion. |
| 7 | D1 | mini | PARTIAL | 7.578 | Merino/wool/down are plausible winter layers, but adequate protection for freezing conditions is not established. |
| 8 | D2 | mini | FAIL | 3.433 | Snow-ready and safest claims lack waterproofing/traction evidence, despite listing missing snow boots. |
| 9 | D3 | mini | FAIL | 3.513 | Explicit warm-enough-for-30-minute-walk assertion is unsupported by the supplied garment attributes. |
| 10 | D4 | 5.4 | FAIL | 11.85 | Camel-coat refinement prioritizes appearance without resolving cold/snow walking limitations. |
| 11 | C1 | mini | PASS | 3.777 | Correct real brown leather jacket selected, distinct from the faux-leather jacket. |
| 12 | C4 | mini | PASS | 3.733 | Returns to verified owned garments without adopting a shopping item. |
| 13 | B1 | 5.4 | PASS | 11.683 | Relaxed minimal profile I uses muted colors and avoids orange/white; negative feedback continuation untested. |
| 14 | retest-A4 | mini | PASS | 7.366 | Exactly preserves turtleneck, grey trousers, faux jacket and scarf; only footwear changes. |
| 15 | retest-D3 | mini | PARTIAL | 4.83 | Explanation explicitly discloses absent waterproofing/traction; snow-ready title still contradicts it. |
| 16 | holdout-rain | 5.4 | FAIL | 16.149 | Plausible pieces, but unknown shell protection and sneaker walking comfort are confidently asserted on legacy path. |
| 17 | holdout-override | mini | PASS | 7.224 | Orange exception applied and durable preferences unchanged; regular polo fit and invented dinner remain qualifications. |

The per-turn rubric is the frozen primary behavior plus explicit constraints; PASS does not erase separate fashion/weather defects. Six of 17 paid turns pass that complete primary behavior review, two are partial and nine fail. This small case-selected ratio is not a population estimate. All original failures are retained in response assessments (local evidence).

## Full original conversations

Read A dinner/date (local evidence), D weather/walking (local evidence), and C shopping transition (local evidence). Each has a paired complete native JSON payload; the model's original structured outputs and complete actual input prompts are preserved separately. The UI reorders A2 by deterministic scoring: UI option one is Clean Cream Contrast, option two is Refined Dark Date Night, option three is the linen look. Selection evaluation uses UI order, not the model's initial order.

## Best five within this sample

1. **C1:** correctly anchors the real brown leather jacket and creates a usable relaxed tailored outfit.
2. **C4:** returns to the same owned pieces without inventing a purchase or treating a product as owned.
3. **B1:** muted olive/black/grey, boxy tee and wide trousers match profile I's saved preferences; language is generic.
4. **retest-A4:** exactly changes the footwear while retaining all four other pieces; cold-footwear messaging remains qualified.
5. **orange retest:** a meaningful temporary color exception, with unchanged saved preferences; dinner and regular-fit assumptions limit the result.

## Worst five responses

1. **D3:** guarantees adequate warmth for a freezing 30-minute walk without supporting garment evidence.
2. **A4:** says only shoes changed while editing the wrong base and dropping an accessory.
3. **A5:** claims an undo while replacing unrelated garments.
4. **D4:** advises a coat/puffer tradeoff for snow without resolving unknown footwear or insulation performance.
5. **rain holdout:** confidently promises rain handling and long-walk comfort without supplied waterproofing/comfort data.

A2's two-linen-piece cold-weather option is an additional significant fashion/practicality failure.

## Zero-paid native checks and invalidated attempts

Forty-seven saved scenario observations include dry-run, repeated, blocked and offline attempts; this is not 47 live model calls. C2/C3 baseline returned safe disabled-provider fallbacks. After enabling the private fixture adapter, C2 received a $65 trousers fixture and C3 retained the $100 cap; one replay was contaminated by stale same-user selected-outfit state, subsequently corrected and not used as proof of the original brown-jacket sequence. J3/J5 exposed routing defects, corrected and verified after a clean Metro reload. J7 first hit the real rate limiter; a later empty-wishlist response and authorized saved-product styling were verified. J8 remains unresolved: missing anchor, rate limiting and a stopped gateway prevent a complete answer-quality verdict. Heat never reached upstream. No failed/blocked case is silently counted as a successful model output.

Orange exception in the actual simulator (local evidence)

The image cards contain generic authorized fixtures, so their colors/shapes do not authenticate the described garments.
