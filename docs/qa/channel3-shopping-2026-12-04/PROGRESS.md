> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Channel3 personalized shopping progress

Final status: local implementation and all achievable verification complete. See [acceptance report](README.md). Final checks: 610 Functions tests, 386 mobile tests, TypeScript, Functions build, lint and iOS export pass. Three authorized free search credits consumed; zero shopping OpenAI requests. Production readiness remains PARTIAL. Original QA profile restored, temporary snapshots purged, state exported and QA services stopped.

## Scope and baseline

Continue the completed product-link integration; preserve all uncommitted work. No deployment, push, production changes, purchases, paid overages, or permanent Channel3 image storage. Live budget: at most four further free credits, after verifying balance and current pricing.

Previous acceptance: `../channel3-primary-2026-12-04/README.md`; 590 Functions tests, 370 mobile tests, live Zara preview and Puma fallback/save/reopen passed.

## Audit findings

- Home and Insights build deterministic personalized recommendations from a static curated pool. ShopOptionsSheet uses these immediately, otherwise calls searchLiveProducts. AI stylist/outfit suggestions use the same sheet/provider boundary.
- The authenticated, consent-gated callable supports SerpApi Google Shopping only. An initial search can expand up to four immersive merchant lookups. No OpenAI call is needed for discovery or local scoring.
- Existing user-scoped search cache lasts 24 hours and stores already truncated rankings. Its key omits result count and budget preference; no concurrent coalescing exists.
- Local scoring supports budgets, colors, styles, sizes, brands/materials, wardrobe gaps, favorite/worn items, outfit context, and durable user-scoped feedback. Avoided brands/materials are soft penalties; size substring matching can invent matches. No explicit strict amount budget exists.
- Existing backend ranking rewards affiliate eligibility and known merchants. Affiliate wrapping must remain independent of relevance and preserve Channel3 purchase URLs.
- Feedback snapshots currently store product image URLs indefinitely. Channel3 feedback must retain only the user's action and minimal matching traits, with no provider photograph/catalog snapshot.
- Product import already supplies consent/authentication, Channel3 secret binding, global usage reservations, safe network fetching, and a server-only short-lived metadata cache with leases and scheduled physical expiry. Reuse these foundations.

## Implementation plan

1. Extend the existing product contract and provider boundary with documented Channel3 search; preserve SerpApi as conditional fallback. Reuse temporary cache/coalescing and accounting; no paid retries or paid provider fan-out. Bound free detail hydration.
2. Add strict constraints, precise size evidence, wardrobe compatibility, configurable signals, diversity and identity deduplication to existing deterministic scoring. Keep private ranking on device.
3. Wire existing shopping surfaces to minimal preference-derived searches; deduplicate/debounce, preserve links and state, add bounded pagination/retry/refresh without changing unrelated design.
4. Test synthetic profiles, provider faults, cache/affiliate/privacy constraints, and product-import regressions; then local iOS fixture flows and bounded live calls.
5. Update acceptance report with measured costs, screenshots, limitations and nine separate verdicts.

## Implementation checkpoint (before live tests)

Implemented provider search, signed pagination, ID-only cache/free detail refresh, quotas, affiliate preservation, deterministic hard constraints and ranking, existing Home/Insights/Shop sheet integration, strict amount preference, memory-only images and ID-only feedback. No live shopping calls or credits consumed yet.

Automated baseline after implementation: 606 Functions tests / 48 suites and 383 mobile tests / 64 suites pass. Functions lint quotes corrected; final check pending. Typecheck fixture property typo corrected; rerun pending.

Local iOS fixture testing in progress. Existing emulator state exported before restarting. QA-only interception and authored PNG fixtures live under `[local path]`; never copied to production code. Mode defaults to fixtures. Backend ports remain Functions 15811, Auth 19298, Firestore 18899, Storage 19709; Metro 8096; fixture images 18088. Original synthetic profile backed up. Current profile A.

Current official docs require stable ID caching and fresh product details for prices/images/links; implementation uses free GET product detail on cache hits. Four-credit ceiling will be enforced as six previous reserved paid lookups plus four new searches = ten daily reserved credits. Fixture reservations bypass only in the temporary QA preload and are counted separately. No paid live test has run.

## Simulator findings (fixture stage)

- Profile A: wide-leg trousers ranked first, correct authored trousers thumbnail, USD 70, grounded fit/wardrobe reasons; screenshot saved.
- Saved the recommendation and opened its refreshed offer in Safari; returning retained saved state. Firestore feedback contains only ID/provider ID/source, no photos or product snapshot.
- Show more exposes the next four already retrieved results without another search. OpenAI transports remain zero.
- Changed strict price in actual Shopping Preferences to 40.50 and avoided material to wool; save succeeded. New search returns only the USD 25 canvas tote after owned-duplicate suppression (the synthetic closet already contains equivalent white tees). Wool and over-budget trousers disappear.
- Fixed startup profile hydration triggering a search; fixed subscriber cancellation affecting coalesced requests. Regression test for cancelled/interested concurrent callers now passes.

## Final live verification and corrections

- Verified dashboard Free tier, 991 monthly credits remaining and no payment method added before testing. Three paid searches used so far; one authorized credit remains unused. Local reservations rose from 6 to 9 paid credits.
- Actual iOS Home search returned 12 products; a streetwear/oversized profile produced relevant hoodies. Search transport latency was about 1.7 seconds, server normalization about 3 seconds. No OpenAI or SerpApi request occurred.
- Corrected live canonical attribute mapping (`top-fit`, `fabric`, category-specific occasions), canonical category precedence and explicit presentation filtering. Tests pass.
- Live search displayed a hoodie at USD45; free detail refresh and the actual merchant returned USD44. The card now updates price and photo from refreshed details before opening its attributed offer. Safari reached the correct retailer/product. One later retailer landing localized itself to AUD; provider-returned USD facts and URLs are preserved, and retailer confirmation remains visible.
- Saved live feedback contains only product ID/provider ID/source. No Channel3 photograph or catalog record was saved permanently.
- Three concurrent authenticated wide-leg-trouser lookups produced exactly one paid search; all three returned 12 products within USD100. Free detail refreshes add latency (10–20 seconds during concurrent checks); stabilized identical Firestore inputs so rapid tab navigation preserves the existing screen rather than submitting a new load. Every actual cache load refreshes details; explicit refresh and outbound links also refresh current facts. No cross-load product snapshot cache was retained.
- Fixture pagination passed: next page only on explicit Find more options; appends cards without duplicates. Back navigation retained live saved state.
- Real emulator security probes passed: unauthenticated/consent-denied requests caused no provider calls; cross-account/cache reads denied; positive numeric budgets accepted, invalid budgets denied; ID-only saves accepted, catalog/photo snapshots denied. Probe account removed.
