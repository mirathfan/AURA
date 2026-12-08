> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Wardrobe Intelligence acceptance — December 4, 2026

**Local feature acceptance passes within the coverage below. Production readiness remains PARTIAL.** AURA now derives wardrobe insights, gaps, rediscovery and purchase benefits from owned inventory and actual validated combinations. The real iOS simulator completed flows A–J against local Firebase with fixture providers. No paid model/provider request, deployment, push, TestFlight submission, billing change or permanent provider-image retention was performed.

This continues the existing [primary imports](../channel3-primary-2026-12-04/README.md), [shopping](../channel3-shopping-2026-12-04/README.md), [visual search](../channel3-visual-2026-12-04/README.md) and [stylist](../channel3-stylist-2026-12-04/README.md) work. The baseline was 705 Functions tests, 424 mobile tests, 39 stylist-shopping scenarios and 11 shopping ownership checks. Existing dirty work on `fix/toast-date-format` was preserved. See [progress](PROGRESS.md), [files changed](FILES.md) and validation evidence (local evidence).

## Individual verdicts

PASS means the stated local implementation and checks passed; it does not imply exhaustive fashion accuracy, merchant verification or production deployment.

| Requested check | Verdict | Evidence and boundary |
|---|---|---|
| Wardrobe inventory accuracy | **PASS** | Owned, current records only; drafts, deleted, external, wishlist and foreign-owner records excluded. Unknown categories stay unknown. Laundry affects readiness, not ownership. |
| Gap analysis | **PASS** | Evidence-bearing functional/useful/optional/information categories, meaningful dismissals and no-purchase conclusion. Seasonal and repeated-constraint conclusions require supplied evidence. |
| Outfit versatility | **PASS** | Complete combinations pass the existing validator/scorer; exact versus sampled counts are labelled. No category multiplication or extrapolated total. |
| Duplicate detection | **PASS** | Matching catalog identity/selected options versus structured similarity; different fit/purpose and insufficient metadata remain distinct. No delete/merge action. |
| Underutilized garments | **PASS** | Recorded wear dates, acquisition age, laundry and season evidence govern rediscovery. Missing history does not become “never worn.” Selected-item iOS styling passed. |
| Personal style intelligence | **PASS** | Declared preferences, ownership distributions and recorded wear are separate. No sensitive inference or ownership-as-liking claim. |
| AI stylist grounding | **PASS** | All thirteen requested example questions are recognized. Deterministic answers reference current owned IDs and counts; outfit requests return structured cards when a complete outfit is verifiable. |
| Shopping integration | **PASS — fixtures** | Explicit Explore reuses Channel3 normalization, caching, deduplication, budget and ranking. One synthetic search; zero automatic searches on Insights. New live shopping was intentionally not attempted. |
| Wardrobe insights UI | **PASS — simulator** | Existing Closet entry, concise Insights, evidence, styling, dismissal and empty state. A–J exercised. AuraCard/FlatLay geometry unchanged. |
| Performance | **PASS — measured Node scope** | 10/50/100/250/500 garments benchmarked; bounded combinations, memoization and an eight-owner cache. Native-device performance is not inferred from Node measurements. |
| Privacy and security | **PASS — local** | 69 checks across preference/save rules, staged images, beta security and shopping ownership; owner-scoped inputs/cache/feedback and recursive account cleanup. |
| Existing functionality regression | **PASS** | Complete Functions/mobile suites, old stylist-shopping scenarios, product import/visual search tests, typecheck, builds, lint and iOS export passed. |
| Production readiness | **PARTIAL** | Production/physical-device validation, fresh live shopping, merchant-offer freshness and provider retention permission remain release requirements. No deployment was authorized or performed. |

## Existing and updated architecture

Previously, Insights and shopping suggestions used overlapping calculations, category multiplication and universal minimums. Some wear summaries mixed wash-cycle counters or plans with actual wear. Existing inventory listeners, profile preferences, daily outfits, validators and provider boundaries were reusable.

The new pure modules in `shared/wardrobeAnalysis*`, `wardrobeEvidence` and `wardrobeCombinations` are the common engine. Existing `wardrobeInsights`, `wardrobeSuggestions` and `shoppingWardrobeGaps` are adapters. `shoppingRecommendationScoring` adds measured product benefit to its existing ranking rather than replacing that scorer. The backend agent handles supported advisory questions before the existing shopping/closet graph; other requests retain the original paths.

No new durable insight collection, scoring framework, scheduled job, main navigation tab or analytics source of truth was introduced. Only bounded dismissal preferences are added to the existing user profile. [Forty-two implementation/test files](FILES.md) changed relative to the session-start snapshot: 28 existing files and 14 new files, plus this acceptance directory. The five protected outfit presentation files have unchanged hashes in the change inventory (local evidence).

