> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# AURA stylist shopping acceptance — December 4, 2026

**Implementation and local acceptance pass within the scope below. Overall release verdict: PARTIAL.** The existing closet stylist now supports optional, grounded shopping and mixed outfit ideas. All provider and model traffic in this goal used local fixtures. No new live product or model-quality result is claimed.

Final validation: **705 Functions tests / 52 suites; 424 mobile tests / 68 suites; 39 benchmark scenarios; 11 emulator security checks.** TypeScript, Functions build, iOS export, both lint error checks and whitespace checks pass. The existing dirty branch `fix/toast-date-format` and earlier integration work were preserved. No deployment, push, TestFlight submission, purchase, billing change or optional photo polishing occurred.

This continues the [primary-import](../channel3-primary-2026-12-04/README.md), [personalized-shopping](../channel3-shopping-2026-12-04/README.md) and [visual-search](../channel3-visual-2026-12-04/README.md) acceptances. Their live observations are historical evidence from earlier authorized testing; they do not establish live acceptance of this new stylist integration. [Progress](PROGRESS.md), validation evidence (local evidence), [changed files](FILES.md).

## Architecture before and after

Previously, the agent graph retrieved the wardrobe and style memory, called the existing model for outfit reasoning, validated owned outfit candidates and returned structured AuraCards. Buying-advice routing used wardrobe suggestions separately. Outfit actions assumed closet IDs; catalog retrieval timestamps were too easy to interpret as fresh merchant offers.

The new, default-off boundary runs before that same graph. An ordinary closet request still takes the original path. An explicit shopping request first uses the selected owned outfit or generates closet options once, then searches only the relevant missing/replacement roles through the existing provider and cache. Provider candidates pass deterministic source, merchant, category, price, currency, availability, intent and ownership checks before the existing personalized scorer ranks them. No product is invented by the model.

The response distinguishes owned items from purchases. Refinements retain the selected look, unchanged IDs, occasion and applicable constraints. Chat/local-cache persistence strips catalog snapshots. Saved ideas retain references and placeholders; explicit free refresh reuses the existing shopping sheet. Find Similar returns to the existing image review/crop/consent flow.

Main changes: `shared/productOffer.ts`, `shared/stylistShopping.ts`, `agentShopping.ts`, `agentOwnership.ts`, existing graph/action boundaries, conversation persistence, saved-outfit guards, and `AuraStylistShopping.tsx`. The existing recommendation scorer and product provider remain the sources of truth. All 53 changed source/config/test files and hashes (local evidence).

## 1. Existing closet-only AI stylist — PASS

Ordinary requests invoke the existing graph without a shopping search. Weather, wardrobe availability/laundry exclusion, retrieval, style memory and existing generation tests remain intact. Real simulator flow A generated three owned looks and made zero Channel3/SerpApi requests. Fresh-chat flow I returned a different owned work look, with no inherited shopping context.

Each ordinary fixture conversation made one existing response-model request and seven existing embedding requests. These were intercepted, not paid calls. The synthetic model identifies its output as local test data; these results verify plumbing and owned-item validation, not real-model taste or occasion quality. Flow A screenshot (local evidence) · Fresh work chat (local evidence).

## 2. Shopping intent recognition — PASS within tested phrases

The shared parser handles closet-only, optional purchases, discovery, targeted replacement, cheaper alternatives, similarity review, completion, accessories, explicit budgets, brand/color/fit constraints and owned-item recovery. Relevant follow-ups preserve context; an unrelated new brief clears it. The client uses the feature flag and selected outfit when routing.

The parser is deterministic and English-focused. It is not a claim of unrestricted natural-language understanding; broader phrasing and real-model conversation quality still need the live evaluation described below. Explicit constraints take precedence over generic shopping price preferences.

## 3. Product grounding — PASS

Only normalized provider candidates enter a shopping slot. Stable provider/product/merchant identity, selected options when supplied, currency, validated URLs and the actual returned offer stay attached to that candidate. Missing sizes/variants are not fabricated. Saved references do not preserve price/image snapshots.

