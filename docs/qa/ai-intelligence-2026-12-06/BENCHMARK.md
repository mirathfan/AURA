> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Benchmark design and results

## Stable test data

The new offline runner exercises production TypeScript parsers, retrieval, validators, wardrobe/financial engines and card-boundary state. All HTTP(S)/fetch calls throw. Consent is supplied by a local fixture; **security evidence comes from separate actual emulator tests**, not that stub.

Ten stable owner-isolated profiles contain 600 records / 597 active owned garments. No production account is used. Local simulator testing seeded these profiles into a demo project, then restored the original QA export. The immutable benchmark data remained unchanged when UI tests temporarily marked laundry/recent wear/deletion.

| Profile | Inventory | Purpose |
|---|---:|---|
| A | 75 | Minimalist male |
| B | 40 | Streetwear |
| C | 36 | Corporate professional |
| D | 42 | Feminine minimalist |
| E | 10 | Small incomplete wardrobe |
| F | 300 | Large seasonal wardrobe |
| G | 20 | Budget-conscious student |
| H | 32 | Cold-weather user |
| I | 0 | New empty user |
| J | 45 | Complex conflicting profile |

A includes the requested Chicago minimalist profile and brands; F has 300 records for scale, not 300 independent photographic designs. Fixtures cycle a curated synthetic garment catalog. J includes conflicting preferences, laundry, three deleted records, mixed currencies and saved ideas; local J has nine purchase records, of which seven support current confirmed CPW values. E deliberately has limited categories and incomplete enrichment; I is empty. Detailed names/materials/fits/patterns/season/weather metadata are in the fixture source (local evidence).

## Paired preserved-source results

| Run | Asserted passes | Asserted failures | Unverified turn records | Total records |
|---|---:|---:|---:|---:|
| Before corrections | 120 | 93 | 36 | 249 |
| After corrections | 213 | 0 | 36 | 249 |

There are **213 asserted scenarios/checks**, exceeding the 150-scenario requirement, plus **36 explicitly unverified conversation-turn records**. The 20 conversation sequences contain 119 recorded turns: 83 have specific deterministic assertions and 36 do not. They use four of the ten profiles; the remaining profile coverage is in inventory/retrieval/advisory/financial checks. These are not twenty complete actual-model or simulator conversations. A simulated renderer returns an alternate eligible ID to let subsequent parser/card constraints be inspected; that transport specimen cannot prove model quality or actual product/history reference resolution.

Before (local evidence), after (local evidence), and scenario specification (local evidence) preserve requests, expectations, observed values, timings and explicit unverified status. The same case prompts and profile data are used in both source versions. The 93 repaired failures are deterministic behavior, not a 93-case real-model quality improvement.

During final review, unasserted default-pass turns were removed from the passing denominator; two shopping turns now genuinely assert their parsed strict USD budget/role/color, while product selection stays unverified. The earlier 153/88/8 → 241/0/8 progress numbers are superseded. Other oracle corrections and the two changed shopping fixture contracts are disclosed in [DEFECTS.md](DEFECTS.md). No fixture score is presented as the requested 95% behavioral adherence or 4/5 subjective quality result.

Profile SHA-256: `[local digest]`. Scenario specification SHA-256: `[local digest]`. Hashes establish equivalent paired inputs; the specification records are not a complete hash of the runner code. Changed-file evidence (local evidence) separately fingerprints the runner.

## Asserted coverage by category

| Category | Pass | Fail | Unverified |
|---|---:|---:|---:|
| inventory | 10 | 0 | 0 |
| privacy | 21 | 0 | 0 |
| laundry | 10 | 0 | 0 |
| compatibility | 10 | 0 | 0 |
| shopping-boundary | 10 | 0 | 0 |
| retrieval | 10 | 0 | 0 |
| recovery | 10 | 0 | 0 |
| tool-routing | 30 | 0 | 0 |
| financial | 10 | 0 | 0 |
| hallucination | 3 | 0 | 0 |
| constraint | 6 | 0 | 0 |
| conversation | 83 | 0 | 36 |