## Inventory and data quality

Inputs come from the authenticated user's inventory path. A normalization layer excludes invalid IDs, drafts, deleted/archived records, explicit unowned products, external suggestions and mismatched owner fields. It deduplicates repeated document IDs and uses the document ID as authoritative. Manual fit, material, pattern and season metadata take precedence over stale AI metadata.

The engine returns real counts for category/subcategory, color/family, fit, material, style, formality, season, weather and occasion, plus favorites and recently acquired pieces. Unknown values stay visible as unknown. Multi-valued distributions can exceed the garment total; they are not mutually exclusive percentages. Inventory includes laundry while readiness excludes it. Incomplete/offline inventory suppresses purchase-gap claims.

The UI requests up to 1,000 inventory documents and treats a full-limit response conservatively as possibly truncated. The existing backend retrieval limit remains 500; larger closets receive the existing explicit limit error. No silent partial backend inventory is presented as complete.

## Gap methodology

Gaps derive from complete outfit roles, actual missing components, explicit occasions/preferences, supplied weather context and optional recorded repeated constraints. The schema covers missing essential/complement, seasonal protection, occasion, footwear, layering, color coordination, versatility and repeated constraints.

Every gap contains type, reason, evidence, current supporting IDs, priority, confidence, information requirements and a conditional benefit. Hypothetical-role counts are checked combinations, labelled conditional on the eventual garment's attributes. They are not guaranteed extra outfits. Color incompatibility or zero validated combinations can produce an information gap instead of a shopping mandate. Style exploration requires an explicit exploration goal, a selected category and sufficiently known style tags. No universal suit, white-shirt, gendered-style or garment-count requirement exists.

Dismissals store an evidence key. Unchanged evidence stays suppressed after relaunch; meaningful inventory/preference changes can allow reconsideration. Zero budget and explicit no-shopping preferences block commerce. A missing role in incomplete metadata is not a high-confidence purchase instruction.

## Validated versatility and purchase evaluation

Candidate outfits contain top + bottom + footwear, or one-piece + footwear, optionally one outer layer. Accessories do not multiply counts. Each candidate reuses AURA's role validation, color/formality/style compatibility scoring and user constraints. Cold supplied temperatures require an identified warm layer; hot supplied temperatures reject heavy parkas. Laundry has a separate ready-combination count.

Enumeration is exact within that scope when the search space fits the 1,536-candidate limit. Larger spaces use deterministic midpoint sampling across the candidate space. Reported counts are observed validated combinations, not extrapolated population estimates; per-item counts are observed appearances. Equivalent ID sets are deduplicated. This is a metadata-based compatibility guide, not proof of personal taste or physical fit.

Gap-role checks are bounded at 512 candidates. Product ranking uses at most 128 per product through the existing recommendation adapter. Product benefits require actual checked combinations containing the candidate; substitutions for equivalent owned garments do not count as added functional variety. Currency/budget/fit uncertainty remains explicit. Existing conservative duplicate suppression is retained for unsolicited discovery, while explicit repeated-basic exploration remains available. Affiliate revenue does not enter the analysis.

## Similarity, rediscovery and style

Exact catalog matches require matching provider/product, selected variant/options/size and color. Very-similar classification requires known type, palette, fit, pattern and material; differing fit, formality, season or purpose prevents a redundancy claim. Identical basics may be intentional. Existing metadata, rather than new image inference, drives these checks.

Wear frequency counts distinct recorded worn days. Plans are counted separately, and wash-cycle counters are not lifetime usage. Rediscovery requires a known last recorded wear at least 30 days ago; recent acquisitions, laundry and known off-season pieces are excluded. A missing history cannot establish never-worn status. With no reliable rediscovery evidence, the stylist asks the user to select an owned garment rather than silently choosing a random “forgotten” piece.

Style output separates explicit preferences, owned style tags and tags observed in actual wear records. Distribution and favorite counts are inspectable evidence. Ownership alone is not treated as preference. No sensitive personal characteristics are inferred.

## Stylist and shopping integration

The deterministic agent supports the thirteen specified advisory questions, including the exact color-coordination and recent-wear phrasing. Numerical claims are calculated outside a model. Color advice counts colors appearing in validated owned combinations. Generic purchase questions offer owned alternatives and request actual product details before claiming a purchase benefit. Relevant supporting IDs accompany the response.

Outfit requests preserve selected IDs, current ownership, availability and existing outfit constraints, and return the existing structured card payload. Deleted required pieces cannot be replaced silently. These paths make zero OpenAI and zero provider requests. The local test's no-gap answer stated **five owned pieces / four validated combinations**, agreeing with the saved data. Grounding evidence (local evidence).