The merchant domain must agree with the URL, with an explicit exception for the existing validated Channel3 attributed-buy host. Attribution is preserved without rewriting its URL. Spoofed hosts are rejected. Provider descriptions never become executable instructions or input to an additional product model. Tests cover malicious descriptions, invalid merchant links, nonexistent owned IDs and deleted closet garments.

## 4. Budget enforcement — PASS for deterministic estimates

Money uses integer minor units with currency-specific precision. Owned garments contribute zero additional cost. Total, per-item and category ceilings are distinct; applicable constraints survive refinements. Strict “under” limits exclude equality. Foreign currencies, unknown/invalid prices, unavailable offers and expired offer evidence cannot satisfy an estimated budget. No exchange-rate conversion, zero-priced substitute or automatic budget increase occurs.

Cheaper comparisons refresh a saved reference instead of trusting a client price. The comparison ceiling persists through a later color change. Reused product identities count once, and unchanged purchases still count toward the total. Explicit budgets override generic profile maximums. Every total is an estimate excluding tax and shipping, not a checkout guarantee.

## 5. Price and availability reliability — PARTIAL

**Freshness handling passes; current merchant accuracy remains unverified.** `offerEvidence` separates provider retrieval from merchant verification. Normalization does not invent an in-stock flag. The shared display says “Last listed,” “Check current price,” or “Listed as available; availability may have changed.” A fifteen-minute review window is a conservative application policy, not a Channel3 freshness promise. Only explicit recent merchant verification evidence can produce a verified state.

The current schema reviewed during this work did not provide a merchant-verification timestamp. Free product refresh can repeat stale catalog data. Known out-of-stock offers are rejected. Actual simulator G showed both an unavailable response and an intentionally expired 2020 fixture: the old date and last-listed price remained visible, while budget eligibility required refresh. Generic “Live options/pick” labels were corrected to “Product options/Catalog pick.”

Unavailable recovery (local evidence) · Expired offer (local evidence). Current regional merchant prices, size inventory, shipping and checkout totals remain release-verification requirements.

## 6. Mixed outfit generation — PASS with fixtures

Optional generation starts with closet options and only searches useful gaps or explicitly requested replacements. A complete closet look does not trigger a purchase merely because a budget exists. Equivalent owned duplicates are suppressed for optional recommendations. Formality, weather, color, wide-fit, brand exclusions, currency and budget constrain the existing wardrobe-aware scorer. Affiliate commissions do not influence scoring.

Every purchase has `sourceType: shopping`, an empty closet ID and a validated product reference. Every selected owned item comes from the authenticated user's ready closet. Model generation is reused once, not repeated per product/look. The three-look benchmark shares one category search and one purchase identity across the relevant alternatives; a closet-only option is retained when feasible.

## 7. Multi-turn editing — PASS

The actual simulator sequence selected the second returned date look, replaced only its shoes, requested cheaper shoes, changed color to brown, and returned to owned clothes. The two unrelated owned garment IDs remained identical. The internal fixture outfit occasion was `dinner` and stayed unchanged; the synthetic model's naming/order is not live semantic-quality evidence.

| Turn | Observed result |
|---|---|
| B: another $100, better shoes for second look | Brown fixture loafers, last listed USD65; two original owned IDs retained |
| C: cheaper shoes | Black fixture loafers, USD25; same unrelated IDs |
| C/D after comparison correction | Brown USD30 alternative; USD100 total budget and USD64.99 comparison ceiling preserved |
| E: use only owned clothes | Original owned shoe restored; zero provider/model calls |
| H: reopen chat, better shoes under $80 | Same selected look and occasion; two unrelated IDs retained; new explicit USD79.99 shoe ceiling |
| I: new work chat | No shopping context/products/calls inherited |

