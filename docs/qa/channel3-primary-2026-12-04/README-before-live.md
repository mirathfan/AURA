> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Channel3 primary product imports — December 4, 2026

**Verdict: PARTIAL.** Local implementation, automated checks and the Puma simulator regression pass. Authenticated Channel3 acceptance remains blocked by a missing backend credential and unconfirmed permission for AURA's long-lived image retention. Channel3 is the configured primary provider when its key and image-rights gate are provisioned. It is not operationally enabled in the current environment. No production deployment, remote push, credit purchase or TestFlight submission occurred.

## 1. Implementation

Added a reusable catalog-only REST lookup provider with boundary validation, conservative merchant/variant matching, image decoding, normalization, caching, coalescing, aggregate request reservations, error outcomes and fallback. Kept all existing retailer extractors and the prior Zara correction. The former Zara UCP recovery is now an optional fallback and also supplies independent merchant identity evidence for primary Zara REST results.

Verified metadata builds the existing editable candidate without OpenAI image ranking or garment extraction. OpenAI construction is lazy so complete provider previews do not require reading its API key. Imported retail prices no longer become confirmed purchase prices. A reviewed save is transactional and idempotent for its review ID. Provider identity, selected options, field confidence and image provenance are retained with the candidate and saved item. Complete verified products also skip background classification through the legacy quick-add endpoint. Review/save no longer invents a selected size or expands provider stock. The existing AURA color palette is shared with save normalization so merchant labels retain their meaning and the normal item editor receives valid color tags. User color edits replace old display labels. Existing native cutout, AuraCard, closet layout and recommendation logic are preserved. No new polishing request is introduced.

## 2. Architecture before and after

Before: normalized URL → five-minute preview metadata cache → retailer API/HTML/generic metadata → Zara anonymous UCP recovery after direct failure → permitted client evidence → OpenAI ranking and garment extraction → review → save. Legacy import separately extracted and ranked. Reviewed saves already used ingestionStatus=done, avoiding a second garment classification.

After: valid preview/provider cache → authenticated Channel3 POST /v1/lookup with realtime_fetch=false → original retailer/generic extraction → permitted client evidence → existing AI enrichment/manual recovery. Verified provider previews use deterministic mapping; optional enrichment is controlled separately. Save does not look up the product again. Reopening reads the saved item. General recommendation/semantic indexing remains independent.

