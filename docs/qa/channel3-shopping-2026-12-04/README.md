> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Channel3 personalized shopping acceptance — 2026-12-04

**Local shopping integration and live verification pass. Production readiness remains PARTIAL.** Channel3 is the primary discovery provider behind the existing shopping screens. Deterministic personalization, strict constraints, private wardrobe scoring, conditional SerpApi fallback, current-offer refresh, and explicit pagination are implemented. The existing product-link integration is preserved.

This is a local acceptance record, not a production deployment or a public provider benchmark. No push, deployment, TestFlight submission, credit purchase, billing change, or permanent live Channel3 image save occurred. **Three of the four authorized additional free credits were used.**

Baseline: [completed product-link acceptance](../channel3-primary-2026-12-04/README.md), 590 Functions tests and 370 mobile tests. Final: **610 Functions tests / 48 suites; 386 mobile tests / 64 suites.** [Progress record](PROGRESS.md).

Subsequent continuation: [visual search and Find Similar acceptance](../channel3-visual-2026-12-04/README.md) used the one remaining authorized free credit and reached 638 Functions / 403 mobile tests. The measurements below remain the historical shopping-only results; the continuation records its separate live image search, image-sharing controls and release limitations.

## Previous and updated architecture

| Area | Previous behavior | Updated behavior |
|---|---|---|
| Home / Insights | Deterministic ranking of curated products | Existing surfaces use consented Channel3 discovery and local ranking; curated behavior remains available when live search is disabled |
| AI stylist / outfit suggestions | ShopOptionsSheet could request SerpApi Google Shopping | Same sheet and provider boundary; Channel3 primary, SerpApi recovery |
| Discovery | SerpApi search, potentially followed by up to four immersive merchant requests | One Channel3 search per uncached explicit search/page; no successful-primary fan-out |
| Cache | User-scoped SerpApi snapshots, 24-hour default; incomplete key | Isolated fallback keys include locale, strict budget, result count, condition and page; Channel3 caches only IDs/cursor for five minutes |
| Personalization | Soft preference penalties and existing wardrobe/gap/feedback signals | Hard exclusions and amount ceiling, precise size evidence, fit and actual wardrobe compatibility, quality and diversity |
| Saved state | Existing user-scoped shopping feedback with catalog snapshots | Channel3 saves only stable IDs/source alongside the user's action; no provider image/catalog snapshot |
| Affiliate handling | Skimlinks and affiliate/merchant rank bonuses | Attributed Channel3 offers pass through unchanged; Skimlinks retained for eligible legacy links; commission is not a ranking signal |

The flow is: existing screen → minimal preference-derived request → authenticated/consented callable → valid cache → Channel3 → conditional SerpApi recovery → private local filtering/ranking → existing cards/sheet. Channel3 cache loads hydrate stable IDs using free product-detail calls. View item refreshes the same product and retailer before opening its offer.

## 1. Shopping provider integration — PASS

The existing safe fetch, secret binding, consent/account fences, global request reservation, temporary cache lease, and image normalization are reused. New code stays behind the existing product-provider boundary.

- `POST /v1/search` uses documented default mode, bounded limit, availability, condition, price ceiling and locale. No realtime lookup, agentic search, sticker generation, or optional AI image polishing was added.
- `GET /v1/products/{product_id}` refreshes cached products and outbound offers. A selected retailer is retained using the documented website filter.
- Signed, expiring page tokens are bound to the normalized query and locale. Pagination occurs only on an explicit request.
- Category/brand/color/merchant IDs are documented provider capabilities. This implementation uses query terms and provider-neutral local constraints where only human-readable preferences are available; it does not invent provider IDs or send unsupported filters. Similar-product and taste-profile endpoints are not needed by this implementation.
- A usable Channel3 result prevents SerpApi fan-out. Miss/error recovery preserves the old provider, unless its flag/key disables it. Pagination and cache-only reads never launch a fallback paid search.
- No automatic retry of a possibly billable POST. Auth/quota failures open a brief circuit; daily/minute reservations fail closed. Provider timeout is eight seconds; the callable is bounded to sixty seconds.

