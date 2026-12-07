> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Wardrobe purchase and usage intelligence — acceptance

Started December 5, 2026; simulator evidence continued after midnight on December 6. This report covers the seventh feature phase and preserves the six earlier phases. All new runtime verification uses the local `demo-aura-local` Firebase emulators and synthetic financial records. No deployment, push, TestFlight upload, billing change, production schedule, notification, paid credit or live provider/model request was authorized or performed.

Local implementation and achievable acceptance are complete. Production readiness remains **PARTIAL**, with the release requirements listed below. The original QA database, images and accounts were restored after testing.

## Architecture and source of truth

Existing garment `price`, `priceAmount`, `purchasePrice`, `retailPrice`, `estimatedValue` and imported product prices are ambiguous. They remain backward compatible reference fields and do not establish actual spending. A confirmed wishlist purchase is a trusted migration source only when its owner, stable import identity and associated garment agree. Upload timestamps are never inferred purchase dates. Laundry's `wearCountSinceWash` is not lifetime usage.

Shared TypeScript modules implement money, canonical purchases, per-currency analysis, outfit values, financial intent and wear identities. The mobile purchase-history screen, Insights entry, optional garment editor, wishlist scenarios and outfit disclosure use those helpers. Authenticated Functions own purchase/wear mutations and the deterministic stylist route. Firestore owns private source records; in-memory analysis caches are disposable.

`users/{uid}/purchases/{itemId}` contains version, owner, stable garment identity, descriptive category/brand/retailer, acquisition type, confirmation/source, nullable amount in minor units, currency, nullable purchase date, original retail amount, cumulative refund amount/date, returned flag, notes, optional wishlist link/target, timestamps and optimistic revision. An estimated or unknown record is distinct from a confirmed zero. A gift's retail price is not spending.

`wearEvents` stores the action identity, unique owned garment IDs, local calendar day, timestamp and active/undone state. `wearSummaries` stores recorded count, legacy count and first/last timestamps. `wearDayClaims` deduplicates the default daily action across screens. `financialState` stores the private hide-money preference and bounded migration progress; `purchaseDeletions` prevents deliberately erased purchase information from reappearing through migration.

## Changed files and engineering corrections

The phase-specific file manifest (local evidence) lists 60 source, rule, index and validation files with final SHA-256 hashes against the private pre-phase snapshot. All 920 pre-existing snapshot files remain present. Previously dirty work was retained; no AuraCard geometry file changed during this phase.

| Area | Principal files |
|---|---|
| Shared arithmetic and evidence | `shared/wardrobeMoney.ts`, `wardrobeFinancial.ts`, `wardrobeFinancialIntent.ts`, `wardrobeFinancialOutfit.ts`, `wardrobeWear.ts`, `wardrobeEvidence.ts` |
| Private transactions and rules | `functions/src/wardrobeFinancial.ts`, `functions/src/shared/wardrobeWear.ts`, existing wishlist/action callables, `firestore.rules`, `firestore.indexes.json` |
| Financial UI and state | `app/purchase-history.tsx`, item/Insights/wishlist routes, `src/components/financial/`, optional Add Item sections, `src/lib/wardrobeFinancial.ts` |
| Wear and account lifecycle | `src/lib/items.ts`, `wearOutfit.ts`, `localCache.ts`, `src/utils/dailyOutfits.ts`, AuthContext and AccountDeletionScreen |
| Deterministic chat | `functions/src/ai/wardrobeIntelligence/agentFinancial.ts`, agent routing, `askAura.ts`, `askAuraStream.ts`, client routing/conversation context and InputBar accessibility |
| Verification | Financial/concurrency/client tests, `scripts/benchmark-wardrobe-financial.cjs`, `scripts/test-wardrobe-financial-security.cjs`, updated regression tests and this report's evidence |

Actual simulator testing exposed a financial question falling through to legacy model routing. Both current and legacy chat routes now handle financial questions before model creation. Financial turns are removed before conversation truncation, while garment identity survives for follow-ups; financial queries also skip weather fetching and raw prompt debug logging. Other corrections cover a concurrent wear race, unknown suggested prices, refreshed outfit offers, current edited-price labels, returned garments' retained wear counts and accessible chat/editor controls. The complete regression suites were rerun after these changes.

