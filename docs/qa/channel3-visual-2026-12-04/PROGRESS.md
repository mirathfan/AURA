> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Visual product search — 2026-12-04

- Continued from the completed primary-import and personalized-shopping reports; preserved dirty work.
- Audited provider, quota/cache, consent, picker, image manipulation, closet detail and shopping UI. Existing crop utilities support known bounding boxes, but no reusable interactive manual crop surface exists.
- Current OpenAPI: image-only `/v1/image-search` accepts bare `base64_image`; image+text goes through `/v1/search`. Both cost one credit. No documented byte/dimension limit in schema; AURA imposes 2 MB decoded input, 16 MP decode ceiling, JPEG/PNG/WebP, 1024 px output. No experimental segmentation/sticker/agent calls.
- Implemented: account-scoped short-lived ID cache, explicit per-image sharing choice, deterministic refinements and relevance-preserving local personalization, review/crop/results/detail flows, fixtures and actual simulator verification.
- Live allowance: at most ONE additional free credit. **That credit has now been used. No further paid Channel3 request is authorized.** Dashboard verified 12→13 used and 988→987 remaining on the Free tier; no billing changes.

- Backend implemented and 27 dedicated visual tests pass; 14 client tests pass. Existing 386 mobile tests also pass. Functions cache cleanup mock updated to exercise account-scoped expiry; focused cache/quota/visual checks pass (36 tests).
- QA emulators restarted from the final shopping export. Local quota remains 9 credits reserved; visual limit is 1 and combined limit is 10. Fixture mode bypasses real provider traffic. Secrets remain ignored and mode 0600.
- Simulator closet → Find Similar → review → explicit sharing → results → detail → back succeeds. One fixture visual request, zero OpenAI calls. Fixed detail scroll position so opening a product starts at its photograph and Back restores results.

## Completed verification

- Native photo library → authored outfit image → preset crop → explicit live image-only search succeeded. One HTTP200 POST returned 12 visually similar products. Source was an authorized illustration, not a personal photograph. The request sent only 8,094 bytes of prepared JPEG, no private URL/account/profile fields.
- Live provider latency 1,515 ms; backend including normalization 3,492 ms. One later server cache reuse used 12 free detail GETs and zero paid searches, returned 11 currently usable products in 10,593 ms. Two merchant-opening attempts used two other free detail GETs. Total 15 live API calls / one free credit / zero OpenAI calls.
- Independently compared response identities/photos/prices with actual iOS results. Eileen Fisher product `5xlaSU5` matched the title/photo, but retailer landing showed USD89.25 and SOLD OUT while free provider refresh still said USD95.20. Recorded as an unresolved provider data-quality limitation.
- Product details → cheaper alternatives → fresh review → fixture search produced only USD39 and USD19 options below the USD55 source. Save retained only product IDs/source. Existing ShopOptionsSheet Similar products action opened the correct review without an automatic request.
- Manual drag crop initially exposed touch-area/parent-scroll defects. Fixed both and visually verified the complete shirt inside the selected box with trousers outside. Select/crop/cancel sent zero requests and left zero new temporary image files.
- Camera-unavailable recovery verified on Simulator. Physical iPhone camera capture/permissions remain a release check.
- Actual emulator probes verified unauthenticated/per-image-denied/invalid inputs, coalesced concurrent calls, two-account cache isolation, owner/cross-user Firestore denial, revoked-consent cache blocking, empty responses and no automatic retry after provider failure.
- Eight expired private cache records were physically purged; zero remained. The existing user-owned image fixture still loads from local Storage (480×600 PNG, 14,246 bytes). Closet record count stayed 28; two pre-existing provider-reference QA records were preserved. Permanent live provider-image storage was not enabled or verified.
- Final full runs: **638 Functions tests / 49 suites; 403 mobile tests / 65 suites**. TypeScript, Functions build and iOS export passed. Root lint has nine existing warnings; Functions lint has two; neither has errors. `git diff --check` passed. Actual local credential absent from export/evidence.
- Final flags stayed fixture-only after the live request. Visual credit counter is one and combined reservation counter ten. A local per-user productSearch rate window was temporarily reset only to complete fixture navigation, then restored with the additional fixture usage counted. Provider credit limits/counters were not relaxed.

## Acceptance and remaining release work

See [the acceptance report](README.md) for eleven verdicts, files, commands, source references and sanitized screenshots/measurements. Library/crop/search works; physical camera verification and production readiness remain PARTIAL. External requirements: authorized release/configuration/index/rules/scheduler checks, review of provider query-data use, unresolved permanent image rights, broader live relevance coverage under a new budget, and merchant price/stock freshness. No deploy, push, TestFlight, purchase or billing change occurred.

## Final local handoff

- AURA was stopped. Firebase exported the completed demo state to `[local path]` and shut down cleanly. Metro and the authored-fixture image server were stopped; all six QA ports are closed.
- The local QA backend build was synchronized from the final compiled repository code. Fixture mode remains selected. The key and QA account file remain outside tracked source. No new live-credit allowance remains.
- Sanitized evidence and screenshots are in this directory. The temporary full live provider response was deleted. Shutdown verification (local evidence).
