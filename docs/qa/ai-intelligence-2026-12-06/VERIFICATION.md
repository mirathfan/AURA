> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Regression, simulator and restoration evidence

## Automated regression checks

| Check | Result | Scope |
|---|---|---|
| Functions Jest | **1,076 passed / 62 suites** | Includes product import, Channel3, visual search, wishlist, shopping constraints, wardrobe/financial engines, ownership, graph and budget-runner tests. Starting baseline: 1,029 / 60. |
| Mobile Jest | **490 passed / 74 suites** | Routing, calendar actions, saved cards, product/wishlist/financial UI and existing component regressions. Starting baseline: 468 / 74. |
| Authenticated emulator security/rules | **145 checks passed** | Financial 38, wishlist 38, save/media 34, ownership 11, beta security 24. Ownership 11 was repeated after the media-reference correction. |
| Existing deterministic AI evaluation | **84 checks passed; offline suite 30 passed** | Synthetic generation/validation, not current live-model quality. |
| New intelligence benchmark | See [BENCHMARK.md](BENCHMARK.md) | Same preserved-source comparison, explicit unverified turns, and a consumed held-out set. |
| Financial/wardrobe performance scripts | **Completed** | Pure engine timing, 10–500 garments; no model/provider work. |
| Root TypeScript | **Passed** | `npx tsc --noEmit`. |
| Functions build | **Passed** | `npm --prefix functions run build`; latest backend corrections included. |
| Root lint | **0 errors, 20 warnings** | `npm run lint`. |
| Functions lint | **0 errors, 113 warnings** | `npm --prefix functions run lint`. Remaining warnings are disclosed, not silently treated as clean output. |
| Native iOS Debug build/run | **Passed** | XcodeBuildMCP, AURA workspace/scheme, 49.5 seconds; 15 dependency/build warnings. The final client JS ran through Metro. No Release/archive/TestFlight claim. |
| Final iOS export | **Passed** | `npx expo export --platform ios --output-dir [local path]`; includes final client calendar/routing changes. |
| Complete audit diff / whitespace | **Reviewed / passed** | 27 source/test/tooling files identified relative to the pre-task dirty snapshot; no baseline file deleted and no AuraCard geometry file changed by this task. |

The broad test suite includes the existing 75 financial scenarios and existing shopping/wardrobe benchmarks. Those counts are subsets, not additional independent samples. Reports: financial security (local evidence), wishlist security (local evidence), save/security (local evidence), ownership (local evidence), validation summary (local evidence).

## Investigated pre-existing benchmark failures

Three older standalone shopping scripts fail against both the preserved pre-audit source and current source. Their underlying scoring/gap modules are byte-identical to the baseline. They are **not reported as passing**:

| Script | Reproduced problem |
|---|---|
| `scripts/shopping-recommendation-scoring-eval.cjs` | Expects a second same-brand/title/color product to remain in ranking, while the existing deduplication contract removes it. |
| `scripts/shopping-wardrobe-gaps-eval.cjs` | Expects an unconditional high-priority outerwear/layering gap; the existing evidence-based gap engine does not establish that purchase need. |
| `scripts/personalized-shopping-recommendations-eval.cjs` | Direct Node execution first fails importing native MMKV. With a local network-denying native-I/O adapter, its old outerwear-gap boost expectation still fails identically on baseline/current. |

These require contract/test maintenance before treating every legacy benchmark as a release gate. The assertions were not weakened just to produce a green result. Two current shopping benchmark fixtures were deliberately updated for the new stale-selection contract: the small-wardrobe case now supplies a genuinely small previous look; the deleted-garment case requires an explicit no-outfit recovery and zero provider work. [Defect record](DEFECTS.md) describes that change.

## Real iOS flows A–T

Executed on AURAProductLinksQA, iOS 27.2 Simulator, bundle `com.kasat.aura`, using the actual app and authenticated local Firebase services. Model/provider transport used labeled offline fixtures and authorized geometric images. A–J are separate synthetic accounts; most UI flows used A and the empty experience used I. Persisted chat and saved-ID evidence (local evidence) includes 37 messages in four A conversations and two messages in one I conversation. Repeated manual probes during diagnosis are intentionally retained.

