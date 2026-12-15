> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Channel3 primary product imports — December 4, 2026

**Live lookup and iOS preview now pass. Overall release verdict: PARTIAL.** The local credential blocker is resolved. AURA retrieved and independently verified the exact Chocolate Zara product through authenticated Channel3, displayed its photo and editable metadata in the real simulator, and made zero OpenAI preview requests. Permanent Channel3 image retention remains disabled. Authorized fixture persistence passes. No production resource, deployment, push, TestFlight submission, payment method or paid-overage setting was changed.

| Requested verdict | Result | Evidence / limit |
| --- | --- | --- |
| 1. Channel3 integration | **PASS** | Authenticated primary provider; fallback, quota, cache and cross-worker deduplication verified |
| 2. Live product retrieval | **PASS** | Exact Zara variant, SKU/reference and photograph agree with independent catalog and merchant evidence |
| 3. iOS product preview | **PASS** | Correct photo, Zara, Chocolate, Outerwear, USD 119; editable preview; zero OpenAI requests |
| 4. Image persistence | **PARTIAL** | **PASS for authorized fixture** upload, duplicate-save prevention, byte readback, cold reopen and closet thumbnail. Live Channel3 permanent save intentionally disabled and unverified |
| 5. Production readiness | **PARTIAL — not ready for full provider-save enablement** | Retention permission and production configuration/deployment verification remain outstanding |

Zara preview (local evidence) · Editable fields (local evidence) · Live evidence (local evidence) · Measured usage (local evidence). The [previous report](README-before-live.md) and older evidence are historical; their missing-local-key verdict is superseded here.

## 1. Implementation summary

Continued the existing implementation without replacing retailer extractors or unrelated work. Added three corrections during this continuation: separated temporary preview from durable image retention; removed a duplicated primary image from the secondary-photo list; and added a transactional shared preview cache after a real cold-concurrency test exposed duplicate requests from separate workers.

The server validates provider envelopes, exact merchant identity, selected variants, actual image decoding, currencies and price units. Verified metadata skips redundant OpenAI ranking/extraction. Current retail price remains distinct from purchase price. Reviewed saves retain stable review IDs and skip redundant classification. Existing wardrobe intelligence, native cutout behavior, outfit cards and closet layout remain intact.

## 2. Architecture before and after

Before: URL normalization → process-local metadata cache → retailer/generic extraction → permitted client metadata → OpenAI ranking/extraction → review/save.

Now: valid preview/provider cache → shared temporary cache and lease → authenticated Channel3 `POST /v1/lookup` with `realtime_fetch=false` → existing retailer/generic extraction on miss/unverified result → permitted client evidence → selective AI/manual recovery. Verified provider metadata builds the editable candidate directly. Durable saving independently checks media retention permission. Save/reopen does not repeat the lookup.

