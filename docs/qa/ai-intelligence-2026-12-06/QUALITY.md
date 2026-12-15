> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Fashion and behavioral evidence

## Evidence levels

1. **Deterministic correctness:** production parsers, retrieval, validators, financial engines, storage and security rules exercised with stable synthetic data. These can establish IDs, ownership, constraints and arithmetic, not taste.
2. **Historical model behavior:** twelve paired outputs recorded on November 15, 2026 with `gpt-5.4-mini`, judged by `gpt-5.4`. They are 21 days old on this audit date. Their source hash and actual responses are preserved in historical-v2.json (local evidence). They predate this audit and do not validate the current client, shopping pipeline, models deployed in production, or A–J personalization.
3. **Current application integration:** real authenticated emulator calls and real iOS screens, with explicit synthetic model/provider adapters. The generated fixture text identifies itself as offline QA. Geometric authorized fixture images check rendering and persistence, not real photographic fit or color accuracy.
4. **Current live quality:** unverified. No new paid/live model or shopping-provider request was made.

## Independent review rubric

This audit's reviewer is separate from the historical generating model. Ratings below are ordinal judgments of the recorded text and item metadata; no outfit photographs, wearer fit, fabric construction, or human user preferences were available for visual assessment. A 5 is strongly supported and specific; 4 is appropriate with a minor limitation; 3 is usable but generic, incomplete or qualified; 2 has a meaningful problem; 1 is contradictory or unusable. Unknown dimensions should be unscored rather than assigned a neutral score.

| Dimension | What is assessed |
|---|---|
| Coherence | Color, proportion, material, pattern, layering and formality form a plausible whole; intentional contrast is allowed. |
| Occasion | The outfit supports the stated occasion, without substituting an invented dress code. |
| Weather | The known temperature and conditions are addressed; waterproofing and traction are not inferred from color alone. |
| Personalization | Explicit supplied preferences and availability are reflected. This is not proof of learned personal taste. |
| Creativity | Meaningful expression within the request and available closet; constrained reuse is not automatically penalized. |
| Practicality | Plausible wearability, transitions and footwear; unsupported comfort guarantees reduce confidence. |
| Explanation | Concise, natural reasoning about the actual selected pieces; no unsupported superlatives or removed pieces. |
| Instruction adherence | Observed selection follows explicit and recorded constraints. Hidden or untested constraints cannot be credited. |

## Independent ratings of the historical full-context arm

Column order is coherence / occasion / weather / personalization / creativity / practicality / explanation / adherence. Scores are not a present-day AURA quality score or an average over users.

| Recorded case | Scores (1–5) | Evidence and limitation |
|---|---|---|
| Cold dinner | 4 / 4 / 4 / 4 / 3 / 4 / 4 / 5 | Turtleneck, pleated trousers, Chelsea boots and wool coat are coherent for dinner. Freezing-weather comfort depends on insulation and outdoor duration. |
| Cold Saturday | 4 / 5 / 4 / 5 / 3 / 4 / 3 / 5 | Hoodie, wide cargos, down puffer, boots and beanie suit supplied streetwear preferences. “Warmest” is an unsupported comparative claim. |
| Hot errands | 4 / 5 / 5 / 4 / 3 / 4 / 4 / 5 | Linen shirt/trousers and sneakers are grounded, simple choices. Leather sneakers' comfort in humidity remains wearer-dependent. |
| Rainy office commute | 4 / 5 / 3 / 4 / 3 / 3 / 3 / 5 | Oxford, trousers, boots and wool coat fit the office. “Rain-ready” and protection claims exceed known waterproofing/traction evidence; deterministic rain checks are narrower. |
| Date with laundry favorites unavailable | 4 / 5 / 4 / 4 / 4 / 4 / 4 / 5 | Dark denim and suede textures offer a credible alternative; unavailable favorites are omitted. Outdoor comfort at 58°F depends on the person. |
| Laundry plus cold | 4 / 4 / 3 / 4 / 3 / 3 / 2 / 5 | Tee/cargos/puffer meet recorded categorical warmth rules, but insulation and transitions are underspecified. The explanation's “warm contrast layer” does not clearly describe the black puffer. |
| Avoid orange | 4 / 4 / 4 / 5 / 2 / 4 / 3 / 5 | Avoided color is absent. Black tee/cargos/white sneakers are appropriate but repeated and minimally personalized beyond the stated streetwear direction. |
| Wear rotation | 4 / 4 / 4 / 4 / 3 / 4 / 4 / 5 | Olive overshirt gives a plausible mild-weather layer and recorded recent items are avoided. Broader rotation diversity is not tested by one outfit. |
| Clean office | 4 / 5 / 3 / 4 / 3 / 3 / 3 / 5 | Knit, trousers and boots are coherent. “Enough warmth for 50°F” lacks outdoor/wind qualification. |
| Relaxed-fit night out | 4 / 4 / 4 / 4 / 3 / 4 / 3 / 5 | Relaxed trousers are explicit; much of the look repeats cold dinner. Calling the night out “dinner” narrows an underspecified request. |
| Typed hot destination | 4 / 5 / 5 / 4 / 3 / 4 / 3 / 5 | Linen and sandals follow the user's destination over local weather. “Most cohesive” is not demonstrated, and a dive watch's beach suitability is not independently established. |
| Mild day | 4 / 4 / 4 / 4 / 2 / 4 / 3 / 5 | Relaxed basics are coherent; mentioning an alternate black tee is extra text, not the card's selection. |

