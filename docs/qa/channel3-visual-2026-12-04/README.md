> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Channel3 visual search acceptance — 2026-12-04

**Visual search, closet Find Similar, product alternatives and local regression checks pass within the coverage below. Production readiness remains PARTIAL.** The real iOS flow completed one authenticated, image-only Channel3 search. It used the final remaining authorized free credit. No further paid request is authorized by this QA budget.

This continues the [primary-import acceptance](../channel3-primary-2026-12-04/README.md) and [personalized-shopping acceptance](../channel3-shopping-2026-12-04/README.md). Existing dirty work was preserved on `fix/toast-date-format`. No deployment, push, TestFlight submission, billing change, purchase, optional AI photo polishing or permanent live provider-image save occurred.

Baseline: **610 Functions tests / 386 mobile tests**. Final: **638 Functions tests in 49 suites / 403 mobile tests in 65 suites**. See [progress](PROGRESS.md), validation (local evidence) and the eleven verdicts below. PASS means the stated implementation and tested scope passed; it does not imply every category, physical device or merchant was tested live.

## Architecture and reuse

| Area | Before this goal | Added behavior |
|---|---|---|
| Provider | Channel3 URL imports and text shopping discovery | Same authenticated transport, quota reservation, normalization and errors support visual queries |
| Inputs | Existing closet images and Expo photo/camera selection | Review-only local image preparation, manual garment crop and explicit per-image sharing |
| UI | Closet detail, Home shopping, existing ShopOptionsSheet | Flagged Find Similar/photo entry points and a focused review/results/detail route |
| Personalization | Deterministic wardrobe-aware shopping scoring | Same scoring within adjacent groups of three visual results; explicit constraints remain hard filters |
| Caching | Shared temporary Channel3 metadata/ID cache with leases | Account-scoped image-derived ID cache, five-minute expiry, consent revision in identity, client memory reuse |
| Saving | Existing user-scoped shopping feedback | Stable product IDs/source only; no source photo or provider image copied into the closet |

Flow: intentional source selection → local decode/re-encode/crop → image-sharing review → authenticated and consented callable → account-scoped cache → at most one paid visual POST on a miss → existing product normalization → local ranking/filters → existing saved-product feedback and refreshed merchant navigation.

The audit found local image manipulation and known-box extraction utilities but no reusable interactive manual crop surface. The new crop editor uses the existing Expo image manipulator, React Native gestures and AURA primitives. It does not call outfit extraction, segmentation, background-removal AI or OpenAI.

## 1. Visual search provider integration — PASS

