> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Requirement audit — live continuation

The latest user instruction separates temporary previews from permanent provider-image storage. Integration, live retrieval and iOS preview pass. Authorized image persistence passes independently. Permanent Channel3 image retention and full production readiness remain PARTIAL. Historical missing-key blockers are resolved; see README.md for current evidence.

## Phase 1 — Configuration

PASS. Local secret is Git-ignored, loaded by the restarted Functions emulator, and used in authenticated HTTP 200 calls. Channel3 is primary. No key printed, no production Secret Manager requirement or production mutation.

## Phase 2 — Live lookup

PASS. Real REST and UCP results bind product 7UPkUhz, exact v1=548926880, seller listing, SKU 548926880-717-2 and reference 0155/751/717. Independent official Zara page agrees on Chocolate, USD 119 and photo. No expected-value substitution.

## Phase 3 — iOS preview

PASS. Real Closet → Add item → Paste Product Link → Search, correct garment, metadata, category and editable fields. Zero OpenAI requests for Zara. Sanitized screenshots captured.

## Phase 4 — Image retention

Authorized persistence PASS; live provider permanence intentionally NOT VERIFIED. Current terms reviewed; preview is independent of retention. UI and backend reject provider saving while permission is unresolved. Own fixture upload/readback SHA-256 matches, two saves produce one record, cold reopen succeeds. Temporary cache expiry/purge verified; no provider image bytes copied.

## Phase 5 — Negative and regression

PASS. Invalid v1=000000000 rejects even though upstream returns the valid product. Live Puma 404 falls back correctly and saves/reopens. Cache reuse and corrected cross-worker coalescing verified. Existing retailer regressions remain green.

## Phase 6 — Costs

PASS. Dashboard measured 6 of the maximum 10 free credits consumed (3→9 used). Fourteen network operations comprise 6 REST and 8 UCP. No purchase/overage configuration. Zara preview 0 OpenAI, Puma preview 2 stubbed calls, observed fixture/Puma saves 0; scheduled embeddings not run. Server/client timings and cache behavior recorded separately.

## Phase 7 — Autonomous correction

PASS. Fixed retention coupling, secondary-image duplication and cross-worker duplication. Fixed completion-account fence found by regression checks. Final 590 Functions tests / 370 mobile tests, builds/type checks/lints, iOS export and rules checks pass. No deployment/push.

## Requested regression cases

| # | Requirement | Evidence |
| --- | --- | --- |
| 1 | Successful lookup | channel3Primary.test.ts: documented lookup envelope, exact offer, decoded image and price assertions |
| 2 | Catalog miss | Authenticated live Puma HTTP 404 → existing-extractor control, plus fixture |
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
| 17 | Concurrent requests | Live corrected cross-worker coalescing: two callers, one REST lookup; shared-cache tests and UUID review IDs |
| 18 | Existing extractor recovery | productExtractionMigration.test.ts plus fresh real Puma extraction/UI |
| 19 | No unnecessary OpenAI | Actual live Zara transport count zero; throwing OpenAI factory assertions; verified-save fixture |
| 20 | Save/reopen | Live Puma save/cold reopen; authorized fixture upload/byte readback/cold reopen; live provider-image save deliberately disabled |
| 21 | Duplicate-save prevention | Transactional reviewedProductLinkSave.test.ts lost acknowledgement replay preserves one record and edits; each deliberate UI save adds one |
| 22 | Extensionless CDN URLs | Actual WebP decoding fixture, including exact Zara catalog media |
| 23 | Disabled Channel3 | Kill switch, retailer-primary and cached-result override tests; retention gate independently blocks durable writes |

## Remaining release work

Confirm permanent provider-image rights, then perform authorized live provider save/reopen. Production secret/deployment/cleanup scheduling and production embedding-cost validation remain separate release tasks. These do not block the completed local lookup/preview acceptance.
