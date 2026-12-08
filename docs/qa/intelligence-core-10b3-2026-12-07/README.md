> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# AURA Phase 10B.3 · core intelligence remediation

December 7, 2026 · **PARTIAL overall. Controlled local checks passed for the original critical user-control incidents. External beta remains blocked.**

The app now requires an explicit item choice for laundry changes, enforces a server-side shopping scope, resolves the displayed alternative before edits and checks final card copy against actual garments. No model default changed. No live provider request was made. Authorized and actual spend were both **$0.00**.

The [previous independent evaluation](../live-intelligence-10b2-2026-12-07/README.md) remains the live baseline. Fashion 3.62/5, compatibility 3.67/5, language 3.19/5, personalization 3.56/5, weather 4/7, multi-turn FAIL, median 7.043 seconds and maximum 16.463 seconds. The current results come from preserved responses, synthetic fixtures and actual iOS Simulator execution. They provide no revised live scores.

## Independent verdicts

PASS applies only to the documented local cases. PARTIAL identifies a material coverage or quality gap. The release decision remains separate from local engineering results.

|#|Criterion|Verdict|Basis|
|---:|---|---|---|
|1|Wardrobe mutation targeting|PASS|No unintended writes observed. The confirmed jeans update matches the database.|
|2|Shopping authorization|PARTIAL|Interactive server gate tested. Independent background and legacy scopes lack exhaustive concurrent verification.|
|3|Shopping refusal enforcement|PASS|Zero unauthorized calls in the tested vetoes. Explicit jacket discovery resumed.|
|4|Exact displayed selection|PASS|Text selection and a physical swipe survived reordered IDs.|
|5|Historical references|PARTIAL|Bounded previous batches work. Arbitrary missing history cannot be resolved.|
|6|Nonexistent outfits|PASS|Empty skirt history clarified without generation or a success claim.|
|7|Outfit editing|PARTIAL|Shoe and top locks passed. G-2 needed a later cross-option fix verified in graph replay (local evidence) only.|
|8|Undo and restoration|PASS|Exact previous shoes, save, reopen and relaunch checked.|
|9|Card labels|PASS|No false footwear label in tested outputs. Surface coverage is limited.|
|10|Card and text agreement|PARTIAL|Contradiction and rank filters passed. Unseen language and legacy presentations remain.|
|11|Weather grounding|PARTIAL|Practical filters and replay improved. Last temperature correction lacks a new screenshot.|
|12|Fashion reasoning|PARTIAL|Whole-look penalties tested. Live quality unverified.|
|13|Personalization|PARTIAL|Temporary preferences restored. Broader exception scope and diversity remain.|
|14|Conversational quality|PARTIAL|Honest action responses, some terse or repetitive explanations.|
|15|Context-size enforcement|PASS|28/28 fit individually under the existing guard. Historical aggregate request cap still applies.|
|16|Latency efficiency|PARTIAL|Unnecessary calls removed. Live timing and residual attribution unverified.|
|17|Security and privacy|PASS|254 local checks and protected file comparisons passed. No production assessment.|
|18|Regression integrity|PASS|745 mobile, 1,192 Functions, 75 financial and 30 agent cases passed. Historical exclusions retained.|
|19|Independent comparison readiness|PASS|Frozen inputs and conservative dry plans prepared. Live execution disabled.|
|20|External beta readiness|FAIL|Independent live quality and release evidence remain incomplete.|

## Direct answers

- **Can the user control changes?** Yes in the tested paths. A status remark does not authorize a write. The exact displayed item must be confirmed.
- **Can shopping be disabled?** Yes for the conversation. The tested withdrawals stopped provider dispatch. This does not globally unsubscribe a user from unrelated services.
- **Does the correct referenced outfit get selected?** Yes for the tested displayed positions, including middle and the separately swiped card.
- **Can missing and ambiguous references be distinguished?** Yes in the covered cases. Both lead to clarification when no unique valid base exists.
- **Are cards accurate?** The checked footwear headings are accurate. Broad open-ended copy remains only partially verified.
- **Can authorization be enforced independently of the model?** Yes on scoped chat dispatch and the explicit mutation path. Model-generated intent alone grants neither.
- **Were the four size failures addressed?** Yes. Two requests became smaller and two became deterministic. The captured run used 21 mini fixtures. Including the forced G-2 repair in its place would require 22, above the previous 20-request subcap.
- **What needs live reassessment?** Styling quality, personal fit, language, new weather phrasing, long-turn reasoning, actual speed, cost and relative model performance.
- **Ready for a controlled benchmark?** Yes for a reviewed pilot design. Execution requires a new spending decision, confirmed account access and a compatible allowlisted budget guard.

## Evidence guide

[Architecture](ARCHITECTURE.md) · [Incident analysis](ROOT_CAUSE_ANALYSIS.md) · [Wardrobe](WARDROBE_MUTATIONS.md) · [Shopping](SHOPPING_AUTHORIZATION.md) · [References](OUTFIT_REFERENCE_RESOLUTION.md) · [State](CONVERSATION_STATE.md) · [Labels](CARD_LABELS.md) · [Weather](WEATHER_GROUNDING.md) · [Fashion](FASHION_COMPATIBILITY.md) · [Personalization](PERSONALIZATION.md) · [Language](LANGUAGE_QUALITY.md) · [Context](CONTEXT_LIMITS.md) · [Latency](LATENCY.md) · [Adversarial tests](ADVERSARIAL_TESTS.md) · [Simulator evidence](NATIVE_ACCEPTANCE.md) · [Model plan](MODEL_COMPARISON_PLAN.md) · [Regression](REGRESSION.md) · [Changed files](CHANGED_FILES.md) · [Blockers](REMAINING_BLOCKERS.md)

Evidence inventory (local evidence) · Original input inventory (local evidence) · Phase-only patch (local evidence) · Restoration (local evidence)