The current [official OpenAPI](https://api.trychannel3.com/openapi.json) was downloaded and inspected, including LookupResponse.product, Product, ProductOffer, Price, Variants and image contracts. Contract digest (local evidence). REST prices are major currency units; existing UCP prices are minor units. [URL lookup documentation](https://channel3.ai/docs/guides/url-lookup).

## 3. Files changed

New implementation: functions/src/shared/channel3Primary.ts, functions/src/shared/channel3Usage.ts, shared/productImportIdentity.ts, shared/wardrobeColors.ts, src/lib/reviewedProductLinkSave.ts. New tests: functions/src/channel3Primary.test.ts, functions/src/channel3Quota.test.ts, functions/src/channel3Save.test.ts, src/lib/reviewedProductLinkSave.test.ts. Configuration: functions/src/shared/channel3Configuration.md.

Extended existing work: functions/src/shared/channel3.ts, functions/src/channel3.test.ts, functions/src/shared/productLinkExtractor.ts, functions/src/previewProductLink.ts, functions/src/importProductLink.ts and functions/src/shared/auraUrlCandidatePreview.ts.

Other integration changes: functions/src/shared/productUrlMetadata.ts, functions/src/shared/auraCandidatePreview.ts, functions/src/shared/aiConsent.ts, functions/src/shared/consentedOpenAI.ts, functions/src/ingestItemFromPhotos.ts, functions/src/shared/productLinkClosetOutput.fixture.ts, src/lib/productLinkClosetImport.ts, src/lib/auraAttachments.ts, src/types/aura.ts, src/addItem/controllerShared.ts, src/lib/productLinkClosetImport.test.ts and firestore.rules.

Pre-existing Closet photo-selection UI, safeFetch changes, migration tests, previewProductLink.zaraCache.test.ts and historical QA artifacts were preserved. Work remains uncommitted on fix/toast-date-format. [Progress and baseline](progress.md).

## 4. Channel3 status and identity rules

The primary adapter uses the documented endpoint and x-api-key header; realtime fetching and paid sticker generation are never enabled. It validates the response envelope and requires usable decoded images. Generic products require an exact normalized merchant offer and matching storefront. Explicit color/size labels must agree with selected variant state. Opaque merchant variant IDs without a proven crosswalk are rejected and handed to the original extractor.

For Zara US selected links, the REST product ID must agree with an exact UCP URL lookup. Seller, product, listing, merchant SKU, style/reference and seller media must agree. Size-qualified listing aliases require an exact catalog crosswalk. No product title or search result alone qualifies a match. Search queries are generated from returned metadata; no target product ID, photograph or search query is hardcoded in production. Other Zara storefronts and unsupported merchant ID formats fail closed to existing extraction/recovery.

Fields mapped when evidenced: title, brand, merchant, description, taxonomy hints, color, material, fit, pattern, gender, current/original/sale price, currency, availability, existing size options, available sizes, explicitly selected size, merchant SKU/reference, source URL and provider ID. Missing fields remain unknown or reviewable. Image pixel colors are not misrepresented as merchant color selections.

## 5. OpenAI usage

The previous preview path always entered ranking and image-candidate extraction. The fresh Puma fallback exercised **two OpenAI transport calls per successful preview**, answered by the existing local stub. This is measured call count, not paid production usage. Counts and timings (local evidence), sanitized events (local evidence).

The complete verified-provider fixture makes **zero ranking calls and zero garment extraction calls**, and passes even when the OpenAI factory throws if invoked. Reviewed saves remain done; the emulator observed ingestion skip classification after save. The final UUID Puma control repeated two stubbed transport calls in 3286 ms (serial preview span (local evidence)); its reviewed save skipped classification (trigger evidence (local evidence)). New aggregate logs count actual OpenAI transport attempts after consent checks, and record numeric token fields when returned in JSON responses. No prompt, response body or credential is logged. Streaming token totals remain unavailable.

**Zero total downstream OpenAI usage is not claimed.** A newly saved item can enqueue one hash-deduplicated text embedding for wardrobe intelligence. Suppressing it would compromise semantic retrieval; it remains intact. The local emulator does not automatically execute its scheduled recovery worker. The zero-call target is achieved for complete verified preview and redundant garment processing, not the later required wardrobe embedding.

## 6. Costs

Measured paid Channel3 requests in this run: **0**. Measured paid OpenAI requests: **0**; the QA environment intercepted OpenAI calls. There is no authenticated cost-per-success measurement.

Estimated uncached REST lookup cost: **1 credit, $0.007 at published overage pricing**, before free credits, taxes or plan-specific terms. A cached import/save/reopen adds zero lookup credits. Failed/missing lookups are conservatively reserved against the local budget; reservations are not a provider invoice. Additional UCP identity requests share the request budget and have a separate counter; their authenticated billing/tier needs live confirmation. The credit estimate covers REST lookups only. Later embedding cost depends on actual tokens and configured model and is not included in this estimate. [Official pricing](https://channel3.ai/docs/pricing).

## 7. Cache and cost controls

Five-minute positive provider cache, 30-second negative cache, maximum 200 entries, normalized keys preserving host/storefront/path/variant/color/size and removing tracking parameters. Provider key parameters are sorted. Concurrent identical requests share one in-process promise; callers receive independent values. The existing preview metadata cache remains first and is bounded at 200 entries. Kill switch and provider selection invalidate reuse of Channel3 preview entries.

REST POST retries are zero to avoid rebilling ambiguous timeouts. Requests time out after 6.5 seconds; image fetches after 4.5 seconds, with bounded bytes/pixels/attempts. Credential, payment and rate-limit failures open a one-minute local circuit. Firestore transactions enforce global daily/minute reservation limits across REST and UCP requests, with separate lookup/catalog counters and account deletion fencing. Quota storage is aggregate only and covered by the existing deny-all client rule. Cache/coalescing is process-local; cold starts or different instances can each incur a lookup, still bounded by global reservations.

## 8. Retailer compatibility

| Retailer/path | Automated result | Fresh live app evidence |
| --- | --- | --- |
| Zara US selected variants | Existing wrong-color, cache/storefront, conflict, SKU/reference, alias and null-variant crosswalk tests pass | Exact target and invalid selection safely reach recovery with missing Channel3 setup; no new Zara save |
| Puma swatch 02 | Variant and direct extraction regressions pass | White tee preview, editable fields, one save, cold relaunch and photo reopen pass |
| H&M | Metadata, blocked-client fallback and Kodak fixtures pass | Historical live evidence retained; no new live claim |
| Nike | Extraction and footwear ranking fixtures pass | Historical live evidence retained; no new live claim |
| Adidas | Retailer identification, non-Nike ranking and Adidas-through-JD-Sports fixtures pass | No new direct Adidas live test |
| Macy's, AllSaints, Fear of God, JD Sports, Foot Locker, StockX | Existing fixtures pass | Not freshly tested live |
| Amazon and generic structured metadata/Shopify | Existing fixtures pass | Not freshly tested live |

## 9. Automated verification

- Functions: **585 tests, 46 suites passed**; TypeScript build passed; lint zero errors and two pre-existing warnings.
- Mobile: **370 tests, 62 suites passed**; TypeScript noEmit passed; lint zero errors and nine pre-existing warnings.
- iOS production JavaScript/Hermes export succeeded to [local path] No native code changed; used the installed QA development binary rather than generating a TestFlight/native distribution build.
- git diff --check passed.

Commands: npm --prefix functions run build; npm --prefix functions test -- --silent --runInBand; npm --prefix functions run lint; npm run typecheck; npm test -- --silent --runInBand; npm run lint; npx expo export --platform ios --output-dir [local path]; git diff --check.

A [requirement-by-requirement audit](acceptance-audit.md) maps all phases and 23 requested regression cases to evidence and identifies the live checks that remain blocked.

Coverage includes lookup success/miss, absent/invalid credentials, quotas/rate limiting, timeout, malformed response, absent/invalid/extensionless images, missing structured variants, colors/conflicts/wrong listing, regional separation, cache expiry/reuse/isolation, concurrent requests, disabled provider, rights gate, direct recovery, zero redundant AI, and lost-save-acknowledgement retry without duplicating or overwriting an existing record. Existing Zara regressions remain green. No fixture result is presented as authenticated live acceptance.

## 10. Simulator evidence

iOS 27.2, AURA Product Links QA, installed com.kasat.aura development build. Local demo-aura-local backend: Functions 15811, Firestore 18899, Auth 19298, Storage 19709; Metro 8096. The isolated workspace is [local path] Its prior compiled Functions were backed up to [local path] before loading the checkout. Retailer requests and photos were real; OpenAI remained stubbed.

[Local operational detail withheld.]

UUID review/save (local evidence) · UUID cold-reopened photo (local evidence) · UUID record/count (local evidence) · UUID persisted fields (local evidence) · Size-edited review/save (local evidence) · Cold-reopened photo (local evidence) · Editor color (local evidence) · Size and source URL (local evidence) · New record/count (local evidence) · Persisted fields (local evidence). The tested QA sources match the checkout hashes (local evidence). The final iOS Hermes export also passed.

The loopback Firestore rules probe accepted valid product evidence and rejected malformed identity/size, missing media permission and foreign ownership: five results (local evidence), reproduction script (local evidence). Temporary probe documents were removed.

## 11. Exact Zara verification

Requested target: US overshirt p00155751, v1=548926880. Existing source audit documents the earlier independent authenticated product 7UPkUhz and merchant evidence; that history is preserved, not counted as fresh acceptance. New automated tests bind REST product identity to the independent UCP SKU/reference chain with variants=null and reject unrelated product IDs and invalid v1=000000000.

Fresh simulator result: safe manual recovery because Channel3 credentials/rights were not configured and Zara denied direct extraction. The invalid selection also produced no valid Chocolate preview and no save. Target recovery (local evidence) · Invalid variant (local evidence). The required new authenticated Zara preview/save/reopen remains blocked.

## 12. Puma verification

The exact control URL retained swatch=02. Preview showed Essentials Men's Tee, PUMA, Puma White, Tops, regular fit, USD 11.99 and a matching white tee photograph. The user-editable size was set to M. Final save created exactly one new record with colors=[White], primaryColor=White, precise displayColor=Puma White, size=M, purchasePrice=null, retailPrice=11.99, ingestionStatus=done, and the correct source/product URLs. Native app termination and relaunch retained the photograph and editable metadata. No duplicate garment classification followed the reviewed save.

## 13. Required configuration

See backend configuration (local evidence). Provision CHANNEL3_API_KEY using Firebase Secret Manager and its gitignored emulator override; enable CHANNEL3_ENABLED=true and PRODUCT_LINK_PRIMARY_PROVIDER=channel3. Set CHANNEL3_IMAGE_RIGHTS_CONFIRMED=true only after confirming the intended saved-closet use. Default enrichment remains off. Start with conservative global limits and keep the legacy anonymous fallback opt-in. Mobile bundles receive no provider key.

[Publisher terms](https://channel3.ai/terms/publishers) permit customer-facing display subject to restrictions and retain provider/merchant ownership. They do not clearly establish perpetual retention for AURA after the service relationship ends. This is why the storage-use gate remains unset. [Image docs](https://channel3.ai/docs/guides/images) distinguish shot types; cleaned photos are not assumed transparent. Decoding checks real content type, size, dimensions and alpha for stickers. Existing reviewed saves retain image URLs; this change does not silently enable permanent third-party byte copying.

## 14. Remaining blockers and limits

1. Secure backend Channel3 credential is absent locally. A read-only Firebase Secret Manager metadata check also returned HTTP 404 for CHANNEL3_API_KEY in the configured project (evidence (local evidence)). Provision it securely without sending it through chat, then run the exact target, invalid variant and Puma miss through the real REST path.
2. Confirm AURA's intended long-lived image display/retention use before setting the rights gate. No provider/support message was sent.
3. Run authenticated end-to-end provider save/reopen and verify actual credits, latency, image lifetime and merchant identity against current catalog responses. Do not substitute fixtures or historical screenshots.

Known conservative limits: opaque generic variant IDs without a crosswalk fall back; Zara UCP validation supports evidenced US SKU formats; cache sharing is per process; extra UCP requests may meet anonymous-tier limits; wardrobe embeddings remain necessary paid work. These limits are explicit rather than accepting uncertain colors or claiming unmeasured savings.

## 15. Deployment readiness

Ready for local authenticated validation after the two external prerequisites. **Not ready for production enablement or TestFlight acceptance.** Keep the rights gate closed and preserve direct extraction until the fresh authenticated checks succeed. All attainable local implementation/test work is complete; the overall goal remains partially verified.