All twelve full-arm outputs pass the **seven recorded deterministic hard checks**. A 5 for adherence here applies to those observable case constraints, not the proposed 95% end-to-end instruction target. Ratings cannot establish the 4/5 beta target. Historical judge means were occasion 4.67, weather 4.58, coherence 4.50, personal fit 4.58, using a different four-dimensional rubric; they are not independent human ratings or current-model results.

## Diversity and language

The twelve historical full-arm sets contain no exact duplicate outfit sets. Across 66 pairs, mean intersection divided by the smaller outfit size is 25.7%. Brown Chelsea boots appear in 7/12, the steel watch in 6/12, black cargos in 5/12, black pleated trousers in 4/12, and the camel coat in 3/12. Several cold/office cases reasonably share footwear; these counts alone cannot establish excessive repetition. The corpus underrepresents expressive color, feminine silhouettes, pattern mixing, weddings, airports, techno concerts and prolonged icy walking. It cannot prove five/seven-day diversity or long-term learning.

Language is usually concise and garment-specific, but recurring “clean,” “sharp,” “intentional” and “without trying too hard” phrasing is generic. Weather guarantees and superlatives need independent review. We did not add prompt-only cosmetic changes to hide these observations without fresh model evidence.

## Context comparisons

Historical v2 compared combined full context against reduced context: 6/12 versus 0/12 cases with a hard-check violation; the separate judge preferred full in 9, reduced in 2, and tied 1. Median generation duration was 2,839 ms reduced versus 3,128 ms full. This is a paired **context ablation**, not an archived execution of this audit's before-code version. Context components changed together, so their individual causal contribution is unknown. An earlier three-case rerun still had violations in both arms; v2 is an iteration, not an untouched test set.

context-ablation.json (local evidence) records 84 zero-network production prompt/context constructions: twelve cases × full, reduced, no preferences, no weather, no wear history, no wardrobe-analysis input, no shopping input. The last two are intentional identical negative controls because this closet-only evaluation adapter does not feed those tools into generation. Prompt user content spans 19,264–22,839 UTF-8 bytes; the developer prompt is 4,304 bytes. These are **bytes, not measured tokens**. Candidate and constraint changes show how context is carried; no response-quality advantage is inferred. Actual mean input/output tokens are unknown because the historical reports do not store usage and fixture usage is synthetic zero.

A meaningful future evaluation should add component-specific randomized ablations, all A–J profiles, unseen conversational references, human review of garment images, winter footwear practicality, and budget/ownership transitions. The prepared six-case paid runner is a bounded smoke evaluation, not enough to certify all twenty dimensions.