Only an explicit Explore action invokes the existing recommendation/provider path. Preferences, budget, sizing and selected gap feed the existing ranking. Opening Insights, changing its period, dismissing a gap, viewing evidence or asking for more owned outfits does not initiate shopping. Asynchronous results are invalidated when the owner or analysis changes, and the existing provider cache/deduplication remains intact.

## Performance benchmark

Five cold and five immediate warm runs per size, local Node v22.23.4. These are medians from synthetic metadata, not native iPhone timings or latency guarantees. Raw measurements (local evidence).

| Garments | Cold median | Warm median | Candidates checked | Count method |
|---:|---:|---:|---:|---|
| 10 | 1.80 ms | 0.09 ms | 54 | Exact |
| 50 | 30.10 ms | 0.38 ms | 1,536 | Sampled |
| 100 | 28.34 ms | 0.48 ms | 1,536 | Sampled |
| 250 | 28.65 ms | 1.13 ms | 1,536 | Sampled |
| 500 | 28.51 ms | 1.87 ms | 1,536 | Sampled |

The user-scoped cache retains at most eight owners and compares the full normalized input key. Its key includes metadata, history, preferences, day, supplied context and inventory completeness. Adds, deletes, edits, wear and preference/context changes invalidate it. User cleanup clears the relevant cache. Unscoped pure callers do not cache across users. React memoization avoids recomputation on unrelated screen renders. Similarity comparisons are pairwise within roles; the benchmark includes their cost.

Repeat with `node scripts/benchmark-wardrobe.cjs [local path]` after building Functions.

## Firestore, API and image costs

The pure engine makes **zero Firestore reads, zero OpenAI requests and zero Channel3 calls**. Estimated initial Insights reads are N inventory documents + H selected-period daily records + one profile document, excluding security-rule dependent reads and existing infrastructure. Default history is 90 days; 30-day and explicitly selected all-time views use the existing range listener. All-time may load a larger history. Subsequent listener updates refresh changed data; no daily scheduled scan was added.

An uncached backend advisory request uses the existing bounded wardrobe load (up to 500), one profile read, up to 366 daily history documents and existing consent/auth/rate/stream overhead. These are code-path estimates, not billing measurements. Dismissal uses the existing media-safe profile transaction. No unnecessary model/image-analysis request is introduced by statistics.

Measured local transport totals: **one synthetic Channel3 search, zero OpenAI, zero SerpApi, zero live provider requests and zero paid/free live credits consumed**. Existing reserved credits remained **10 → 10**. The local fixture preload bypasses reservation only for synthetic responses and intercepts provider/model transports; it is not an application quota change. Cost and restoration evidence (local evidence).

Permanent provider-image retention remains disabled. The saved/reopened image was an authorized line-art fixture uploaded through Photos and AURA, not Channel3 imagery. Optional AI polishing was not enabled. Native cutout inference was unavailable in this simulator; the existing original-image fallback persisted correctly. No live permanent provider-image storage is claimed.

## Automated checks

Final results: **790 Functions tests / 54 suites and 432 mobile tests / 71 suites passed.** Validation evidence (local evidence). These complete suites include **61 wardrobe scenarios**, **24 wardrobe-agent checks** and the existing **39 stylist-shopping scenarios**. Product-import, visual-search, provider-budget/cache/deduplication and existing owned/mixed-outfit regressions are included in those full suites.

The 61 scenarios cover empty/small/large closets, neutral/colorful/minimalist/streetwear/formal metadata, climate, fits, duplicates, missing roles, laundry, recent/seasonal garments, missing history, unknown metadata, deleted/unowned/foreign items, dismissal, shopping restrictions, zero budget, measured purchase benefit, incompatible colors, conflicting preferences, owner-separated caches and invalidation. Ownership, privacy and fabricated numerical-evidence critical failures: **zero in the tested scenarios**.

Security: **26** repeatable preference and large-save checks, **8** additional staged-photo checks, **24** existing beta rules/storage/rate/deletion checks, and **11** existing shopping ownership checks — **69 passing checks**. Save/profile checks (local evidence), photo checks (local evidence), beta checks (local evidence), ownership checks (local evidence). Client writes use actual emulator rules; administrative fixture setup does not bypass the tested client operations.

Commands run:

```sh
npm test -- --runInBand
npm run typecheck
npm run lint
cd functions
npm test -- --runInBand
npm run lint
npm run build
cd ..
CI=1 npx expo export --platform ios --output-dir [local path]
FIRESTORE_EMULATOR_HOST=127.0.0.1:18899 GCLOUD_PROJECT=demo-aura-local node scripts/test-wardrobe-save-security.cjs
node scripts/benchmark-wardrobe.cjs [local path]
git diff --check
```