## Monetary and value methodology

- Validate supported currency codes and decimal precision. Parse decimal text with BigInt into non-negative, safe integer minor units; reject unsupported input, negative amounts, nonzero excess precision and oversized values. No exchange-rate API or cross-currency sum exists.
- Sum integers exactly. Average, median and displayed cost per wear use half-up rounding at the minor-unit boundary. USD/INR/GBP/EUR/CAD/AED and zero/three-decimal currency cases are tested.
- Confirmed net acquisition cost is paid amount minus cumulative refund. Refund cannot exceed paid amount. Current wardrobe value includes only eligible owned, non-returned garments with confirmed costs. Historical purchases remain after garment removal; their inclusion is separately labelled. This is acquisition cost, not resale or market value.
- Every aggregate includes coverage. Unknown costs are excluded rather than treated as zero. Unowned recommendations, unconfirmed wishlist entries and imported advertised prices cannot inflate wardrobe spending. Per-category/brand/retailer statistics, average/median, highest prices and dated history use the same canonical records.
- Purchase-date filters support week, month, previous month, year, previous year, all time and custom inclusive ranges, plus category/brand/retailer/currency/acquisition/refund filters. Unknown-date purchases are excluded from dated totals and disclosed. Net spending by purchase period allocates subsequent refunds back to that purchase; it is not a cash-flow statement of refund payment dates.
- Recorded cost per wear is confirmed net cost divided by valid recorded wears. Zero wears and unknown costs have explicit empty states. Target wears use exact integer ceiling; strict-less-than targets use floor plus one. No assumption of complete lifetime wear history is made.
- Hypothetical shopping scenarios reuse the displayed price and make no search. They state that future usage is not guaranteed. Outfit value deduplicates pieces and separately shows owned confirmed cost, suggested prices, per-currency coverage and unknowns. A freshly requested offer updates the optional value display without an extra provider request. AuraCard canvas geometry is unchanged.

## Wear and purchase integrity

Daily, generated, saved, calendar and manual wear paths converge on the same transaction. Authentication, active-account state, ownership, deletion fences and returned/draft eligibility are checked server-side. Event, summaries, current laundry metadata and calendar/outfit projections commit atomically. Default day/garment claims prevent duplicate accounting across screens; explicit new-wear actions permit legitimate separate uses. Client request coalescing and persisted action receipts cover repeated taps, retries and relaunch. Reversed events retain tombstones so an old retry cannot resurrect the wear.

Undo recalculates affected summaries and first/last wear dates from bounded queries, restores compatible laundry state and updates calendar projections. Planning, viewing, generating, saving and purchasing do not record wears. Mixed suggestions are never treated as owned. Legacy event/calendar backfill is paged and idempotent; missing pre-tracking history remains unknown. No invented historical count is inferred from laundry state.

Purchase edits use revisions. Wishlist confirmation writes one canonical purchase using its stable import ID before the optional photo/review handoff. Repeated confirmation and repeated import cannot create a second cost. Removing a garment retains historical purchase accounting; explicit permanent purchase deletion clears purchase aliases and linked wishlist actual-paid data and prevents migration resurrection. Existing recursive account deletion removes private purchase, wear, summary, settings and receipt data.

## Intelligence, privacy and performance

The stylist detects financial questions before provider/model routing, reads bounded private records and returns deterministic arithmetic with coverage. Garment usage, targets, expensive/low-cost-per-wear items, brand spending, purchase periods, saved outfit value and rediscovery use the same shared analysis. Follow-up context is preserved. Financial turns are redacted from later external-model conversation context. Existing AI consent applies; hide-money preference suppresses financial answers.

Rediscovery considers acquisition recency, season/weather, formality/purpose and recorded evidence. Expensive, seasonal and special-occasion garments receive no poor-purchase score. No numerical calculation requires OpenAI, Channel3, SerpApi or a daily scheduled calculation. Financial records are never sent to shopping providers or shared product caches.

The client uses one account-scoped financial subscription set, request coalescing, account/epoch guards and invalidation on purchase/wear/refund/settings changes. Logout clears private in-memory analysis. Ordinary closet entry has no mandatory financial onboarding. Money can be hidden; outfit value and shopping scenarios are collapsed by default. The chat composer's accessibility grouping was corrected so its text field and Send button are individually available.

