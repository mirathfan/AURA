> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Requirement audit

This audit distinguishes local verification from authenticated provider acceptance. Final verdict remains **PARTIAL**. Tests and historical catalog evidence are not substitutes for a fresh authenticated Zara preview/save/reopen.

## Phase completion

| Phase | Evidence and result |
| --- | --- |
| 1. Existing architecture | Baseline in progress.md and report §2; followed preview, direct extraction, client fallback, ranking, review, media save, ingestion and separate wardrobe embedding jobs. Historical Zara source audit preserved. |
| 2. Primary provider | channel3Primary.ts uses the current REST envelope and realtime_fetch=false. Existing preview cache precedes it; existing extractors follow it. UCP identity verification remains separate. Local contract tests pass. Live credential missing. |
| 3. Secure configuration | Backend-only Firebase secret binding and local override instructions; kill switch, primary provider, enrichment and total request limits. No key in process/relevant local files. No credential was invented or provisioned. |
| 4. Normalization | ProductUrlMetadata and candidate projection retain available metadata, selected size/options, stock, merchant/provider IDs and field confidence. Shared palette mapping retains precise merchant color plus canonical closet tags. Retail price never becomes purchase price. Compare-at/current prices encode a discount only when evidenced; missing SKU/reference/variant fields remain unknown. |
| 5. Exact Zara variant | Synthetic REST-null-variants/UCP crosswalk tests bind product, exact listing, seller, SKU, style/reference and media. Wrong IDs/colors/storefronts/aliases reject. Real target and invalid URL previously reached safe recovery with missing provider configuration. Fresh authenticated success remains blocked. |
| 6. OpenAI | Complete verified preview never constructs the OpenAI client. Legacy complete verified imports and reviewed saves avoid garment reclassification. Actual serial Puma fallback transport calls measured through the local OpenAI stub. Required hash-deduplicated wardrobe embeddings remain. |
| 7. Images | Real MIME/bytes/dimensions/decode checks; exact listing image association; original/cleaned/model/flat-lay/transparent evidence retained. Cleaned Zara alternatives require an exact verified original-image URL match. No sticker generation or new polishing path. Provider image retention gate remains closed. |
| 8. Cost/cache | Normalized keys, five-minute bounded cache, 30-second negative cache, in-flight coalescing, no paid POST retries, timeouts and circuit breaking. REST and UCP share global transactional daily/minute reservations. Lookup credit estimates and catalog counts are separate. |
| 9. Regression checks | Full Functions/mobile suites, builds, typecheck, lint and iOS Hermes export pass. Existing Zara and other retailer fixtures retained. See report §9 and test logs. |
| 10. Simulator | Size-edited Puma run: 24→25 records; final UUID run: 25→26 records, correct white tee/brand/category, size M edited, image and URL retained after process termination/relaunch, normal editor shows White and Details ready. Exact authenticated Zara acceptance remains blocked. |
| 11. Engineering review | Fixed legacy reclassification, invented selected size/stock, lost palette tags, stale edited display colors, unbounded catalog reservations and same-millisecond review-ID collisions. Rules probe verifies ownership/media gates. No deploy, push, purchase or TestFlight submission. |

## Requested regression cases

| # | Requirement | Evidence |
| --- | --- | --- |
| 1 | Successful lookup | channel3Primary.test.ts: documented lookup envelope, exact offer, decoded image and price assertions |
| 2 | Catalog miss | HTTP 404 fixture; Puma existing-extractor control |
| 3 | Invalid credentials | HTTP 401/403 cases; no automatic paid retry |
| 4 | Missing credentials | missing-key case performs no external request |
| 5 | Rate/credit limit | HTTP 402/429 cases; channel3Quota.test.ts global minute/day budget and mixed REST/catalog reservations |
| 6 | Timeout | Timeout/negative-cache test and HTTP 504 case |
| 7 | Malformed provider response | Invalid JSON, absent envelope, missing ID and invalid images cases |
| 8 | Missing images | Empty image list rejection; corrupt image bytes rejection in channel3.test.ts |
| 9 | Missing structured variants | Generic explicit selection rejects; REST null variants can resolve through exact Zara catalog evidence |
| 10 | Multiple colors | Variant cache isolation, selected color agreement and existing Zara color regression fixtures |
| 11 | Invalid selected variant | v1=000000000 rejects in unit and actual simulator recovery |
| 12 | Conflicting variants | Selected label/color disagreement, duplicate selected colors, SKU/MPN and alias mismatch cases |
| 13 | Incorrect merchant listing | Wrong offer URL/domain and wrong UCP seller/product cases |
| 14 | Regional storefronts | US/GB separation and unsupported Zara storefront rejection |
| 15 | Cache reuse | Tracking-equivalent/in-flight requests reserve once; positive/negative cache and expiration cases |
| 16 | Variant cache isolation | channel3Primary.test.ts and previewProductLink.zaraCache.test.ts |
| 17 | Concurrent requests | Coalesced request with independent returned values; unique review IDs even at an identical timestamp |
| 18 | Existing extractor recovery | productExtractionMigration.test.ts plus fresh real Puma extraction/UI |
| 19 | No unnecessary OpenAI | Throwing OpenAI factory and zero ranking/extraction assertions; channel3Save.test.ts finalized verified import |
| 20 | Save/reopen | Actual simulator final Puma photo, normal editor, size/source URL; persisted fields in puma-color-persistence.json and puma-uuid-persistence.json |
| 21 | Duplicate-save prevention | Transactional reviewedProductLinkSave.test.ts lost acknowledgement replay preserves one record and edits; each deliberate UI save adds one |
| 22 | Extensionless CDN URLs | Actual WebP decoding fixture, including exact Zara catalog media |
| 23 | Disabled Channel3 | Kill switch, retailer-primary selection, rights gate and cached-result override tests |

## External prerequisites

Provision CHANNEL3_API_KEY through the documented backend secret/local override and confirm the intended long-lived provider-image use before opening its gate. Then execute the real target, invalid selection and Puma miss through authenticated REST, inspect actual billing/latency, and repeat provider-image save/reopen. Until then, the implementation and control regression are locally verified; Channel3 live acceptance and production enablement are not.