## Twenty recorded multi-turn sequences

Each sequence's full requests and current IDs are in the JSON evidence. “Pass” means only that turn's explicit helper/constraint assertion passed. Generation, saving, natural language and unresolved references must not be inferred from a passing adjacent turn.

| Sequence | Profile | Turns | Asserted pass | Unverified | Opening request |
|---|---|---:|---:|---:|---|
| A-date-edit | A | 8 | 1 | 7 | Give me three outfits for a date. |
| B-weather | C | 5 | 3 | 2 | Give me an outfit for tomorrow. |
| C-shopping | F | 6 | 2 | 4 | Find me a jacket under $100. |
| D-color | J | 5 | 2 | 3 | Style my black trousers. |
| E-laundry | A | 5 | 0 | 5 | Give me a dinner outfit. |
| edit-office | C | 6 | 5 | 1 | Give me an outfit for office. |
| edit-weekend | F | 6 | 5 | 1 | Give me an outfit for weekend. |
| edit-date | J | 6 | 5 | 1 | Give me an outfit for date. |
| edit-winter | A | 6 | 5 | 1 | Give me an outfit for winter. |
| edit-rain | C | 6 | 5 | 1 | Give me an outfit for rain. |
| edit-vacation | F | 6 | 5 | 1 | Give me an outfit for vacation. |
| edit-commute | J | 6 | 5 | 1 | Give me an outfit for commute. |
| edit-interview | A | 6 | 5 | 1 | Give me an outfit for interview. |
| edit-concert | C | 6 | 5 | 1 | Give me an outfit for concert. |
| edit-campus | F | 6 | 5 | 1 | Give me an outfit for campus. |
| edit-indoors | J | 6 | 5 | 1 | Give me an outfit for indoors. |
| edit-gallery | A | 6 | 5 | 1 | Give me an outfit for gallery. |
| edit-coffee | C | 6 | 5 | 1 | Give me an outfit for coffee. |
| edit-travel | F | 6 | 5 | 1 | Give me an outfit for travel. |
| edit-restaurant | J | 6 | 5 | 1 | Give me an outfit for restaurant. |

The eight originally identified reference gaps remain explicit: second/third/first outfit or product selection, reverting to previous shoes, a bare lower budget in product context, reporting a shirt in laundry, “the blue one,” and a newly named jacket. Additional unverified entries are the opening generation/save/other turns for which this helper harness has no direct assertion. Separate simulator and existing unit evidence covers some neighboring actions, but cannot be substituted for those exact conversations.

## Held-out routing set

The frozen 20-case set initially passed **17/20**. Three general-language corrections addressed “never liked,” “purchase but never wear,” and “ignore my usual preference.” It now passes **20/20 as a regression set**. First result (local evidence) and regression result (local evidence) are retained. Because failures were inspected and fixed, this is **not an untouched final held-out set**. A future live evaluation must use new unseen cases.

## Reproduction

From the repository root, with dependencies installed:

```sh
node scripts/audit-aura-intelligence.cjs --output [local path]
node scripts/audit-aura-intelligence.cjs --set heldout --output [local path]
```

For the exact pre-task dirty baseline on this machine:

```sh
node scripts/audit-aura-intelligence.cjs --baseline [local path] --output [local path]
```

These commands deny provider/model network requests. The before command intentionally exits nonzero because it reproduces failures. The preserved baseline is local/private; a clean Git checkout is not equivalent to that dirty starting state. Future runs should preserve the fixture and scenario hashes and compare asserted/unverified counts separately.

Real-model fashion and natural-language evidence is analyzed only in [QUALITY.md](QUALITY.md). [LIVE_EVALUATION.md](LIVE_EVALUATION.md) provides a prepared, unexecuted paid smoke evaluation with explicit hard limits.