### Performance benchmark

Thirty cold and warm samples per wardrobe, with 52 independently summarized historical events per garment. These are local JavaScript arithmetic measurements, not production load or native retained-memory profiling. Full evidence: performance.json (local evidence).

| Garments | Historical events | Cold p95 ms | Cached p95 ms | Heap delta MiB |
|---:|---:|---:|---:|---:|
| 10 | 520 | 0.46 | 0.01 | 1.50 |
| 50 | 2,600 | 1.63 | 0.12 | 4.70 |
| 100 | 5,200 | 2.13 | 0.09 | 8.54 |
| 250 | 13,000 | 5.59 | 0.43 | 13.51 |
| 500 | 26,000 | 7.56 | 0.43 | 27.87 |

Heap deltas include synthetic inputs and transient allocations, not retained heap attribution. At 500 garments serialized inputs are about 372 KB; one-time event summarization took 1.24 ms. Pure analysis has zero Firestore reads and zero provider/model calls.

### Firestore access budget

Initial private financial queries read up to 501 purchases and 501 summaries (500 displayed plus a sentinel), and settings/migration records. The existing inventory listener is capped at 1,000. Identical components reuse the financial store; renders do not issue fresh queries. Explicit load-more grows the visible window. Garment wear history pages 25 records plus a sentinel. Legacy backfill works in batches of 25. The deterministic stylist bounds each of four data collections at 501 and state at 10; it discloses incomplete coverage rather than reading all wear history. A wear action caps its garment set at 50 and uses transactional per-item updates; undo reads only neighboring active events. These are code/query limits, not a production billing or concurrency measurement.

## Automated validation

Final results: **1,029 Functions tests / 60 suites; 468 mobile tests / 74 suites; 145 local security checks**. The complete suites include earlier product-import, visual-search, shopping, stylist, wardrobe-intelligence and wishlist regressions. Financial arithmetic/coverage benchmark contains 75 passing scenarios; financial stylist has 23 checks; financial client retry/account isolation has 7. Expected monetary results are independently calculated. A concurrent wear race was reproduced, corrected and re-tested.

Security groups: 38 financial, 38 wishlist, 34 staged/final garment saves, 11 shopping ownership and 24 existing beta checks. Coverage includes anonymous/foreign access, forged owner/financial/wear fields, currency and refund validation, concurrent/idempotent events, deletion fences, private settings, recursive account cleanup and real Firestore rule enforcement. Large valid item saves still pass the 1,000-expression rule budget. Evidence: financial (local evidence), wishlist (local evidence), save (local evidence), ownership (local evidence), validation summary (local evidence).

Commands: `npm test -- --runInBand` at root and Functions; `npx tsc --noEmit`; `npm run lint` at root and Functions; `npm run build` in Functions; `npx expo export --platform ios`; native Debug simulator build; `git diff --check`; `node scripts/benchmark-wardrobe-financial.cjs`; the financial, wishlist, wardrobe-save, shopping-ownership and beta emulator security scripts. Lint has zero errors (20 root and 113 Functions warnings). Native build has zero errors and 884 dependency warnings. These warning baselines remain release-audit work; no warning-free claim is made.

## Runtime request and cost verification

The local transport harness blocks external provider/model traffic and supplies explicitly synthetic catalog responses. Across this phase: **zero live Channel3, OpenAI or SerpApi requests; zero provider credits consumed; $0 live-provider cost**. Three synthetic catalog requests supported the advertised-price and explicit-offer-refresh checks. They are not live retrieval evidence and were not triggered by financial arithmetic.

Four model attempts were blocked before reaching a provider: three SDK attempts from the initial legacy-routing defect and one background authorized-photo ingestion attempt while the local AI gate was enabled. The routing defect was corrected. Final iOS wardrobe-value, named-wear-count and target-follow-up questions added **zero provider requests and zero model attempts**. Authenticated legacy `askAura` and streaming requests also returned deterministic values with zero added attempts. Their cold local elapsed times were 3,402 ms and 3,729 ms, including client authentication/setup; these are not production latency estimates. Counter evidence and attribution are in runtime-costs.json (local evidence) and legacy route checks (local evidence).

