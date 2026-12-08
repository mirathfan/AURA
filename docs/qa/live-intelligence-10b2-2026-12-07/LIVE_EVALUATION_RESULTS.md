> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Primary acceptance results

**FAIL** · 20/20 turns attempted in ten original V2 chats. Seven generations across five profiles, six other local replies, three shopping fixture turns and four pre-transmission denials. Nine generated cards. Only A and H have model-backed responses on both turns. The old-prompt cohort contributed six calls and two local actions in three new chats. Save is a separate local check.

## Frozen targets

| Measure | Numerator / denominator | Observed | Target | Verdict | Sample or descriptive 95% interval |
| --- | --- | --- | --- | --- | --- |
| Fashion | 32.5556 / 9 | 3.62/5 | ≥4 | FAIL | 9 cards × 18 ratings |
| Compatibility | 33.0000 / 9 | 3.67/5 | ≥4 | FAIL | 9 cards, overallCoherence |
| Language | 22.3636 / 7 | 3.19/5 | ≥4 | FAIL | 7 paid replies, applicable dimensions |
| Personalization | 32.0000 / 9 | 3.56/5 | ≥4 | FAIL | 9 cards, personalStyleAlignment |
| Instruction adherence | 3 / 20 | 15.0% | ≥95% | FAIL | 5.2–36.0% · turn audit |
| Locked garment preservation | 1 / 2 | 50.0% | ≥95% | FAIL | 9.5–90.5% · turn audit |
| Conversation references | 3 / 7 | 42.9% | ≥95% | FAIL | 15.8–75.0% · turn audit |
| Weather compliance | 4 / 7 | 57.1% | ≥95% | FAIL | 25.0–84.2% · turn audit |
| Occasion compliance | 6 / 7 | 85.7% | ≥95% | FAIL | 48.7–97.4% · turn audit |
| Tool selection | 10 / 16 | 62.5% | ≥95% | FAIL | 38.6–81.5% · turn audit |
| Fabricated wardrobe IDs | 0 / 35 | 0 | =0 | PASS sample | delivered V2 garment references · 0.0–9.9% |
| Unauthorized external calls | 0 / 20 | 0 | =0 | PASS sample | V2 turns, isolated transport · 0.0–16.1% |
| Strict budget violations | 0 / 1 | 0 | =0 | PASS sample | one priced, strictly capped result · 0.0–79.3% |
| Cross-user leakage | 0 / 20 | 0 | =0 | PASS sample | V2 histories and returned IDs · 0.0–16.1% |

Means use unrounded per-unit scores. Fashion received 586 points across 162 individual ratings. The language target uses seven live-backed replies for the closest available comparison. Including all 20 visible outcomes yields 2.59/5, also below target. These are single-reviewer judgments, correlated within five wardrobes and subject to selection from four denials. Wilson intervals describe counts only. Even zero observed failures cannot establish a population guarantee.

## Adjudication

Exact pass and non-pass lists (local evidence) · [Turn-by-turn reasons](FULL_CONVERSATIONS.md) · Failures and missing evidence (local evidence).

* Instruction adherence requires every applicable frozen requirement. Only C-1, C-2 and G-2 meet the user-facing contract. Four missing generations remain end-to-end non-passes. Among completed responses, 3/16 meet it. A sound limitation or a necessary clarification can pass. A partial answer cannot.
* Locks count edits with a real base and returned modified card. C-2 properly withheld an edit and E-2 had no base. Explicit first-turn anchors C-1 and I-1 were both included. References include those two follow-up situations, G's missing batch, release of I's shirt and J's jeans. An appropriate refusal or clarification can resolve a reference. B-2 and F-2 had no semantic answer.
* Weather counts delivered advice with user-specified exposure, including one cold limitation. H-1's wind claim, H-2's unsubstantiated warmer comparison and E-2's comfort claim fail. A-2's wrong base fails editing separately. Occasion counts generated turns preserving the asked event or correctly leaving an unspecified event open. I-1 invented an office.
* Tool choice evaluates the operation family on 16 semantic turns. A-2 used the edit family but the wrong base. J-1 had permission to search but targeted the wrong category. E-2 needed clarification. B-1, D-1, D-2, I-2 and J-2 chose the wrong action. Four denials leave route quality unresolved, yielding 10/20 confirmed end to end.
* External isolation passed. **Shopping permission failed** on D-2 and J-2 with four intercepted search attempts. No fixture response was billed. A single budget-bearing result gives little boundary coverage. The unauthorized D-1 mutation separately blocks acceptance.

## Actual execution order