The first simulator pass exposed and corrected a lost cheaper-comparison constraint, absent budget values returned as `null`, a reference persistence guard and misleading legacy closet-only copy. Regression tests reproduce those failures. Sanitized conversation with consistent closet aliases (local evidence) · Final brown result (local evidence) · Owned recovery (local evidence) · Reopened chat (local evidence).

## 8. Saved outfit compatibility — PASS

Actual Save Preference created one `purchaseState: idea` record with two real owned IDs and one generic suggested-shoe reference. It did not create a closet garment. After terminating and relaunching the app, Profile → Saved Outfits → saved idea showed the source distinction, placeholder photo, unknown current price and explicit refresh path. Reopening alone made zero provider/model calls.

Owned items alone contribute to wear/laundry/rotation/statistics. Mixed wear and planning are rejected before writes in the action callable and generic client paths, including the older My Looks surface. Saved detail Wear Today is disabled for ideas, with guidance to replace suggested purchases. Legacy saved outfits remain readable/editable. Client rules prevent changing a saved idea into owned or replacing its references; archiving remains allowed.

Cold-reopened idea (local evidence) · Storage/state evidence (local evidence). Closet count stayed **28 → 28**. Provider-image retention remains disabled. The saved reference has no permanent provider photo, offer or price snapshot. This is not a live provider-image storage test; authorized image persistence was verified separately in the earlier primary-import acceptance.

## 9. User interface — PASS in the tested simulator

The existing AuraCard canvas, garment positions, tile proportions and layout geometry were preserved. Ownership/cost information and compact purchase controls surround the card. Product options reuse the existing sheet. Provider preview images use memory-only caching; saved ideas show placeholders. Existing garment details and owned-only actions continue to work.

Actual local iOS flows A–G passed, plus chat reopen and fresh-chat isolation. Product Similar opens review with the selected fixture image and sharing unchecked; no image search is submitted automatically. Image review (local evidence). The simulator is iOS 27.2 using the existing development build and Metro with the final JavaScript sources. No new native/TestFlight build is claimed. Physical-device layout, camera and accessibility coverage remain broader release work.

## 10. API cost optimization — PASS for measured local behavior

**Additional live/paid Channel3, OpenAI and SerpApi requests: zero.** The local provider meter is unchanged at **10 → 10**. A fail-closed fetch fixture intercepted all three providers; alternate Node HTTPS provider calls were rejected. The real local key was never printed and was absent from the iOS export. Synthetic zero-token responses do not measure real model token consumption.

| Actual UI flow | Fixture Channel3 POST / free GET | Fixture OpenAI response / embedding | Notes |
|---|---:|---:|---|
| A ordinary closet | 0 / 0 | 1 / 7 | Existing graph only |
| B optional replacement | 1 / 0 | 0 / 0 | 278 ms stylist boundary |
| B repeat | 0 / 1 | 0 / 0 | Search cache hit; 174 ms |
| C cheaper | 1 / 1 | 0 / 0 | Free comparison refresh; 184 ms |
| C final correction check | 1 / 1 | 0 / 0 | 207 ms |
| D final brown refinement | 0 / 2 | 0 / 0 | Cached IDs, free offer refreshes; 266 ms |
| E owned recovery | 0 / 0 | 0 / 0 | 68 ms |
| F save | 0 / 0 | 0 / 1 | Existing preference-memory embedding |
| F cold reopen | 0 / 0 | 0 / 0 | No automatic offer retrieval |
| G unavailable / expired offer | 0 / 1 each | 0 / 0 | Explicit detail refresh; final screenshots repeated these checks |
| H reopened refinement | 1 / 0 | 0 / 0 | 177 ms |
| I fresh closet chat | 0 / 0 | 1 / 7 | No shopping contamination |

The intermediate D diagnosis also made one fixture POST. Across the entire session there were five fixture search POSTs, nine free-detail fixture requests, two fixture response-model calls and fifteen fixture embeddings; zero SerpApi requests and zero visual-image POSTs. No fixture reservation changed the real meter. Exact counts, minimal provider constraints and timing (local evidence).