Provider images remain preview-only where retention permission is unresolved. Permanent persistence was exercised only with authorized local fixture photos. Financial calculations require neither retained provider images nor live offer refreshes.

## Actual iOS acceptance

See sanitized flow evidence (local evidence). Local Firebase Auth credentials remain private. The QA adapter signs into real emulator accounts; application navigation, financial callables, listeners and rendering are actual implementation. The native photo picker does not expose actionable image-selection semantics in this automation environment. A/E/F/G therefore use authorized test-photo drafts followed by real iOS review/save. This is documented assistance, not a claim of fully automated native picker coverage. Twenty-two historical C events were submitted through the authenticated implementation after two manual UI events; summaries were not seeded.

| Flow | Observed result | Evidence |
|---|---|---|
| A | Confirmed $120 owned garment; historical total $75 → $195 | Explicit confirmation (local evidence), cost (local evidence) |
| B | One wear $120; second legitimate wear $60 | One wear (local evidence) |
| C | 24 active events and summary count 24; $5 per recorded wear | 24 wears (local evidence) |
| D | Actual paid edited to $96; 24 wears → $4; total $171 | Edited cost (local evidence) |
| E | Unknown-cost garment saved; purchase count and $171 total unchanged | Unknown cost (local evidence) |
| F | $119 advertised preview remains reference-only; authorized-photo save creates no purchase | Advertised preview (local evidence) |
| G | Listed $89; actual $60 used once; 21 owned, three purchases, $231 total; confirmation/import retries unchanged | Actual paid (local evidence) |
| H | $96 owned value separate from $89 suggested cost; unknown before explicit fixture refresh; scenarios $8.90/$3.56/$1.78 for 10/25/50 wears | Separate totals (local evidence), hypothetical (local evidence) |
| I | $231 recorded value with 3/21 coverage; named jacket has 24 wears; contextual $5 target needs 20 total wears and zero more; no provider/model attempts on final checks | Value (local evidence), wear count (local evidence), target follow-up (local evidence) |
| J | Actual logout and second emulator account show 0/0 coverage and no primary amounts; primary account still has three purchases | Second account (local evidence) |
| K | Native termination/relaunch retained canonical purchase and wear count; later return to primary account retained $96, 24 wears and 21 owned garments | Recorded in sanitized flow evidence |
| L | 24 → 25 → 24 wears; cost per wear $4 → $3.84 → $4; reversed tombstone visible | Undo (local evidence) |
| M | $24 partial refund → net $72, $3/wear and $207 history; full $96 refund plus return → net $0, $135 history, 20 owned; 24 wears retained and new wear rejected; UI reset restores original test values | Partial refund (local evidence), Full refund/return (local evidence) |

## Verdicts

### 1. Purchase information

PASS locally: optional canonical actual/estimated/unknown costs, known zero, acquisition types and stable wishlist handoff.

### 2. Monetary calculation correctness

PASS: integer precision, validated currencies, exact sums, refunds, rounding and targets; no critical benchmark failures.

### 3. Wardrobe purchase value

PASS locally: current owned value separated from historical purchases and advertised prices, with per-currency coverage.

### 4. Cost per wear

PASS: observed $120/24=$5 and $96/24=$4, with zero/unknown states and recorded-history disclosure.

### 5. Wear-history integrity

PASS locally: atomic event/summary/projection writes, cross-screen daily deduplication, explicit legitimate additional wears, retry safety and undo.

### 6. Spending history

PASS: purchase-date periods/filters, unknown-date disclosure, refunds and retained history after garment removal.

### 7. Refund handling

PASS locally: partial/full refunds and return exclusion observed in iOS; retained wear history, invalid new wear rejection and reset verified.

### 8. Wardrobe value insights

PASS locally: grounded usage and rediscovery, season/recency/purpose context and no judgmental expensive-item scoring.

### 9. Hypothetical purchase evaluation

PASS: actual iOS scenarios and targets use existing displayed prices with future-use caveats and no search for arithmetic.

### 10. Outfit value

PASS locally: owned and suggested costs stay separate; refreshed offers and unknown coverage verified without changing AuraCard geometry.

### 11. AI stylist grounding

PASS locally: numerical answers, named garment resolution, follow-up target and coverage observed in iOS without model/provider attempts; both legacy entry points verified independently.