Official contracts reviewed: [search](https://channel3.ai/docs/guides/make-a-search), [offers](https://channel3.ai/docs/guides/offer), [variants](https://channel3.ai/docs/guides/variant), [pricing](https://channel3.ai/docs/pricing), [caching](https://channel3.ai/docs/guides/caching), and the current OpenAPI schema. Schema fields were used where prose examples differed.

### Local configuration

`functions/.secret.local` is ignored by `functions/.gitignore` (`*.local`), has mode `0600`, and contains an available credential. The emulator's real outbound fetches confirmed authentication headers were present without printing their values. Channel3 returned HTTP 200. No production Secret Manager setup was needed for this emulator run. The final iOS export contains no local Channel3 credential. Configuration evidence (local evidence).

QA flags enabled Channel3 as primary, disabled permanent image retention and live SerpApi fallback, and set a paid ceiling of ten local reservations: six previous reservations plus at most four further searches. The final local counter is nine. Production flags/resources were not changed.

## 2. Personalized recommendations — PASS

The existing preferences now support an optional strict maximum item price in the existing Shopping Preferences screen. Decimal entry was verified at 40.50. No onboarding was added.

Hard constraints run before ranking: explicit avoided brands, materials and styles; strict amount budget; known currency mismatch; unavailable products; invalid prices; and multiple equivalent owned items unless the caller explicitly allows duplicates. Unknown price/currency cannot satisfy a strict budget. Unknown size stays unknown; alphabetic sizes match normalized complete values, and numeric sizes require matching region evidence.

Soft signals use available brands, colors, styles, materials, fit, sizes, budget tier, sustainability/condition, goals, feedback, favorites/worn items, actual closet compatibility, contextual occasion/season/weather, and product/image quality. Explicit choices take precedence over wardrobe-inferred color terms. Weather stays on device and is used only when the existing location permission and weather state allow it. No missing attributes or preferences are fabricated.

Weights are configurable through `SHOPPING_RANKING_WEIGHTS` and the scoring input. Hard constraints cannot be disabled by setting soft weights to zero. Raw scores rank products before display-score clamping, avoiding artificial ties at 100. Product identity and cross-retailer duplicates are collapsed; greedy diversity reduces repeated brands/categories.

### Six profiles, one fixture pool

The following outputs were generated from the actual scoring implementation and the same eight-product fixture pool. Full results and reasons (local evidence).

| Profile | Inputs | Observed result |
|---|---|---|
| A | Minimalist, cream, wide fit, maximum USD100 | Wide leg trousers, USD70, ranked first; five eligible products |
| B | Streetwear, black, oversized, maximum USD150 | Oversized graphic tee, USD55, ranked first; seven eligible products |
| C | Professional/smart casual, navy, maximum USD200 | Smart casual blazer, USD150, ranked first; seven eligible products |
| D | Everyday, maximum USD40 | Everyday cotton tee, USD19, ranked first; two eligible products |
| E | Empty closet and no shopping preferences | Eight products remain available for general exploration; no invented wardrobe match |
| F | Thirty owned garments/accessories, preferred brand, avoided brands/material, maximum USD100 | Only two permitted trousers remain; restricted brands, wool and equivalent owned tees are suppressed |

F does not specify a fit preference; its result should not be interpreted as evidence of a wide-fit preference. Missing attributes, wrong currency, unavailable size evidence, configurable weights, diversity and duplicate suppression are covered by tests.

## 3. Wardrobe compatibility — PASS

Scoring uses actual garment categories, colors, material/style information, favorite/worn signals and existing saved-look/gap context. Canonical garment categories take precedence over ambiguous names. Complementary categories and compatible palettes raise scores; repeated near-equivalent garments are suppressed. Explanations are generated only from the signals that contributed evidence.

Existing gap detection remains intact; no separate gap-analysis feature was introduced. An outfit ID alone cannot justify claiming that an item completes an outfit. Empty closets do not receive invented owned-item explanations. Compatibility remains a deterministic heuristic, not a guarantee that every garment combination will suit a person.

## 4. Product quality — PASS within tested coverage

Normalization validates identity, adult/presentation constraints when known, category, eligible merchant domain, HTTPS URL, exact currency, positive price, strict budget, stock/condition evidence and decodable product images. Multiple eligible retailers become one card using the lowest eligible offer. Product-bound images are used; sibling variant thumbnails are not substituted. Explicit selected-color contradictions are rejected.

Live verification exposed category-specific attributes such as `top-fit` and `fabric`. These are now retained for fit ranking and material exclusions. Canonical categories also take precedence over title words, preventing a shirt dress from becoming a top merely because its title contains “shirt.”

Search size availability can be null, so no availability promise is inferred from a size label. The UI says “Check availability” and shows when the price was retrieved. No comparison discount is invented.

### Independently checked live offer

The iOS streetwear result included **Creep Oversized Hoodie Jet Black**, Kiss Chacey, product ID **1Nj8ypJ**. The initial search price was USD45. Free product-detail retrieval and the first actual merchant landing showed USD44. View item now updates the displayed card from those refreshed facts, including its image, before opening the preserved attributed offer. Saved state survived returning from Safari. Refreshed saved card (local evidence).

One subsequent merchant landing localized itself to an Australian price presentation. AURA preserves the provider's USD response and supplied link rather than rewriting attribution or guessing retailer locale parameters. Merchant-side localization, shipping eligibility and checkout totals remain external limitations; a final purchase was not tested.

## 5. AI cost optimization — PASS

Discovery, filtering, sorting, ranking, wardrobe matching, explanations and recommendation saving made **zero OpenAI requests**. No wardrobe photos, names, emails, Firebase IDs or full closet objects were sent to Channel3. Queries contain only bounded relevant product terms and locale/price/condition filters; private ranking remains on device. User IDs were removed from outbound Skimlinks wrapping.

The separate Puma import regression made two OpenAI transport attempts, both answered by the existing local stub. Those are not shopping recommendation requests and are not paid OpenAI calls. Production token costs cannot be inferred from stub responses. Transport evidence (local evidence).

### Measured usage and latency

| Check | Channel3 paid searches | Free detail requests | OpenAI |
|---|---:|---:|---:|
| First live Home discovery | 1 | 0 initially | 0 |
| Live oversized/streetwear discovery | 1 | Subsequent hydration/offer refresh measured below | 0 |
| Three simultaneous authenticated trouser lookups | **1 total** | Two waiting callers hydrated the cached IDs | 0 |
| Entire live shopping verification, including revisits and link checks | **3** | **62** | **0** |
| Save live shopping recommendation | 0 | 0 | 0 |
| Final rapid-navigation test: Find, Closet→Home, Profile→Home | 1 fixture search total | 0 extra requests on the two returns | 0 |

Live search HTTP response times were **1702, 1682 and 1779 ms**. Final fresh server search/normalization samples were about **3.0–3.3 seconds**. The three concurrent callable responses took **5897, 16465 and 20243 ms**, with one cache miss and two cache hits. A separate cache-only hydration took **12832 ms** end to end. These are observed local measurements, not a production latency promise. Free refreshes trade additional requests/latency for current facts.

Cost measurements (local evidence) · Concurrent responses (local evidence) · Final navigation evidence (local evidence).

### Credit reconciliation

The authenticated dashboard showed Free tier, no added payment method, 9/1000 monthly credits used and 991 remaining before testing. Afterward it showed **12/1000 used, 988 remaining**, with bonus credits unchanged at 1000. Total API requests rose **23→88**, exactly matching **3 searches + 62 free detail calls**. No paid overage or purchase was enabled. **One of the four authorized additional credits remains unused.** Dashboard observations (local evidence).

The documented search cost is one credit; product-detail retrieval is free. [Current pricing](https://channel3.ai/docs/pricing).

### SerpApi comparison

The previous provider could make one Google Shopping request plus up to four immersive product requests. The new successful-primary flow made **zero live SerpApi requests**. Conditional fallback and no-fan-out behavior pass automated tests. Live SerpApi billing was not exercised or estimated; no claim about savings under a particular SerpApi subscription is made.

## 6. Shopping UI — PASS

The existing navigation, typography, card styling, palette, spacing and AuraCard canvas are preserved. Home, Insights and stylist/outfit suggestions share the shopping sheet; no unrelated screen redesign or extra recommendation sections were added.

Actual local iOS tests verified:

- Relevant fixture and live cards, decodable photographs, brand/retailer, prices, grounded reasons, save and View item actions.
- Profile A's trousers first; changing the actual preference screen to maximum 40.50 plus avoided wool removes over-budget/wool products. The remaining USD25 tote reflects both restrictions and the synthetic closet's owned-tee suppression.
- Saved state and navigation back from Safari. The live card refreshed from USD45 to USD44.
- Four-card reveal uses already loaded results. Explicit Find more options fetches a signed next page and appends unique products; no automatic page prefetch.
- Empty and failed providers show safe recovery; Try again recovers once the fixture provider is restored.
- Cold Home mount is cache-only. Identical Firestore snapshots on tab focus retain the existing screen state. Two rapid tab returns caused **zero additional provider requests** after the initial search.
- Client debounce/coalescing/cancellation tests pass, including one cancelled subscriber alongside another interested subscriber. Firebase operations already accepted by the server cannot be cancelled by the client; they remain bounded and are not automatically retried.

| Evidence | Screenshot |
|---|---|
| Fixture fit/wardrobe ranking | Profile A (local evidence) |
| Strict price/material preferences | Filtered result (local evidence) |
| Explicit provider pagination | Next page (local evidence) |
| Safe empty/retry states | Empty (local evidence) · Error (local evidence) |
| Actual live discovery | Home (local evidence) · Initial products (local evidence) |
| Current offer, correct photograph and saved state | Refreshed live card (local evidence) |

Screenshots were visually inspected. Some development captures contain the existing Expo warning banner; the final refreshed-offer capture is unobstructed.

## 7. Existing product import regression — PASS

All previous import tests remain in the passing Functions/mobile suites. The earlier live Zara exact-variant, invalid-variant, zero-AI preview and authenticated Puma-miss evidence remains in the [primary acceptance report](../channel3-primary-2026-12-04/README.md); new shopping work did not repeat those paid lookups.

This continuation navigated **Closet → Add item → Paste Product Link → Search** with the requested Puma URL. A fixture Channel3 404 exercised the actual existing retailer fallback. Real Puma HTML/JSON-LD supplied title, brand, price and six images; the editable review showed Essentials Men's Tee, PUMA, Puma White, Tops, regular fit and USD11.99. Two existing OpenAI stages were stubbed. The preview was cancelled to avoid another duplicate item. Fallback preview (local evidence).

The previously saved Puma item reopened with its stored photo. Puma reopened (local evidence). The closet remained at 28 items.

### Image persistence and retention

Permanent live Channel3 image storage remains **disabled and unverified**. Shopping images use memory-only rendering; saved Channel3 recommendations retain IDs/source only. The temporary generic search cache stores IDs and cursors, not a catalog copy. Actual cache loads refresh product facts, and outbound links refresh current offers.

The current [Publisher Terms](https://channel3.ai/terms/publishers), effective November 2, 2026, permit application display subject to their conditions, restrict significant catalog storage, require nearby commission disclosure and restrict public evaluation publication. They do not resolve the requested permanent-photo-retention permission. The [caching guidance](https://channel3.ai/docs/guides/caching) distinguishes stable IDs from changeable prices, availability, images and offers. These findings did not block independent discovery or preview testing.

The separately authorized blue AURA QA fixture reopened successfully. Its stored PNG returned HTTP200, decoded to **480×600**, and contained **14,246 bytes**. This verifies the authorized storage path independently. Fixture screenshot (local evidence) · Storage evidence (local evidence).

Two older local QA closet records already contain Channel3 CDN references. Both record IDs were found in the pre-task emulator export, and both predate this continuation. They were preserved with the existing work. They are **not evidence of a new authorized permanent live save**, nor does this report claim that the old emulator contains no provider references. No new closet item or permanent provider-media object in Firebase Storage was created here.

## 8. Live provider verification — PASS

All live searches ran through AURA's authenticated callable/provider implementation with the actual local credential. The first two were initiated from the real iOS Home screen. The third used three simultaneous authenticated callable requests to verify the shared cache lease, not a direct provider-only shortcut.

The targeted request returned twelve bottoms, all priced in USD at or below 100. Independently refreshed examples included Capella Drawstring Waist Wide Leg Minimalist Pants (USD8.75), Lakai Wide Leg Trousers (USD35), and Glamorous Black Wide Leg Trousers (USD64), with actual provider fit evidence. These values were observed, not hardcoded into application logic. Sanitized verification (local evidence).

The live hoodie was checked against free product details and the actual merchant page. Authentication, product identity, images, metadata, attribution-preserving navigation, current-offer refresh and zero shopping AI were observed. Broader regional coverage, commission payment and checkout were not represented as tested.

## Automated validation and security checks

| Check | Command / method | Result |
|---|---|---|
| Functions regression | `npm --prefix functions test -- --runInBand` | **610 tests, 48 suites PASS** |
| Mobile regression | `npm test -- --runInBand` | **386 tests, 64 suites PASS** |
| TypeScript | `npm run typecheck` | PASS |
| Functions build | `npm --prefix functions run build` | PASS |
| Root lint | `npm run lint` | Zero errors; nine existing warnings |
| Functions lint | `npm --prefix functions run lint` | Zero errors; two existing warnings |
| iOS bundle | `npx expo export --platform ios --output-dir [local path]` | PASS, final Hermes bundle produced |
| Whitespace/diff | `git diff --check` | PASS |
| Credential isolation | Secret ignore/mode checks and exact-value scan of final export | PASS; credential not printed or bundled |
| Real emulator security | Thirteen authenticated/unauthenticated REST/callable probes | PASS; zero provider calls |

Security probes verified ownership isolation, server-only cache access, consent gates, valid decimal budgets, invalid-budget rejection, ID-only saves, and rejection of provider catalog/photo snapshots. Matching local media permits were supplied for write-validator probes, so a blanket missing-permit denial could not mask a broken validator. The temporary probe account was removed. Security results (local evidence).

New regression coverage includes provider normalization, currency/stock/price/image/merchant failures, canonical categories/fit/fabric, signed pagination, quota exhaustion, fallback, affiliate preservation, cache-key isolation, concurrent/cancelled clients, six profiles, weather evidence and refreshed offers. Full validation summaries are under evidence (local evidence).

## Files changed for shopping

Previous product-link work and unrelated dirty files were preserved. The shopping-specific changes are grouped below; paths are relative to the repository root.

| Area | Files |
|---|---|
| Shared product contract | `shared/shoppingProducts.ts` |
| Provider/callables | `functions/src/products/channel3Provider.ts`, `searchLiveProducts.ts`, `types.ts`, `functions/src/index.ts` |
| Cache/ranking/fallback | `functions/src/products/productCache.ts`, `productRanking.ts`, `serpApiProvider.ts` |
| Reused Channel3 infrastructure | `functions/src/shared/channel3Usage.ts`, `channel3PreviewCache.ts`, `channel3Primary.ts` |
| Affiliate handling | `functions/src/affiliate/affiliateLinks.ts` |
| Discovery/scoring/feedback | `src/lib/shoppingDiscovery.ts`, `productRecommendations.ts`, `shoppingRecommendationScoring.ts`, `shoppingRecommendationFeedback.ts`, `suggestionAnalytics.ts` |
| Preferences/types/rules | `src/types/UserProfilePreferences.ts`, `src/types/shoppingRecommendations.ts`, `src/lib/userProfile.ts`, `src/profile/screens.tsx`, `firestore.rules` |
| Existing screens | `app/(tabs)/index.tsx`, `app/insights.tsx`, `src/components/home/HomeShoppingRecommendations.tsx`, `src/components/shop/ShopOptionsSheet.tsx` |
| Tests | `functions/src/channel3Shopping.test.ts`, `channel3Quota.test.ts`, `src/lib/shoppingDiscovery.test.ts`, `shoppingDiscoveryRequest.test.ts` |
| Acceptance | This directory and the continuation link in the previous acceptance report |

## Local QA environment and cleanup

Testing used `demo-aura-local`, Functions15811/Auth19298/Firestore18899/Storage19709, Metro8096, an existing AURA development app on the AURAProductLinksQA iOS27.2 simulator, and authored fixture images on18088. The temporary QA checkout is `[local path]`; harness/scripts are in `[local path]`. Interceptors and fixture files were never added to production code.

The original local profile was restored. Temporary provider cache documents and raw live product snapshots were removed. Emulator state was exported to `[local path]`, and QA emulators, Metro, fixture server and app were stopped to prevent further testing requests. Prior closet items and work were preserved. Final local state (local evidence).

## 9. Production readiness — PARTIAL

The strongest authorized local result is complete. Release work remains separate:

1. Deploy/release validation has not occurred. A production rollout must bind the existing secret, enable the intended flags, deploy rules and the expiry sweeper, and choose appropriate global/per-user limits. None of these production resources was changed here.
2. Permanent provider-photo retention permission remains unresolved. Keep that feature disabled; discovery, temporary display and ID-only bookmarking work independently. Live permanent storage is not accepted by this report.
3. The Channel3 dashboard warns that publisher website/profile completion affects commission eligibility. Complete and verify that setup before claiming monetization readiness. No account settings or billing arrangements were changed.
4. Merchant localization, shipping/size coverage and purchase/commission outcomes require release acceptance. The observed merchant currency localization is documented above. The app preserves attributed URLs and does not guarantee checkout currency or inventory.
5. Fresh detail hydration can be noticeably slower than search. Production latency, cross-instance load and quota settings should be observed in a controlled staging rollout; these local tests do not establish production capacity. Legacy local QA provider references were preserved, not certified as approved permanent retention.

The shopping provider, deterministic personalization, wardrobe compatibility, tested product normalization, AI-cost controls, iOS shopping UI, import regression and bounded live verification **PASS**. Production release remains **PARTIAL** for the explicit reasons above.