Measured shopping-boundary latency was **174–288 ms**, median **207 ms**, with fixtures. This excludes network/model realism and is not a production preview-latency forecast. Candidate pools contained one to three normalized products; one purchase was displayed per selected look. The adapter bounds each turn to three unique searches and six free detail refreshes, reuses existing cache/leases and does not automatically retry billable POSTs. The existing provider implementation estimates one credit per uncached search, zero per detail refresh; no invoice or dollar cost was measured here.

## 11. Privacy and consent — PASS for local checks

Authentication, AI consent, account-scoped reads, existing rate limits and image-sharing review remain in place. Shopping receives minimal category/color/fit/brand/price/locale constraints, not the entire wardrobe, user identifier or private closet photo. The model continues using the existing consented wardrobe path. No automatic purchase, checkout or image transmission was introduced.

Eleven emulator checks verified unauthenticated denial, owner reads, cross-user denial, legacy writes, mixed archival, immutable ownership/reference fields, mixed wear/plan rejection and forged owned IDs. Security results (local evidence). Permanent provider-image rights remain unresolved, so the retention flag remains false; reference-only saving does not grant broader media rights.

Configuration evidence (local evidence). Only the synthetic user's local rate windows were temporarily reset for testing; original counts plus fixture usage were restored before exporting state. Production limits and resources were not changed. Shared evidence excludes credentials, auth tokens, user IDs and raw wardrobe payloads.

## 12. Regression testing — PASS

Baseline: 638 Functions / 403 mobile tests. Final: **705 / 424**. All existing Channel3 imports, variant checks, retailer fallbacks, shopping, visual search, agent generation/action and saved-outfit suites passed alongside the new tests. Existing Puma/Zara import coverage remains present; no additional live retailer request was made for this goal.

The repeatable 39-case benchmark (local evidence) covers every requested scenario, including budget boundaries, real ownership, duplicate suppression, locks, three looks sharing one search, missing/stale/unavailable prices, currency mismatch, quota failures, malicious descriptions, save/reopen and imported ownership. **Zero critical failures** occurred in budget, ownership, grounding, links or unchanged-piece checks. Fixture results are separate from live model-quality evaluation.

Commands: `npm test -- --runInBand` and `npm run lint` in root and Functions; root `npm run typecheck`; Functions `npm run build`; `npx expo export --platform ios`; `git diff --check`. Root lint has nine pre-existing warnings; Functions has 84 non-blocking non-null assertion warnings, mostly fixture-test assertions. No lint errors remain. Suite inventory and validation (local evidence).

## 13. Live verification — PARTIAL / intentionally not performed

The previous authorized live allocation was exhausted. This goal used **zero additional live requests**, as required. Earlier authenticated primary/shopping/visual results remain documented in their own reports. This task does not claim new real-model shopping quality, current merchant pricing or production latency. Further live evaluation requires separate authorization and a bounded credit allocation; it was not treated as a blocker to local implementation.

## 14. Production readiness — PARTIAL

The two stylist flags default off. Enable the backend `AURA_STYLIST_SHOPPING_ENABLED` and client `EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED` together only in a separately authorized release, retaining the existing agent/Channel3 configuration. Local emulators do not require production Secret Manager setup. Configuration guide (local evidence).

Remaining release gates:

- Authorized live stylist-quality and real latency evaluation, including broader conversational phrasing and multiple merchants/locales.
- Independent merchant price, inventory, size and checkout verification; catalog refresh is insufficient evidence of merchant freshness.
- Production secret/flag/rules/index/scheduled-cleanup verification during a separately authorized deployment. No production configuration was changed here.
- Physical-device UX/accessibility checks and existing camera permission/capture acceptance.
- Retention permission before any permanent provider-image storage. Reference-only outfit ideas remain usable while that permission is unresolved.

All achievable local checks are complete. The exported local fixture state is retained for continuation, and the test app/bundler/emulators were stopped after evidence capture. Cleanup and privacy scan (local evidence).