### 12. User interface

PASS for local financial flows A–M with documented photo-handoff assistance. Optional dark-theme controls preserve existing navigation. Native photo-picker automation and physical-device accessibility remain unverified; development screenshots include the existing warning overlay.

### 13. Performance

PASS for bounded local arithmetic; PARTIAL for production load/native retained-memory validation.

### 14. Privacy and security

PASS locally: all 145 security checks and actual logout/account-switch isolation passed. Private financial data and model-context filtering are covered; production deployment behavior remains a release audit.

### 15. Existing functionality regression

PASS for all complete automated suites, builds and local security checks; physical-device and production behavior are not inferred from these results.

### 16. Production readiness

PARTIAL. No production resources were changed. Release gates below remain.

## Consolidated seven-phase inventory

| Phase | Implemented and previously verified | Remaining scope |
|---|---|---|
| [1. Channel3 primary import](../channel3-primary-2026-12-04/README.md) | Authenticated Zara Chocolate/variant/SKU/$119 preview, primary-after-cache lookup, invalid variant protection, Puma fallback, cache/coalescing and authorized fixture persistence | Permanent provider-image retention remains disabled without permission |
| [2. Personalized shopping](../channel3-shopping-2026-12-04/README.md) | Catalog discovery, deterministic personalization, strict budgets, compatibility, pagination, fallback and explicit offer refresh | Fresh production provider/freshness/load validation |
| [3. Visual search and Find Similar](../channel3-visual-2026-12-04/README.md) | Image/crop/library and closet/product alternatives; previously authorized live image lookup | Physical-camera/device coverage; no new live-credit claim |
| [4. Shopping-aware stylist](../channel3-stylist-2026-12-04/README.md) | Structured closet/mixed outfits, budgets, follow-ups, saved references and ownership grounding | Fresh live provider/model quality audit |
| [5. Wardrobe intelligence](../wardrobe-intelligence-2026-12-04/README.md) | Owned inventory, gaps, combinations, versatility, duplicate/contextual underuse and grounded questions | Production scale and device/accessibility audit |
| [6. Wishlist intelligence](../wishlist-intelligence-2026-12-05/README.md) | Saves, historical prices, drop/target/restock/in-app updates, bounded monitoring and purchase handoff | Real push delivery; provider historical-data rights; production monitoring remains disabled |
| 7. Purchase and usage intelligence | Canonical paid costs, refunds/returns, per-currency value/history, event-based CPW, scenarios, outfit value and deterministic stylist; local A–M and QA restoration complete | Production load, deployed rules/indexes/migration and physical-device validation |

Earlier reports are evidence of their own runs; their live tests were not repeated during this zero-live-request phase.

## Remaining application release requirements

Resolve provider image and durable price/history retention permissions before enabling those paths. Verify fresh live prices, stock, visual relevance and stylist model/provider quality under an explicitly authorized future budget. Complete real push delivery, physical-camera/device/accessibility QA, production load/read-cost/concurrency validation, index/configuration review and end-to-end deployed account deletion. Review existing lint/dependency warnings. Financial migration deliberately does not recover ambiguous legacy paid prices or unrecorded lifetime wears; users can confirm purchase information explicitly. Financial lists above the loaded bound disclose partial coverage and require explicit pagination.

## Original QA state restored

The app was stopped before importing the complete pre-phase Auth, Firestore and Storage export. A fresh post-restoration export contains the same **184 Firestore document payloads**, byte-for-byte after ignoring export record ordering. All **eight Storage objects** retain identical names, metadata and image bytes despite regenerated export filenames. Both original Auth accounts and their credential/identity fields are preserved; Firebase normalizes four session/bookkeeping fields during import. The original local AI gate setting was restored with the database, without changing production configuration.

The original primary QA account again has 17 owned garments, three wishlist documents, no wear-event documents and no new purchase/summary/settings collections. These are the exported pre-phase values; the $75 confirmed wishlist purchase seen at the start of UI testing was a subsequent migration, which restoration also removed. No financial fixture records remain. The app is left stopped to avoid immediately rerunning that migration. Restoration evidence (local evidence) records the comparison without account identifiers or credentials. The private original export remains available outside the repository.