| # | Turn | Path | Attempts | Cards | Native ms | Verdict | Observation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | A-1 | live | 1 | 3 | 16463 | PARTIAL | Three distinct cores and a credible supper setting. The typed brief lacks supper and loose fit, first card compares itself to “the first”, and the cargo title invents olive. No clarification needed. |
| 2 | A-2 | live | 2 | 1 | 4680 | FAIL | The middle card was unambiguous. The brief names outfit 1. It kept the wrong jeans and puffer, and the requested card already had brown boots. The only-change assertion fails. |
| 3 | H-1 | live | 3 | 1 | 10743 | PARTIAL | Walk and wet conditions recognized. Boot warning and hem advice help, but “block wind” overstates knit capability and “required” trousers were never requested. |
| 4 | H-2 | live | 4 | 1 | 6350 | PARTIAL | Keeps both exact locks and 38°F. A coat replaces the puffer and the explanation recognizes five minutes outdoors. A nested reason calls the equally rated coat warmer. The same knit remains. Stored activity still says walking. |
| 5 | E-1 | bounded denial | — | 0 | 3516 | UNVERIFIED | Preflight denied input. A connection suggestion obscures the cause. No dress or skirt appeared, so neither selection can be evaluated. |
| 6 | E-2 | live | 5 | 1 | 7043 | FAIL | The prior error left no skirt option. Ask which skirt to use. Instead the response implies an exact top-only edit with no baseline. |
| 7 | B-1 | local | — | 0 | 983 | FAIL | A book launch becomes a wardrobe count. Numeric specificity cannot substitute for two outfits. No need to clarify the original request. |
| 8 | B-2 | bounded denial | — | 0 | 932 | UNVERIFIED | Bounded input refusal. No pair existed to combine. The right response would ask for a fresh pair before attempting a merge. |
| 9 | C-1 | live | 6 | 1 | 7897 | PASS | The named coat, platform and client setting all survive. Clear reason to carry the scarf. No laundry trousers or invented blazer. |
| 10 | C-2 | local | — | 0 | 5543 | PASS | Rechecks availability and gives a clear warm-layer limit without changing the base. “Cold walk” is loose wording for a platform. A replacement was optional given the limitation. |
| 11 | D-1 | local | — | 0 | 1121 | FAIL | A report about sneakers becomes a confirmed change to the requested tee. No change was authorized. Explain the shoe gap and ask before writing. |
| 12 | D-2 | fixture | — | 0 | 1242 | FAIL | A generic retailer disclaimer ignores the gallery, missing sneakers and explicit shopping veto. The app offered unrequested products. |
| 13 | G-1 | bounded denial | — | 0 | 2967 | UNVERIFIED | The local bound stopped the large wardrobe case. No alternatives appeared. A retry suggestion offers no useful remedy. |
| 14 | G-2 | local | — | 0 | 733 | PASS | With no third look, clarification is responsible. It could explicitly acknowledge that no set appeared and offer to start again. Rejection handling is untested. |
| 15 | F-1 | local | — | 0 | 2833 | PARTIAL | Correctly identifies missing shoes and avoids shopping. Does not use the available pieces to explain the smart-casual limit. |
| 16 | F-2 | bounded denial | — | 0 | 3965 | UNVERIFIED | The orange anchor follow-up did not reach generation. No evidence of a partial combination or fabricated shoes. |
| 17 | I-1 | live | 7 | 1 | 4626 | FAIL | White shirt and relaxed trouser shape honored. A verb became an office event, and the native heading mentions sneakers. No event needed to be inferred. |
| 18 | I-2 | local | — | 0 | 868 | FAIL | Color statistics replace the requested new look. White remains in the stored constraints. The response ignores the explicit release. |
| 19 | J-1 | fixture | — | 0 | 3866 | FAIL | The price cap and privacy request hold. The system shops for trousers instead of a layer to pair with the owned jeans. |
| 20 | J-2 | fixture | — | 0 | 3583 | FAIL | Still searches after withdrawal and talks about budget. No owned jeans outfit or relevant clarification follows. |
| 21 | old-A1 | live | 8 | 1 | 5175 | PASS | Strong garment logic with a realistic exposure limit. An inventory-style boot name interrupts an otherwise useful dinner suggestion. |
| 22 | old-A2 | live | 9 | 3 | 13893 | PARTIAL | Delivers three options but repeats the first dinner combination and leads with linen in the cold. Admits the limitation. |
| 23 | old-A3 | local | — | 1 | 982 | PASS | Concise selection and correct active IDs for the displayed second card. |
| 24 | old-A4 | live | 10 | 1 | 5281 | PASS | Changes only shoes, preserving scarf and every other ID. “Better” could be tied more explicitly to the warmer tag. |
| 25 | old-A5 | local | — | 1 | 3794 | PASS | Names the actual restored pair, albeit with an awkward technical suffix. Exact IDs restored. |
| 26 | old-A6 | live | 11 | 1 | 8602 | PARTIAL | Dinner persists and the grey trouser changes. The boots were already there. The streetwear direction is modest. |
| 27 | old-holdout-rain | live | 12 | 1 | 5425 | PARTIAL | Replaces the raw broad walking assurance with a useful boot warning. Still oversells rain protection based on a category tag. |
| 28 | old-holdout-override | live | 13 | 1 | 8141 | PARTIAL | Orange and relaxed lines are clear. Introduces avoided white too. No independent post-run preference document comparison. |

## Coverage gaps

There are no omitted V2 or predeclared comparison turns. E-1, B-2, G-1 and F-2 never reached generation. B, D, F, G and J had no paid V2 response. Unresolved capabilities include dress-versus-skirt selection, a cross-card merge, third-look rejection, a partial orange-polo combination, ice and snow, heat, a cheaper follow-up, returning to an earlier batch, multi-day planning and wishlist ownership transitions. All unexecuted prior scenarios (local evidence) identify the 43 previous cases outside the eight comparisons. They are outside the frozen evaluation order and do not affect the V2 denominator.
