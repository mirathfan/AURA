# Channel3 backend configuration

Local emulators do **not** require production Secret Manager configuration. Put `CHANNEL3_API_KEY=<secret>` only in the gitignored `functions/.secret.local` (mode 600). Put non-secret flags in the gitignored `functions/.env.local`, then restart Functions. Use a demo Firebase project and a consented synthetic account. Do not copy the key into Expo configuration, fixtures, logs or reports.

```dotenv
CHANNEL3_ENABLED=true
PRODUCT_LINK_PRIMARY_PROVIDER=channel3
CHANNEL3_IMAGE_RIGHTS_CONFIRMED=false
PRODUCT_LINK_AI_ENRICHMENT=false
CHANNEL3_LEGACY_UCP_FALLBACK=false
CHANNEL3_DAILY_REQUEST_LIMIT=10
CHANNEL3_DAILY_CREDIT_LIMIT=10
CHANNEL3_DAILY_CATALOG_LIMIT=30
CHANNEL3_REQUESTS_PER_MINUTE=10
```

The primary lookup and temporary preview work with `CHANNEL3_IMAGE_RIGHTS_CONFIRMED=false`. A reviewed private closet item can bookmark one selected HTTPS Channel3 CDN photo with its merchant link. The selected image stays hosted by the provider and may stop loading if removed. This path does not copy image bytes to Storage, start cutout processing or persist catalog snapshots. Chat history drops the preview gallery. The flag still gates broader retention. Set it true only after confirming the intended retention rights. Authorized user photos/fixtures and existing retailer imports continue to work.

Production binds `CHANNEL3_API_KEY` through the existing Firebase Functions secret pattern when `CHANNEL3_ENABLED=true`. Provision the production secret securely and release `previewProductLink`, `extractProductFromUrl`, `importProductLink`, the media-write guards, and `purgeChannel3Previews` together when deployment is authorized. None were deployed during QA.

- `CHANNEL3_ENABLED=false`: provider kill switch.
- `PRODUCT_LINK_PRIMARY_PROVIDER=retailer`: retains direct extraction as primary.
- `PRODUCT_LINK_AI_ENRICHMENT=false` (default): verified provider data uses deterministic mapping; missing fields remain reviewable. True enables existing enrichment where needed. Complete verified products still skip it.
- A positive `CHANNEL3_DAILY_CATALOG_LIMIT` gives catalog verification a separate bounded request count. If omitted or zero, catalog calls share the general request count. The per-second, per-minute and estimated credit limits still apply. A zero general request limit stops all calls.
- Default global limits are 100 operations/day and 20/minute; maxima 10000/day and 100/minute. Zero stops new provider operations. Firestore reservations cover REST and UCP, including failures. Counts are not credit invoices. Read the provider's balance before a bounded live test; never enable paid overages or purchases automatically.
- `CHANNEL3_LEGACY_UCP_FALLBACK=true`: optional former Zara-only recovery after direct failure. Off by default. Primary Zara validation uses authenticated UCP to establish the exact listing/SKU/reference relationship.

REST always sends `realtime_fetch=false`; no realtime fetching or sticker-generation requests. Existing stickers require actual transparency, and cleaned images are not presumed transparent.

The preview metadata cache and provider cache retain five-minute positive results, 30-second negative results, and at most 200 entries in memory. A server-only `channel3PreviewCache` collection shares normalized metadata and a transactional 60-second lease across workers. It stores no image bytes, credentials or user IDs; clients cannot read/write it. Every read checks expiry. `purgeChannel3Previews` removes expired metadata every minute using conditional deletion, protecting refreshed results. Verify that scheduled cleanup is active when deploying; the emulator requires explicit execution of the exported purge helper. Reopening a saved item performs no provider lookup. Credential/quota/rate errors also open a one-minute process-local circuit. No automatic paid POST retries occur.

Observe `channel3_request`, `channel3_resolution`, `channel3_cache_hit`, `channel3_shared_cache_hit`, `catalog_request`, `product_link_existing_extractor`, `product_link_ai_skipped`, `openai_request`, `openai_usage`, and `product_link_preview_*`. Numeric OpenAI token fields are logged only when supplied in JSON responses; streaming totals remain unavailable. Provider usage documents contain aggregate counters. Temporary cached product URLs are distinct from permanent image storage.

## Visual search (independent opt-in)

Set `CHANNEL3_VISUAL_SEARCH_ENABLED=true` on Functions and
`EXPO_PUBLIC_VISUAL_SEARCH_ENABLED=true` on the app to enable the reviewed-image
flow. Keep `CHANNEL3_ENABLED=true` and the existing server-only secret binding.
`PRODUCT_SEARCH_ENABLED` does not gate visual search. The visual flag defaults off.
`CHANNEL3_VISUAL_DAILY_CREDIT_LIMIT` defaults to 20 and is also bounded by the
existing combined daily/minute/request ceilings. Set both ceilings explicitly
for a bounded local test; never enable paid overages for QA.

Private images use bounded, metadata-stripped JPEG bytes, never tokenized closet
URLs. Image-only requests use `/v1/image-search`; image+text uses `/v1/search`
(default mode). Both currently cost one credit. No automatic paid retries,
segmentation, sticker or agentic calls occur. Current IDs are cached under
`users/{uid}/visualSearchCache` for five minutes; clients cannot read/write that
collection. The existing sweeper removes expired entries using the added
collection-group `expiresAt` index. Account deletion removes the user subtree.
Deploy the index and rules with the function in a separately authorized release.

Review Channel3's current Query Data policy before enabling private-photo search:
it permits retention, training use and merchant disclosure. The app requires a
per-image choice and states those uses. This is not a zero-retention guarantee.
`CHANNEL3_IMAGE_RIGHTS_CONFIRMED=false` remains required until durable provider
image rights are resolved. Product saves retain stable IDs only. Catalog prices
and availability can differ from the merchant even after a free product refresh.

## Wardrobe-first AI stylist shopping

Enable `AURA_STYLIST_SHOPPING_ENABLED=true` on Functions and
`EXPO_PUBLIC_AURA_STYLIST_SHOPPING_ENABLED=true` in the app together. Both default
off. The existing agent flag must also be enabled. Shopping stays behind the
existing AI consent, authentication, rate limits and Channel3 configuration.
Ordinary closet-only prompts keep the existing graph and make no shopping calls.

The stylist can issue at most three deduplicated category searches and six free
product-ID refreshes per turn. Existing search caches, quota accounting and
SerpApi fallback apply; a cache hit may still perform free detail refreshes.
There is no additional per-product model call. Saving retains existing preference
memory behavior, which can make an embedding request.

Provider retrieval is not merchant verification. Prices are last-listed
estimates, exclude tax/shipping, and need review after fifteen minutes. Unknown,
unavailable, stale or mismatched-currency offers cannot satisfy an estimated
budget. No exchange-rate conversion or live checkout-price guarantee is added.

Mixed ideas retain validated product references and generic image placeholders,
not catalog offer/image snapshots. Product detail refresh is explicit. Wear and
planning require actual owned closet items. Keep
`CHANNEL3_IMAGE_RIGHTS_CONFIRMED=false`; these flags do not grant image-retention
permission. Find Similar always returns to image review and consent.

Local QA for this goal uses transport fixtures with every paid provider path
intercepted; do not enable live transport with the exhausted testing allocation.
See `docs/qa/channel3-stylist-2026-12-04/README.md` for coverage and release gates.