| Flow | Observed result and qualification | Evidence |
|---|---|---|
| A — Daily outfit | Four owned fixture garments render in the existing card. | Screenshot (local evidence) |
| B — Three date looks | Three distinct returned ID sets and carousel count render. Reused geometric images do not prove fashion diversity. | Screenshot (local evidence) |
| C — Garment replacement | Shoes-only edit preserves the three unrelated exact IDs and replaces the shoe ID. | Screenshot (local evidence), saved-ID evidence |
| D — Selection and save | One action creates exactly one saved outfit with the displayed four owned IDs. | `profiles[A].saved` in chat evidence |
| E — Reopen saved look | Saved card reopens with those exact four IDs and fixture images. | Screenshot (local evidence) |
| F — Weather request | Typed freezing-weather/outdoor-walk request produces a warm-layer fixture card. Real insulation, traction and comfort are unverified. | Weather query/returned IDs in chat evidence |
| G — Laundry | Marking the previously selected puffer in laundry excludes it; another eligible layer appears. | Screenshot (local evidence) |
| H — Recently worn rotation | After correction, the actual request bypasses calendar mutation and returns another owned combination, excluding the three marked-recent IDs. | Screenshot (local evidence) |
| I — Shopping enhanced | Three owned + one unowned suggestion, $89 estimated additional cost; chat storage succeeds after variant-reference fix. | Screenshot (local evidence), write evidence (local evidence) |
| J — Closet-only return | Suggested purchase is removed and the four owned baseline IDs restored. | Chat evidence: “Back to clothes you own” |
| K — Find Similar entry | Garment detail opens the correct selected fixture photo/title; image-sharing checkbox remains unchecked. No search was sent. | Screenshot (local evidence) |
| L — Gap conversation | 75 owned records and 1,536 checked sample combinations; no invented purchase requirement. | Screenshot (local evidence) |
| M — Wishlist styling | Saved brown-loafer reference remains unowned; two combinations appear and unavailable current price is disclosed. | Screenshot (local evidence) |
| N — Cost per wear | UI explicitly reports 0/75 confirmed costs without inventing values. Separate actual J callable returns seven grounded CPW values across EUR/USD/GBP, independently checked against stored records. | UI screenshot (local evidence), J arithmetic (local evidence) |
| O — Full relaunch | Cold app relaunch reloaded conversation cards, selected/saved state and prior messages. | Persisted exact IDs plus observed reopened UI; no separate relaunch screenshot claimed. |
| P — New chat | Blank conversation and fresh generation do not carry old selected/locked IDs. | Separate chat records and fixture request constraints |
| Q — Failure/retry | Simulated upstream HTTP 503 produces a user-facing Retry control; clearing the failure and retrying yields one stored user message and one successful reply. Three SDK failure attempts were observed. Device airplane-mode/network-loss behavior is not verified. | Error (local evidence), recovery (local evidence) |
| R — Consent withdrawal | Actual revocation UI followed by authenticated rejection, zero added provider/model fixture events. | Screenshot (local evidence), call evidence (local evidence) |
| S — Deleted garment | Originally silently replaced a deleted locked top with purchases; corrected flow explains unavailability, returns no new outfit and makes no provider request. | Before (local evidence), after (local evidence), call evidence (local evidence) |
| T — Empty closet | Originally a generic retry failure; corrected actual UI explains missing ready top/bottom/shoe categories without fabricated items. | Before (local evidence), after (local evidence), call evidence (local evidence) |

All captured images are synthetic/authorized QA images. Garment IDs, categories and ownership were checked; their reused shapes do not visually represent every named material/color/fit. The screens therefore do not verify photograph-level styling accuracy. Existing AuraCard geometry was preserved.

Loading indicators, normal message ordering, keyboard entry, scrolling, carousel presentation, save/reopen and retry were observed. The development warning overlay initially covered some controls; `LogBox.ignoreAllLogs(true)` was used **only in the disposable QA clone**, then restored. Warning logs were retained. Opening a deep link before a development bundle finished loading produced a Fabric/AppRegistry error; a cold launch recovered. A slow-list warning also occurred. These are disclosed development-runtime observations, not a passed Release performance/stability test. True model-token streaming was not measured.

## Performance and cost observations

The initial 20 authenticated profile calls (ten generation + ten wardrobe questions) took a median 95 ms, range 30–174 ms with synthetic transport; eight complete closets returned three fixture outfits, E/I rejected incomplete context. The corrected empty-closet error then became an explanatory response in a separate actual replay. Cold function reload calls took about 1.3–1.4 seconds. None of these numbers estimates live provider/model latency.

At 500 garments, the pure wardrobe engine checked a capped 1,536-combination sample with a 37.19 ms cold median and 2.65 ms warm median. Financial timing is recorded for 10/50/100/250/500 garments over 30 samples, separately from historical-event summarization. Warm caches and no-I/O engines are distinguished from server/client latency. Wardrobe timing (local evidence), financial timing (local evidence). No production load, retained-memory profile or battery claim is made.

## Restoration and restrictions

The app was stopped before restoration. The fresh pre-audit export restored **184 Firestore document payloads byte-identically**, **eight storage objects with identical names/metadata/bytes**, and **two original Auth accounts** with identity/credential fields unchanged after excluding four emulator bookkeeping fields. The original primary account again has 17 owned garments and three wishlist entries, with no added financial/wear records. No audit profiles remain. Restoration evidence (local evidence).

All temporary emulator, Metro and fixture-image servers were stopped, and their local listening ports were checked closed. The QA-only log overlay change was restored. The original private export and local diagnostic logs remain outside the repository; the app remains stopped to avoid rerunning startup migrations. No production data/resource, deployment, push, TestFlight, billing, monitoring or notification change occurred. Permanent provider-image retention and optional AI photo polishing remain disabled.
