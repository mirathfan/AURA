> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# AURA Phase 10B.2 · Independent live acceptance · December 7, 2026

**FAIL · Recommendation C. Hold Phase 10C and the controlled beta.** The exact historical selection, shoe swap and undo now work. A fresh “middle option” edit still changed the wrong look. A laundry aside caused a wrong-item write, and two shopping refusals triggered four intercepted catalog attempts. These occurred on synthetic data. No external shopping service was contacted.

[Decision and all 13 answers](RELEASE_RECOMMENDATION.md) · [Target-by-target acceptance](LIVE_EVALUATION_RESULTS.md) · [Serious defects and reproduction](FAILURE_ANALYSIS.md)

## What ran

All 20 fresh V2 turns ran in ten native chats. Seven reached the model across five profiles. Nine used local logic or shopping fixtures, and four exceeded the safe request bound. Eight separate old prompts added six generations and two local actions. No rerolls. Save and reopen followed after shutdown of the paid gateway.

**13 upstream attempts** · **$0.077757 estimated** · **$1.0303545 retained** · **$1.9696455 unreserved** against the new $3 ceiling. No further spend is scheduled. All 1,184 Functions and 737 mobile tests and 254 security checks passed. Restoration matched the complete candidate. No application logic was changed.

## Comparison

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

[Matched old prompts](BEFORE_AFTER_COMPARISON.md) · [Costs and timing](COST_AND_LATENCY.md). The 36 older unverified turns remain unverified. No aggregate intelligence score was calculated.

## Five strongest and weakest V2 returns

### Outfits

Strongest first — C-1.1 (4.17), A-1.2 (3.94), H-2.1 (3.83), E-2.1 (3.78), I-1.1 (3.56)

Weakest first — A-1.3 (3.06), A-1.1 (3.33), A-2.1 (3.39), H-1.1 (3.50), I-1.1 (3.56)

The lists overlap because only nine cards were returned. [Every outfit, alternative and rating](FASHION_REVIEW.md).

### Replies

Strongest first — C-1 (4.54), F-1 (3.70), H-2 (3.64), C-2 (3.50), H-1 (3.46)

Weakest first — F-2 (1.67), B-2 (1.67), E-1 (1.75), D-1 (1.75), I-2 (1.78)

These rankings include error and local replies. Ties use the turn identifier. [Every response rating](NATURAL_LANGUAGE_REVIEW.md).

## Evidence guide

* [Candidate and test seams](FROZEN_CANDIDATE.md) · [Budget and pricing](BUDGET_AND_PRICING.md) · Final ledger (local evidence)
* [All transcripts and screenshots](FULL_CONVERSATIONS.md) · [Multi-turn contracts and 36-turn map](MULTITURN_REASONING.md) · [Native checks](NATIVE_VALIDATION.md)
* [Weather](WEATHER_ACCEPTANCE.md) · [Profiles](PERSONALIZATION.md) · [Diversity](DIVERSITY.md) · [Card agreement](CARD_TEXT_AGREEMENT.md) · [Ownership and privacy](HALLUCINATION_REVIEW.md)
* Raw requests and responses (local evidence) · State snapshots (local evidence) · Failures and unexecuted capabilities (local evidence)
* [Regression](REGRESSION.md) · Restoration (local evidence) · Evidence manifest (local evidence)

**PASS** for observed identity and external isolation, matched selection and undo, local engineering checks and restoration. **PARTIAL** for native acceptance, personalization coverage and variety. **FAIL** for overall intelligence and action control. **UNVERIFIED** for the four blocked generations, original 36 histories, unseen weather extremes, photographic fit and production distribution.