The official [OpenAPI specification](https://api.trychannel3.com/openapi.json), [visual search documentation](https://channel3.ai/visual-search-api), [search guide](https://channel3.ai/docs/guides/make-a-search) and [pricing](https://channel3.ai/docs/pricing) were checked on December 4, 2026 before the live request.

- Image-only requests use `POST /v1/image-search` with bare `base64_image`. Image plus text uses documented `POST /v1/search` in default mode; text is not invented as an image-search field.
- AURA requests at most 12 products, with documented locale, new-condition, in-stock and optional price filters. The schema permits a larger limit, but AURA deliberately bounds processing and cost.
- Human-readable brand/category choices are handled through query text and conservative normalized-result constraints; no provider category/brand IDs are fabricated. Existing closet categories are reused as explicit constraints. Complex fit, style and material instructions go to the documented image-plus-text search.
- The existing secret binding, `safeFetch`, consent-aware transport, global reservations, failure circuit, product/image validation and cache lease are reused. No duplicate provider integration or client credential was introduced.
- `CHANNEL3_VISUAL_SEARCH_ENABLED` and `EXPO_PUBLIC_VISUAL_SEARCH_ENABLED` independently gate the feature and default off. Existing import and shopping flags continue to work.

The local secret is Git-ignored, untracked and mode 0600. The emulator authenticated successfully without production Secret Manager configuration. The final iOS export was scanned for the actual local key and contains none. Configuration evidence (local evidence).

## 2. Closet Find Similar — PASS

Actual iOS flow A passed: Closet → authorized fixture garment → Find Similar → image review → intentional sharing/search → results → product detail → Back. Opening the item or review does not submit a visual search. The existing resolved garment image and canonical category are reused; no private image URI appears in navigation parameters or provider requests.

The result is explicitly a similar alternative, not an exact identity claim. Users can revise the instruction, change color/style/fit/material, select another image, crop, or search from another closet garment. Cheaper alternatives use a known same-currency reference price where available; an unknown closet purchase price is not invented.

Closet image review (local evidence) · Fixture product details (local evidence). The early review screenshot documents navigation; the final disclosure text is described in section 7.

## 3. Photograph search — PARTIAL: library/crop PASS; physical camera pending

Actual iOS flow B passed: Home shopping → Search by photo → native photo library → authored outfit fixture → crop → explicit search → results. Photo search does not require adding the source to the closet. Replace, My closet, cancel, optional instructions and the native camera entry are implemented.

The manual crop selects one garment without claiming automatic segmentation. Simulator testing exposed and corrected an incorrect touch area and parent scrolling that interrupted drags. The final manual drag selected the complete shirt while leaving the trousers outside the box. Preset upper/lower regions also work. No paid extraction is used.

The iOS Simulator cannot supply a real camera image. Its unavailable-camera path was exercised and presents recovery text. Permission grants and real camera capture still need a physical-device check; they are not claimed as verified.

Manual garment selection in the actual simulator (local evidence)

## 4. Product alternatives — PASS

Actual iOS flow C passed: product details → Find cheaper alternatives → reviewed source image and price instruction → explicit search → cheaper results. A USD55 fixture produced an under-54.99 request and two eligible alternatives at USD39 and USD19. Similar products also returns to review with a fresh sharing choice.

The existing shopping sheet's Similar products action was independently exercised with its Brown cotton overshirt result. It dismissed the sheet, opened the correct source review and made zero automatic visual requests. Save product used the existing feedback collection and displayed Saved. Inspecting the stored Channel3 snapshots found only `id`, `providerProductId` and `source`.

The final fixture navigation check encountered the existing local account's 20/day shopping limit after extensive QA. Only that demo user's local rate window was temporarily backed up/reset; afterward its original count plus the additional fixture usage was restored. Production limits and Channel3 credit counters were never relaxed. Local audit (local evidence).

Cheaper alternatives (local evidence). Product photos remain temporary display data; this save operation is not a closet-image persistence test.

## 5. Search refinement — PASS within fixture coverage

Ordinary refinement uses zero OpenAI calls. Deterministic handling covers numeric price ceilings, common colors, simple brand phrases/exclusions, known source category, locale/currency and plain “cheaper” when a compatible reference price is known. Provider results must satisfy those hard constraints. Brand, size and maximum-price controls filter existing results locally without another provider request.

“Wider fit”, “more formal”, “without logos” and material requests use documented image-plus-text query semantics. They do not invent verified attributes or an exact-match label. Complex language is not guaranteed to behave like a full natural-language parser; it receives provider interpretation. Unknown sizes stay unknown, and the UI asks users to check the retailer.

Typing does not search. Search with changes requires another deliberate submit. Image-plus-text behavior was verified through request construction, fixtures and the actual emulator/UI; the one-credit live allowance was used for image-only search, so no live semantic-refinement claim is made.

## 6. Personalization — PASS

Existing provider-neutral shopping scoring uses available wardrobe/profile/fit/color/material/brand/budget/size/quality evidence locally. Raw wardrobe, profile, signed image URLs and account identifiers are not added to the provider body. Explicit intent remains a hard constraint, and existing profile exclusions still apply.

The provider's result order supplies the visual-relevance signal. Personalization can reorder adjacent groups of three, but a generic preferred brand cannot promote a tail result over the first visual group. Find Similar deliberately permits owned-category equivalents, which ordinary wardrobe-gap shopping can suppress. No similarity percentages or verified-exact claims are generated. This is a deterministic ranking heuristic, not a benchmark of provider visual accuracy.

## 7. Privacy and consent — PASS for implemented controls; external-policy limits remain

The app requires existing Privacy & AI approval, a separate choice for the selected image, and an intentional Search action. New sources/crops reset the per-image choice. The final disclosure names Channel3 and explains external processing, possible query-image retention/training and merchant sharing, advises cropping out faces/personal details, and states that sent images cannot be recalled.

Channel3's [Privacy Policy](https://channel3.ai/privacy), effective October 14, 2026 as reviewed, allows Query Data uses including retention, model improvement and disclosure to merchants. No zero-retention guarantee is claimed. The [Publisher Terms](https://channel3.ai/terms/publishers), effective November 2, 2026 as reviewed, do not resolve this project's permission to make permanent closet copies of provider photographs. The rights gate remains disabled.

- Images are re-encoded locally, limited to 1024 px, sent as bytes, and re-encoded again server-side to strip metadata. The server accepts bounded JPEG/PNG/WebP input, rejects invalid/animated input, enforces 2 MiB decoded input, 16 MP decode and minimum-dimension limits, and writes no source image to disk/Firestore/Storage.
- Private closet images are fetched only into the app's local cache for preparation. No Firebase download token or persistent signed source URL is sent to Channel3. URL/email-like text is stripped from instructions; users are also told to omit personal information.
- Requests/cache keys include account and consent boundaries. Client results are in short-lived memory; server records contain IDs only under `users/{uid}/visualSearchCache`. Direct client reads/writes are denied, including the owner. The existing account-deletion subtree includes this cache.
- Auth changes/consent withdrawal clear the visible/session state and block cached responses. Existing server consent transport handles revocation while a provider request is active. An already accepted external request cannot be recalled; its late result is discarded locally when cancelled.
- App-created picker/download/review files are deleted on replacement/cancel/unmount. Normal select → crop → close left zero new files and sent zero requests. OS termination cleanup is not guaranteed; these are cache files, not permanent library/closet assets.
- The actual purge helper removed eight expired account-scoped cache records; none remained. Raw temporary provider responses were removed after extracting minimal evidence.

Actual emulator consent/isolation probes (local evidence) · Temporary-file check (local evidence) · Purge and saved-data audit (local evidence).

### Image persistence boundary

Permanent Channel3 image retention remains disabled. The previously authorized image fixture independently returned HTTP200 from local Storage: PNG, 480×600, 14,246 bytes. The closet stayed at 28 records throughout this goal. Two pre-existing QA records already referenced provider images; they were identified in the pre-task export and preserved, not introduced or legitimized by this task. No live permanent provider-image storage was attempted or claimed. Storage evidence (local evidence).

Screenshots retained here are the requested internal acceptance evidence. They do not enable product-image storage in the app or establish a broader image license.

## 8. Cost optimization — PASS

Both documented search modes cost one credit; product-detail GETs are currently free. Fresh explicit searches reserve usage before transmitting image bytes. There is no automatic paid retry, per-keystroke request, mount/render request or AI extraction fan-out. The QA visual limit was one and the combined reservation ceiling was ten, including earlier tasks. The final counters reached those limits; fixture mode was restored after live testing.

| Measurement | Observed result |
|---|---|
| Paid live visual requests | **1** image-only POST, HTTP200 |
| Additional live credits consumed | **1 free credit**; dashboard 12→13 used, 988→987 remaining |
| Other live Channel3 calls | 14 free detail GETs: two merchant-opening attempts plus 12 cache hydration calls |
| OpenAI requests during visual preview/refinement/save | **0 observed** across the instrumented fixture/live run |
| Source bytes delivered to Channel3 | 8,094-byte metadata-stripped JPEG |
| Live provider search response | 1,515 ms |
| Backend search, including normalization/image validation | 3,492 ms; 12 usable results |
| Server cache reuse | 10,593 ms; 12 free GETs, 11 currently usable results, **zero paid POSTs** |
| Concurrent identical emulator requests | One fixture POST; one owner and one shared-cache result |
| Select/crop/cancel; shopping-sheet entry | Zero visual provider requests |

These are individual observations, not percentile performance benchmarks. End-to-end tap-to-paint timing was not separately instrumented. Free cache hydration was slower than the initial POST in this sample, and one product no longer passed conservative normalization. A cache hit saves credits, not necessarily latency.

Client requests debounce/coalesce for 300 ms; memory results expire after 60 seconds with a five-entry bound. The shared server ID cache lasts five minutes and includes image content, sanitized intent, account and consent revision. Cache reuse hydrates current details with bounded concurrency; failure/negative caching avoids immediate duplicate paid attempts. Cancellation before dispatch avoids the request, while cancellation after dispatch discards the result without promising a refund.

Before usage (local evidence) · After usage (local evidence) · Provider dashboard observation (local evidence) · Sanitized live event ledger (local evidence) · Backend timing metrics (local evidence). The dashboard request total was observed while reporting still lagged; the credit delta is confirmed and the local transport ledger independently counts all 15 live API calls. Credit reservations are estimates; the dashboard delta confirms this run's actual charge. No dollar charge or overage was incurred.

## 9. Existing feature regression — PASS

| Command / check | Result |
|---|---|
| `npm test -- --runInBand` | 403 tests, 65 suites PASS |
| `npm --prefix functions test -- --runInBand` | 638 tests, 49 suites PASS |
| `npx tsc --noEmit` | PASS |
| `npm --prefix functions run build` | PASS |
| `npm run lint` | 0 errors; 9 existing warnings |
| `npm --prefix functions run lint` | 0 errors; 2 existing warnings |
| `npx expo export --platform ios --output-dir [local path]` | PASS; actual credential absent |
| `git diff --check` | PASS |

The full runs include the existing Channel3 imports, invalid Zara variant, retailer/Puma fallback, structured save, preview-cache, quota, product-link and shopping recommendation tests. Prior live Zara/Puma acceptance remains in the linked reports; it was not re-run or charged again during this visual goal.

### Requested fixture coverage

| Requested cases | Evidence |
|---|---|
| Black leather jacket, brown overshirt, white sneakers, wide trousers, patterned shirt, blazer, handbag, sunglasses | Eight structured provider-response normalization/category cases |
| Multi-garment outfit | Authored two-garment image; actual preset/manual crop, metadata stripping and image bounds |
| Invalid image; no recognizable clothing; empty response | Four invalid encodings/size cases; non-fashion response rejection; empty results |
| Timeout; quota; missing credentials; independent feature flag | Failure paths, pre-dispatch reservation and no paid retry assertions |
| Consent denied/withdrawn; cancellation | Client/server tests and actual authenticated emulator probes |
| Duplicate submission; cross-user isolation | Client coalescing, transactional private cache tests and two-account emulator verification |
| Price/color/brand refinements; product similarity | Strict constraints, actual cheaper UI, product source reuse and same-currency reference tests |
| Unknown size availability | Missing size remains unknown; actual live UI message verified |

There are 27 dedicated backend visual cases, 17 client cases and an additional shared-cache case, alongside the existing suites. These fixtures test contracts and filtering; they are not evidence that Channel3 recognized eight different real photographs.

### Actual simulator flows

Local AURA development build on iOS Simulator 27.2 used Auth, Firestore, Functions and Storage emulators. Flows A–E were exercised: closet Find Similar; native photo selection/crop/search; product alternatives; cancel before submission; detail/merchant navigation and return without a duplicate paid search. Cached results and client deduplication were checked independently. Fixture transport was used for broad exploration; the live call traversed the real AURA screen, callable, secret binding and provider implementation.

## 10. Live provider verification — PASS for one authorized image-only search

At **12:46:30 p.m. CST on December 4, 2026**, the actual simulator submitted the upper-garment crop of an authored outfit illustration. It contained a black T-shirt and no private person/image. Channel3 returned HTTP200 and 12 products. The real response was independently inspected before saving the following minimal facts; none were hardcoded into implementation:

| Provider ID | Product | Brand | Observed USD price |
|---|---|---|---:|
| `5xlaSU5` | Stretch Jersey Knit Crew Neck Tee | Eileen Fisher | 95.20 |
| `gwpHlLD` | Midweight T-Shirt | CDLP | 235.00 |
| `JcouyZQ` | Drop-Cut V-Neck | BYLT | 24.50 |
| `Rzpdx6M` | Midweight Jersey 97 Relaxed T-shirt | Reigning Champ | 58.00 |

The actual product photos, titles and prices displayed in AURA matched the response. These are visually similar alternatives, not a verified match to the illustration. Independent identity facts (local evidence) · Live product details (local evidence).

Live Channel3 results in AURA (local evidence)

**Merchant discrepancy:** View at retailer refreshed the same Eileen Fisher product through the free detail endpoint, which still returned USD95.20. The actual retailer landing showed the matching title at **USD89.25 and SOLD OUT**. AURA accurately represented Channel3's response, but the provider did not establish current merchant price/availability. The interface warns users to confirm with the retailer. No realtime paid lookup, scrape or purchase was added to hide this limitation.

The one live search does not verify photographic relevance across all garment types, complex text refinements, all regions or physical-camera inputs. Later client cleanup/gesture/category-alias corrections were verified with fixtures and regressions, without spending another credit.

## 11. Production readiness — PARTIAL

The implementation is locally reviewable and regressions pass. Production resources were not modified. Remaining release requirements are:

1. Review and explicitly configure the separate app/backend visual flags, production secret binding and bounded usage ceilings during an authorized release. Local testing did not require production Secret Manager access.
2. Release the callable, server-only Firestore rules and new visual-cache expiry collection-group index together; verify the existing scheduled purge runs in the target environment. Emulator cleanup was invoked directly because scheduled triggers do not run automatically there.
3. Approve the user-facing image-sharing policy in light of Channel3's Query Data uses. Confirm any desired private-photo retention restrictions with the provider before making stronger privacy promises. Leave permanent provider-image storage disabled until appropriate rights are established.
4. Verify real camera/permission behavior on a physical iPhone and broaden photographic/image-plus-text relevance testing under a separately authorized budget. The remaining authorized live-credit budget is **zero**.
5. Treat merchant price/stock and regional checkout availability as unverified until confirmed by the retailer. The observed Eileen Fisher discrepancy remains a provider data-quality limitation.

No destructive cleanup of pre-existing QA data or unrelated code was performed. Source photographs were not added to the closet. The observed slow free-detail cache refresh is a performance follow-up, not evidence of a credit regression.

## Files changed for this visual goal

New files: `app/visual-search.tsx`, `shared/visualSearch.ts`, `src/lib/visualSearch.ts`, `src/components/shop/VisualCropEditor.tsx`, `src/lib/visualSearch.test.ts`, `functions/src/products/visualSearch.ts`, `functions/src/visualSearch.test.ts`, and this QA directory.

Extended existing local implementation:

- `app/(tabs)/item/[id].tsx`, `src/components/home/HomeShoppingRecommendations.tsx`, `src/components/shop/ShopOptionsSheet.tsx`: entry points, using existing navigation and controls.
- `src/lib/shoppingRecommendationScoring.ts`: export the existing canonical item-category helper for reuse.
- `functions/src/products/channel3Provider.ts`: shared request operation and accessory normalization; no separate API client.
- `functions/src/shared/channel3Usage.ts`: visual operation counter and bounded credit ceiling.
- `functions/src/shared/channel3PreviewCache.ts`, `functions/src/channel3PreviewCache.test.ts`: private cache scope and expired-record sweeping.
- `functions/src/shared/aiConsent.ts`, `functions/src/shared/safeFetch.ts`: existing consent-aware transport applied to Channel3.
- `functions/src/index.ts`, `firestore.rules`, `firestore.indexes.json`: callable export, private collection protections and expiry index.
- `shared/privacyPolicy.ts`, `functions/src/shared/channel3Configuration.md`: image-sharing disclosure and release configuration.
- Prior shopping report: link to this continuation while preserving its historical measurements.

No dependencies were added. Other dirty files belong to earlier work and were preserved. Full raw catalog responses, credentials, account tokens and private image URLs are excluded from the evidence.

Final local handoff: AURA, Metro, the fixture image server and Firebase emulators were stopped. Firebase exported the completed demo state to `[local path]`; the export completed successfully. All six QA ports are closed, the QA transport remains in fixture mode, and the temporary full provider response was deleted. Shutdown evidence (local evidence).