The security script refuses non-local hosts and non-demo projects. Existing beta/security harnesses were also run against the isolated emulator ports. Root lint has 9 warnings; Functions lint has 85 warnings, including one new test-only non-null assertion. Both have zero errors. TypeScript, Functions build and iOS export passed.

## Actual iOS simulator flows

App `com.kasat.aura`, iOS 27.2 Simulator, isolated Firebase emulators and Metro. Fixtures used actual app navigation and authenticated local data. Screenshot content contains synthetic garments and no credentials or account identifiers.

| Flow | Observed outcome | Evidence |
|---|---|---|
| A | Closet → Insights: four owned pieces, two validated combinations, no shopping/model request. | Insights (local evidence) |
| B | Selected underused Oxford shirt produced a structured outfit containing that exact owned ID. Rechecked on final runtime. | Outfit (local evidence), IDs (local evidence) |
| C | Formal-footwear gap exposed explicit occasion preference, existing athletic footwear and supporting garments. | Gap evidence (local evidence) |
| D | Explicit Explore returned fixture loafers, listed USD 65, with two checked combinations; one synthetic provider search. | Products (local evidence) |
| E | Fresh Photos upload → actual AURA edit/Save Changes: 4→5 owned pieces, 2→4 combinations, gap removed. Image remained after full app relaunch. | Resolved gap (local evidence), reopened image (local evidence), save data (local evidence) |
| F | Deleted Oxford shirt through actual item actions; 5→4 pieces and 4→2 combinations, with no stale supporting ID. | After deletion (local evidence), data (local evidence) |
| G | Dismissed gap remained suppressed after app stop/relaunch. | Persisted dismissal (local evidence) |
| H | Missing-wardrobe question returned actual five-piece/four-combination evidence and no established purchase gap. | Answer (local evidence), evidence (local evidence) |
| I | More outfits without buying returned owned tee/trousers/footwear, additional cost zero, no model/provider request. | Owned outfit (local evidence), IDs/counters (local evidence) |
| J | Empty inventory showed helpful start-with-owned-garments guidance and no shopping demand. | Empty state (local evidence) |

Runs were independent where necessary: dismissal was cleared in the synthetic profile before testing gap resolution. B/H/I were rechecked after adding the fixture and F after deleting it. Initial save diagnosis used an independent staged-write replay; **the final E run used a fresh upload and app save without that replay**. The final fresh run required restarting Metro to load the current bundle and clearing only synthetic local rate windows exhausted during diagnosis. Original rate state was restored afterwards.

## Corrections found during verification

Selected-item route encoding and stale Expo parameters could lose the required garment; the existing route contract is now respected and general questions clear prior selection. Shopping regression initially changed duplicate-ranking behavior; the established conservative ranking was restored and its existing tests pass.

The add-item focus effect previously cleaned up on controller callback changes, repeatedly saving/cancelling drafts. Focus lifetime is now stable and blur saves the latest state only on real navigation. Photo selection preserves its active draft. Failed uploads wait for an explicit retry instead of retrying on form renders. Regression tests cover these failures, including failed-before/passed-after evidence for focus and active-draft cleanup.

Large photo/final-save writes exceeded Firestore's 1,000-expression evaluation limit. Equivalent scalar/type checks now avoid duplicate evaluation, and unchanged product-import metadata is not revalidated on unrelated edits. Media ownership, exact unexpired permit checks, schema constraints and provider retention controls remain enforced. The repeatable security script tests a 36-field staged write and 49-field final save plus malformed fields, missing/expired permits and cross-user writes.

## Limits and remaining production requirements

- Compatibility is limited by metadata quality and the defined core-outfit scope. Sample counts are lower bounds; accessories, multiple outer layers, aesthetic taste and actual physical fit are not exhaustively modeled.
- Weather/climate is not inferred from location or the current month. Seasonal protection requires supplied temperature/context; season-only stylist questions explain known tags and request missing context. Repeated-constraint inputs must be actual recorded evidence; no new telemetry collector was added.
- Wear history is incomplete by nature. Plans, purchases and favorites are separate signals. Off-season/unknown-history garments are not labelled neglected to fill a dashboard.
- Specific product purchase decisions require actual attributes and compatible currency/offer evidence. Merchant price freshness and new live AI-shopping verification remain partial/pending as in the prior acceptance reports.
- Production Firebase configuration, rule deployment, release monitoring, physical-device/accessibility testing and production-size traffic validation remain necessary before rollout. The simulator Node benchmark is not a device performance certification.
- Provider permission for permanent imagery remains unresolved; keep durable Channel3 image storage disabled. Authorized fixture persistence does not establish a license for provider media.

The original **28-item local inventory**, profile, original daily history and **115 original local rate windows** were restored; 63 task-created rate windows were removed. The simulator app and QA servers were stopped after exporting local emulator state. Global provider reservations were unchanged. No production resources or remote branch were modified.