The [official OpenAPI](https://api.trychannel3.com/openapi.json) and [lookup documentation](https://channel3.ai/docs/guides/url-lookup) informed the implementation. REST prices are major currency units; UCP prices are minor units. Contract digest (local evidence).

## 3. Files changed

The existing integration includes `channel3Primary.ts`, `channel3Usage.ts`, `channel3.ts`, product extraction/preview normalization, `productImportIdentity.ts`, `wardrobeColors.ts`, `reviewedProductLinkSave.ts`, consented OpenAI counters and their tests.

This continuation additionally changed `functions/src/shared/channel3PreviewCache.ts`, `functions/src/purgeChannel3Previews.ts`, `functions/src/index.ts`, `functions/src/shared/mediaSafety.ts`, `functions/src/shared/auraUrlCandidatePreview.ts`, `functions/src/previewProductLink.ts`, `functions/src/shared/productLinkExtractor.ts`, `shared/productImportIdentity.ts`, `src/lib/auraAttachments.ts`, `app/(tabs)/closet.tsx`, `firestore.rules`, configuration guidance and regression tests. See build hashes (local evidence) and [progress](progress.md). Work remains local and uncommitted on `fix/toast-date-format`; pre-existing changes were preserved.

## 4. Phase 1 — Configuration verification

`functions/.secret.local` is excluded by `functions/.gitignore: *.local`. The credential was confirmed present without printing it. Non-secret local flags enable Channel3 as primary, disable permanent provider-image retention and optional enrichment, and bound requests. Production Secret Manager was not accessed or required.

Exported and restored the existing synthetic emulator data, then restarted Auth, Firestore, Storage and Functions. The actual Functions-worker request recorded only `keyPresent=true`, and Channel3 returned HTTP 200. This establishes that the emulator loaded and used the local key. The mobile app points exclusively at `demo-aura-local`: Functions 15811, Auth 19298, Firestore 18899, Storage 19709; Metro 8096. Configuration evidence (local evidence).

The isolated QA checkout is `[local path]`. Its Firebase port override is local to that checkout. The test account's accumulated local daily product-link counter was reset once after it reached 30; production limits and the separate Channel3 budget were preserved.

## 5. Phase 2 — Live Zara retrieval and independent verification

Tested the exact user-supplied US URL, preserving `v1=548926880` and removing only tracking parameters for lookup/cache identity. The live REST response contained `7UPkUhz`, Zara, `REGULAR FIT LEATHER EFFECT JACKET`, USD 119 and `variants=null`. Current REST media contained **one original model photo**, rather than the historical seven-images/four-cleaned response; historical values were not substituted.

An independent exact UCP URL lookup returned the same product and seller listing. A separate catalog search, derived from returned color/title, resolved that same listing to SKU `548926880-717-2` and reference `0155/751/717`. Seller `zara.com`, USD price, requested variant, SKU color code and reference agreed. AURA selected verified catalog photographs and exposed six gallery images. No transparent sticker or cleaned image was fabricated.

The official [Zara product page](https://www.zara.com/us/en/faux-leather-regular-fit-overshirt-p00155751.html?v1=548926880) was independently opened in the browser. Its rendered title, Chocolate selection, reference, $119 price and model photograph agreed with the app. The production implementation contains no hardcoded target identity or search query. Sanitized chain of evidence (local evidence).

## 6. Phase 3 — Real iOS preview

Used the installed AURA development build on iOS 27.2, AURA Product Links QA simulator. Navigated **Closet → Add item → Paste Product Link → Search** against the local backend. Observed the correct dark Chocolate overshirt photo, Zara, Outerwear/jacket mapping, Chocolate, faux leather/polyester, and $119.00 backed by currency USD.

Opened Edit details and changed the name, demonstrating editable review fields. Saving correctly remained disabled with “This product photo is available for preview only.” No Zara wardrobe record or permanent image copy was created. Preview screenshot (local evidence) · Edit screenshot (local evidence). The initial successful preview took **2697 ms on the server** and made **zero OpenAI requests**. Trace order shows Channel3 before any retailer fallback; the successful Zara path did not invoke the old extractor.

## 7. Phase 4 — Retention terms and authorized persistence

Reviewed the current [Publisher Terms](https://channel3.ai/terms/publishers), effective November 2, 2026. Sections 4–5 and 8 permit application display subject to restrictions; Section 7 restricts substantial catalog/output storage and public evaluations; Sections 8 and 12 retain provider/merchant ownership and limit rights after termination. This does not establish AURA's intended indefinite saved-image rights. These QA findings remain local. No provider/support message was sent.

`CHANNEL3_IMAGE_RIGHTS_CONFIRMED=false` now permits temporary lookup/preview while disabling durable Channel3 media writes. Client UX disables save; the backend rejects nested CDN references and provider provenance, including a forged client permission flag. The shared cache stores metadata/URLs for at most five minutes of use, never image bytes. A minute-based sweeper physically removes expired records; the local sweep removed both expired entries and left zero. Purge evidence (local evidence).

Created an original geometric shirt fixture for this QA. Uploaded 14,246 PNG bytes into local Firebase Storage, saved through AURA's actual reviewed-save/media-write adapters, and verified identical SHA-256 after readback. Two concurrent saves produced exactly one record (26→27). After fully terminating/relaunching AURA, the photo reopened correctly; its thumbnail also rendered in the closet. Persistence evidence (local evidence) · Cold reopen (local evidence) · Closet (local evidence).

**Live permanent Channel3 image storage has not been verified and remains disabled.** The fixture result does not imply provider-image permission or permanent provider-URL availability.

## 8. Phase 5 — Negative and retailer regressions

The exact invalid Zara `v1=000000000` was tested in the simulator. Channel3 itself returned the valid product ID for the invalid URL; AURA rejected that unverified selection, made no catalog-validation calls for it, and showed manual recovery. It never displayed or saved the valid Chocolate product. Invalid-variant screenshot (local evidence) · Network evidence (local evidence).

Puma `689340?swatch=02` produced an authenticated **Channel3 404**, then the existing extractor returned Essentials Men's Tee, PUMA, Puma White, Tops, regular fit, USD 11.99 and the white product photo. The actual UI saved exactly one item (27→28), with its source selection intact, and reopened the photo after full app relaunch. Miss/fallback preview (local evidence) · Cold reopen (local evidence) · Record counts (local evidence). A separate quota-exhaustion fallback also succeeded.

| Compatibility | Verification |
| --- | --- |
| Zara exact/invalid US variant | Live primary success and invalid-selection rejection; automated storefront/alias/conflict coverage |
| Puma swatch 02 | Live authenticated miss → direct extraction → save → cold reopen |
| H&M, Nike | Existing fixture suites pass; prior live evidence retained, no new live claim |
| Adidas, Macy's, AllSaints, Fear of God, JD Sports, Foot Locker, StockX, Amazon/generic | Existing applicable fixture coverage remains green; no new live claim |

## 9. Cache reuse and duplicate prevention

Warm requests with equivalent tracking parameters reused metadata in **73 ms and 2516 ms client time (the second includes emulator scheduling/startup)**, without another Channel3 request. A cold parallel test initially exposed two REST lookups from separate emulator workers. A Firestore lease and expiring shared result now coalesce across workers as well as within a process.

The corrected real test sent two authenticated simultaneous callable requests: both returned the verified product, with **one REST lookup plus two UCP checks in total**. Client times include worker startup and were 5637 ms and 5736 ms; server durations were 2784 ms and 1635 ms. The lease is bounded at 60 seconds, positive metadata at five minutes, negative results at 30 seconds, and waits do not issue a competing paid request. Reads/writes preserve account/consent fences. Client rules deny shared-cache access. Measured cache evidence (local evidence).

## 10. OpenAI preview and save measurements

| Operation | Observed OpenAI transport requests | Qualification |
| --- | ---: | --- |
| Complete live Zara preview, including cache/concurrency checks | **0** | Verified metadata skips ranking and garment extraction |
| Puma fallback preview | **2 per preview** | Existing ranking/extraction; intercepted by local stub |
| Authorized fixture save | **0** | Actual save/write path, no provider image |
| Puma reviewed save and immediate reopen | **0** | Ingestion marked done; redundant classification skipped |
| Live Channel3 permanent save | **Not executed** | Disabled pending retention permission |
| Scheduled wardrobe embedding worker | **Not executed** | Necessary later semantic indexing remains intact; no claim of zero downstream lifetime AI cost |

Four OpenAI transport attempts occurred across two Puma previews in the controlled run; all were answered by the existing local stub, so paid OpenAI calls were zero. Counts came from the actual fetch boundary and aggregate logs, not assumptions from a trace that might omit uncorrelated events. Stub token counts are not meaningful production token/cost measurements. Runtime events (local evidence) · Network observations (local evidence).

## 11. Phase 6 — Measured Channel3 costs

The authenticated dashboard showed **3/1000 monthly credits used before** and **9/1000 after**: **6 free credits consumed**, within the user's maximum of 10. Remaining monthly credits were 991, with the 1000 bonus balance unchanged. The account remained on the Free tier with an Add Payment Method control. No credits were purchased and no paid overages enabled. Before (local evidence) · After (local evidence).

Observed 14 provider operations: six REST lookups and eight UCP calls. The six-credit delta matched REST lookups in this session; catalog checks added no observed credit charge. This is a measured session result, not a guarantee about future catalog pricing. The usage endpoint snapshots (local evidence) additionally count reporting calls; they are not the credit balance.

An uncached verified Zara import required 1 REST + 2 UCP requests and one observed credit; cache reuse added zero. The initial conservative cap of ten total operations was reached during diagnosis. After confirming only four credits consumed, four more operations were allowed (a conservative maximum of eight total credits); the final measured total was six. The QA backend is now at its 14-operation cap. [Official pricing](https://channel3.ai/docs/pricing) lists lookup at one credit; a hypothetical overage equivalent is $0.007 per lookup. Actual billed spend here was $0, and no paid account setting was changed.

## 12. Phase 7 — Corrections and automated validation

All observed implementation defects were corrected and regression-tested: preview/retention coupling, duplicate secondary-image reference, and cross-worker duplicate lookups. A write-boundary test caught a missing account fence in shared-cache completion; the fence was added. Expiry cleanup uses conditional deletes to avoid removing refreshed results. UI test timing occasionally hit the URL keyboard's .com key; the exact input was inspected and corrected before counting a lookup as evidence.

- **Functions: 590 tests, 47 suites pass.** Build passes. Lint: zero errors, two existing warnings.
- **Mobile: 370 tests, 62 suites pass.** TypeScript passes. Lint: zero errors, nine existing warnings.
- Changed cache/fence tests rechecked after lint cleanup: five pass.
- Five live Firestore rule probes pass, including denial of malformed identity/size, foreign ownership and missing permits. Two actual callable retention probes reject provider media and forged permission; an authorized fixture succeeds.
- iOS JavaScript/Hermes export passes. The configured key is absent from the bundle and tracked source/evidence scan. No native code changed or distribution build was submitted.
- `git diff --check` passes.

Commands: `npm --prefix functions test -- --runInBand`; `npm --prefix functions run lint`; `npm --prefix functions run build`; `npm test -- --runInBand`; `npx tsc --noEmit`; `npm run lint`; `npx expo export --platform ios --output-dir [local path]`; the local rules/persistence/callable harnesses; `git diff --check`. Validation summary (local evidence).

## 13. Configuration and operational limits

Backend instructions (local evidence) distinguish local `.secret.local` from production secret binding. Channel3 is enabled as primary locally; retention is disabled. No realtime fetching, paid retries or sticker generation was introduced. Kill switches, expiry, request reservations, consent and account-deletion fences remain active.

Shared cached URLs/metadata are temporary server data, distinct from permanent closet media. Deploy and verify the expiry sweeper together with the provider; emulator scheduled jobs do not run automatically. Unsupported opaque variant IDs still fall back rather than guessing. Zara UCP validation is intentionally conservative about evidenced US SKU formats.

## 14. Remaining release requirements

1. Establish permission for the intended long-lived provider-image use before enabling Channel3 saves. Then perform an authorized live provider save/reopen and lifetime test; this has not been claimed complete.
2. Provision/verify production backend secret bindings and flags, deploy all related functions/rules including cache cleanup, and validate production monitoring when separately authorized. No production state was inspected or changed in this continuation.
3. Measure scheduled wardrobe embedding usage in the intended production workflow; preserve that necessary intelligence rather than promising zero lifetime AI cost.

There is no remaining credential or image-rights blocker for the independently verified **local lookup and preview** workflow.

## 15. Final readiness assessment

Channel3 primary lookup, independent variant validation, iOS preview, negative handling, retailer fallback, bounded cost and corrected concurrency pass. Authorized image persistence passes independently. The complete release remains **PARTIAL** because long-lived provider-image rights and the corresponding live save acceptance remain unresolved. The strongest achievable local outcome is now verified without enabling permanent provider media or touching production.

## Personalized shopping continuation — December 4, 2026

The subsequent [shopping acceptance report](../channel3-shopping-2026-12-04/README.md) records Channel3 discovery, deterministic personalization, actual iOS shopping flows and preserved import regression. Final combined suites: 610 Functions tests and 386 mobile tests pass. The continuation consumed three of four further authorized free credits, with zero shopping OpenAI requests. Permanent live provider-image storage remains disabled; production readiness remains PARTIAL. This continuation does not replace the product-link evidence above.
