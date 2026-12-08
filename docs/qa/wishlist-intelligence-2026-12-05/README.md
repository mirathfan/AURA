> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Intelligent wishlist acceptance — December 5, 2026

The local implementation and all ten requested iOS flows pass. Production readiness remains **PARTIAL / NOT READY** because live provider verification, durable provider-data rights, and real push delivery are outside the authorized scope. Nothing was deployed, pushed, purchased, or enabled in production.

This goal extends the existing Channel3, visual search, shopping, AI stylist and Wardrobe Intelligence work. It does not repeat their earlier live acceptance claims. The starting baseline was 790 Functions tests, 432 mobile tests and 69 emulator security checks. The final results are **930 Functions tests, 446 mobile tests, 107 security checks, and iOS flows A–J passing**. TypeScript, Functions build and iOS export pass. Lint has zero errors, with 102 Functions warnings and 9 root warnings remaining.

All product responses in this acceptance run were controlled fixtures. **Live Channel3 requests: 0; provider credits: 0; live model requests: 0; real notifications: 0.** The 18 screenshots contain synthetic, authorized fixture garments. The local test date is December 5 in America/Chicago; some evidence timestamps are December 6 UTC.

[Changed files](FILES.md) · [Monitoring forecasts](COSTS.md) · [Progress](PROGRESS.md) · Validation data (local evidence) · Measured usage (local evidence)

## Separate acceptance verdicts

### 1. Wishlist functionality — PASS locally

One private canonical wishlist supports save/unsave from shopping, visual/Find Similar, product-link previews and stylist/mixed-outfit surfaces. Product identity preserves provider, listing, merchant, region, currency, color and selected size. Duplicate and concurrent saves converge. Saved state survives relaunch; legacy analytics saves migrate idempotently. Minimal bookmarks remain usable when provider retention is unresolved.

### 2. Price history — PASS with authorized fixtures; live retention gated

Integer minor units, bounded history, price-only history deduplication, missing values, stale observations, currency isolation and out-of-order rejection are tested. The target sequence produced four distinct price observations. Live provider history remains disabled; this report does not claim permission to retain it.

### 3. Price-drop detection — PASS in deterministic tests

Verified price decreases, increases, unchanged values, null-price gaps, percentage thresholds, cooldown and rearming are covered. Stale, wrong-variant, wrong-currency and provider-listed evidence cannot create an official price-drop event. No false-positive price-drop alerts occurred in the controlled suite.

### 4. Target-price detection — PASS

The actual local iOS flow set an $80 target. Verified observations of $119, $109, $99, $79, $79 produced exactly one target event. Editing a target does not fabricate a crossing; a later eligible crossing can rearm it. See Flow C (local evidence).

### 5. Restock detection — PASS with exact-variant fixtures

The Chocolate/M fixture produced no event for unknown → available, one for confirmed out-of-stock → available, and none for repeated availability. Product-level stock and another size cannot establish selected-size availability. A provider webhook is only a refresh hint; live exact-variant evidence remains a release requirement. See Flow D (local evidence).

### 6. In-app notifications — PASS

Private server-created events, read state, deterministic deduplication, global/per-item/per-type controls, cancellation and snoozing are implemented. Removed items stop producing events. Invalid or unavailable item links show a safe explanation. No external notification was sent.

### 7. Push notification readiness — PARTIAL

The compatible Expo Notifications boundary, explicit opt-in, permission-denied handling, token registration/rotation/revocation, account-switch handling and item deep links are implemented and tested with mocked delivery. Startup never prompts for permission. Real delivery, physical-device behavior, APNs/Expo configuration and a production sender are not verified or enabled. A successful JavaScript export is not native push acceptance.

### 8. Monitoring cost controls — PASS locally; activation disabled

Shared exact-product monitors, transactional leases, bounded batches/concurrency, persistent fanout continuation, request/credit budgets, backoff, circuit breaking and emergency disablement pass. Concurrent workers reuse one provider request; continuation beyond 200 subscribers makes no extra request. All recurring resources remain gated off. Production throughput is unverified; [36 modeled scenarios](COSTS.md) expose quota limitations instead of assuming free requests are unlimited.

### 9. Wardrobe purchase evaluation — PASS

The existing engine grounds compatibility, redundancy, gap and budget explanations in actual owned records. The simulator fixture evaluated 60 validated combinations supported by 12 owned garments. Mixed examples retained three owned references and one external product. Evaluation did not add ownership or change the 16-item closet. See evaluation (local evidence) and mixed outfit (local evidence).

### 10. AI stylist integration — PASS locally

Deterministic wishlist questions use private saved data and integer calculations. Stale/unverified prices do not qualify as verified budget matches. Ownership and purchase/import status stay distinct. Explicitly styling one minimal Channel3 bookmark may resolve that single product temporarily; tests verify the snapshot is not retained. General wishlist questions do not trigger that refresh or transmit the wishlist to a provider. Outfit requests return structured mixed-outfit payloads through the existing card components.

### 11. Purchase confirmation — PASS

Purchase is an explicit action with editable amount, currency, local date, retailer, size and variant. Opening a merchant link does not mark a purchase. The simulator confirmed **$75 USD on December 5**, independently of the $119 listed fixture price. Repeated confirmation is idempotent; an unknown amount stays unknown. See confirmation (local evidence).

### 12. Closet import handoff — PASS with a user-supplied fixture photo

The existing review flow creates one stable draft, requires a reviewed garment and authorized photo, then links one owned record. Failed/retried handoffs reuse the draft. The simulator increased owned garments from 16 to 17, preserved the confirmed $75 amount and garment details, and reopened the photo after full relaunch. The stored fixture image was 28,984 bytes with the same recorded SHA-256. **No permanent provider image was stored.** See confirmed details (local evidence) and reopened garment (local evidence).

### 13. Security and privacy — PASS locally

All 107 emulator checks pass: 38 wishlist/lifecycle, 34 wardrobe/save rules, 24 beta rules/storage/deletion, and 11 mixed-outfit ownership checks. The two-account UI flow and late-listener regression verify account isolation. Clients cannot forge official observations/events, access another wishlist, claim retained-image rights, or turn an external product into an owned garment. Device tokens and personal alert preferences remain private. These are local security results, not a production audit.

### 14. Existing functionality regression — PASS

All 930 Functions and 446 mobile tests pass, including existing product import, Zara/Puma retailer fixtures, Channel3 shopping, visual search, AI shopping and wardrobe benchmarks. The 61 wardrobe and 39 stylist-shopping benchmark cases remain passing. TypeScript, Functions build, iOS export and `git diff --check` pass. Lint completes with zero errors; warnings are recorded below. AuraCard geometry and unrelated preexisting dirty work were preserved.

### 15. Live provider verification — NOT RUN

The current goal explicitly prohibits live provider credits and states the prior authorization is exhausted. Fixture interception and a model transport blocker were used throughout. No authenticated live catalog, price, stock, subscription or webhook-delivery claim is made for this goal. Earlier Channel3 reports remain historical evidence only.

### 16. Production readiness — NOT READY

Local implementation and acceptance are complete within the restrictions. Durable provider history rights, trusted exact-variant freshness, live subscription lifecycle/webhook validation, real push delivery and production load/configuration verification remain release gates. Monitoring, real push and permanent provider-image retention remain disabled. No deployment or TestFlight submission occurred.

## Existing and updated architecture

Previously, saves were append-only `shoppingRecommendationFeedback` analytics entries. They were not a canonical wishlist, had no variant-aware saved state or observation history, and had no notification infrastructure. The implementation preserves that feedback API and migrates saved references into one private collection. It reuses product/provider references, profile preferences, wardrobe evaluation, structured mixed outfits and the existing reviewed-photo import pipeline.

| Boundary | Updated behavior |
| --- | --- |
| Shopping, search, visual, stylist and product-link UI | Shared account-scoped saved state; one wishlist route, no new main tab |
| `wishlistAction` | Authenticated, validated server mutations; owner derived from session; account deletion fence |
| `users/{uid}/wishlist/{id}` | Canonical private state, including minimal bookmarks and deliberate purchase/import status |
| `users/{uid}/wishlistEvents` | Server-only, deterministic in-app events; clients may request read-state changes through the callable |
| `wishlistMonitors` + subscriber subcollections | Shared non-personal identity and work state; private subscriber preferences stay under the user |
| Provider refresh | Existing Channel3 boundary, product-by-ID only for monitoring; no paid search fallback or realtime retailer fetch |
| Stylist | Existing agent routing, deterministic wishlist tools and existing mixed-outfit cards |
| Closet handoff | Stable reviewed draft and user-supplied image through existing save validation |
| Notifications | Private device registration and mocked delivery; real sender and recurring work disabled |

The mobile store uses one wishlist listener and one event listener for the active account. Wishlist pages load 500 records with one extra record to detect more; events load the latest 100. Generation and current-auth guards discard late snapshots. Legacy migration is paginated and does not overwrite newer canonical state, including removals.

### Data model and identity

| Data | Representation and rule |
| --- | --- |
| Identity | Provider/product/listing/merchant/country/currency plus sorted normalized selected options; hashed canonical key, never title matching |
| User bookmark | User-authored name, notes and safe original merchant URL; tracking/secret parameters removed |
| Presentation metadata | Nullable name/brand/category/colors/reference/image fields behind explicit retention policy; caller input cannot authorize provider images |
| Observation | Identity key, time, nullable integer price, currency, product and selected-size stock, size, source, reliability |
| History and aggregates | At most 96 changed observations, first/save/latest/min/max prices, independent last price observation, last check and verification timestamps |
| Alerts | Global profile preference plus per-item enabled/type/target/percentage/snooze/cooldown settings and rearming state |
| Lifecycle | `saved`, `purchased`, `imported`, `removed`; confirmed purchase and linked owned item are distinct |
| Purchase | User-confirmed date, actual amount in minor units or null, currency, retailer, size, variant and stable import ID |

Malformed or oversized identities are rejected, not silently truncated into collisions. Different offers, colors, sizes, storefronts and currencies remain distinct. Unknown region/currency use explicit unknown values rather than assuming US/USD. Public HTTPS merchant links reject credentials, private addresses and provider redirect URLs.

### Price, restock and event methodology

An alert-eligible observation must be server-sourced, fresh within 15 minutes, no more than one minute in the future, and match the complete identity, currency and selected size. Reliability must be verified with merchant evidence or an authorized emulator fixture. A fresh provider response alone is **listed**, not verified. Missing price is null; MSRP is not historical evidence. Invalid, stale, duplicate and out-of-order observations cannot create events. A null-price stock update does not erase the last usable price baseline.

Price and stock freshness are checked separately. The UI labels unknown, unverified, stale and verified data rather than calling every latest value current. Price-only history excludes stock-only duplicates. Meaningful price decreases, target crossings and percentage crossings use deterministic minor-unit arithmetic. Default cooldown is six hours; edited preferences reset/rearm eligible state without retroactive alerts. An event ID is stable for the item/type/observation, so retries cannot duplicate it.

Restock requires a verified prior out-of-stock observation and a verified subsequent available observation for the intended scope. Unknown, unverified, regional unavailability and removed listings are distinct states. Provider errors never become sold-out evidence. Selected-size alerts additionally require the exact selected size. Delivery eligibility rechecks the latest price/stock, item status, preferences, snooze, event age and device ownership before mocked delivery.

### Monitoring and notifications

One due-work query selects shared monitors; there is no job per user or wishlist item. Default policy is a 20-monitor batch, concurrency two, a 90-second lease, a 100-request daily ceiling and 20 requests per minute. Interactive requests and monitors share the provider daily/minute/second counters. The global ceiling is 10 requests/second, with a separate five-per-second lookup ceiling. Active refresh is normally daily; inactive items fall to weekly. Priorities favor targets, restocks, recent activity and prices near target. Retries use bounded exponential backoff and then a circuit cooldown.

A successful shared check persists a fanout cursor. Pages of 200 subscribers can resume after interruption without a duplicate provider request. Removed, purchased, imported, snoozed and deleted-account subscriptions are suppressed or cleaned up. The emulator tested a group larger than one page and concurrent workers. This does not establish production throughput at the largest forecast scale.

The dormant signed-webhook handler verifies the raw body, timestamp and Svix signature. It deduplicates by the stable body event ID, independently of the delivery ID, and queues a refresh hint. It never creates a stock/price alert from the payload. Provider subscription mapping, live creation and cancellation are **not activated or live-verified**. Device rotation and logout remove token ownership; account deletion cleans both shared subscribers and device ownership. There is no production push sender in this change.

## Channel3 capabilities and retention findings

Reviewed official documentation on December 5, 2026. The Publisher Terms effective November 2, 2026 restrict catalog caching and do not establish permanent product-image or historical-price rights for this AURA use. The implementation therefore defaults to minimal bookmarks. This is a conservative engineering gate, not a claim of legal permission. [Publisher Terms](https://channel3.ai/terms/publishers)

Channel3 distinguishes durable identifiers/categories from briefly cached presentation data, and requires refreshing prices, stock and offer URLs. Original user-provided merchant URLs are kept separately from provider offer/affiliate URLs. Titles/images are resolved temporarily when needed; provider snapshots are not silently promoted into owned garments or permanent chat records. No provider image was copied into Storage in this goal. [Caching guidance](https://channel3.ai/docs/guides/caching)

Product-by-ID retrieval and product subscriptions currently consume zero credits; lookup/search/visual/similar operations consume credits. Default request quotas still apply to free requests. This monitor uses free detail retrieval only, without paid fallbacks. Historical API billing was not established and no history request was made. See [pricing](https://channel3.ai/docs/pricing), [request limits](https://channel3.ai/docs/faq/rate-limits) and the explicit assumptions in [COSTS.md](COSTS.md).

Subscription setup documents pinned selections and an en-US/USD scope. There is a material documentation conflict: the specific availability guide says any variation change can trigger an event, while the webhook reference describes selected availability. The implementation accepts neither description as exact-size proof; it requires independent verification. Price events may also reflect compare-at-price changes. No undocumented batch detail endpoint is assumed. [Subscription setup](https://channel3.ai/docs/guides/webhooks/setup), [availability guide](https://channel3.ai/docs/guides/webhooks/availability), [webhook reference](https://channel3.ai/docs/product-subscription-webhooks), [price events](https://channel3.ai/docs/guides/webhooks/price)

## Wardrobe, stylist and purchase behavior

Wishlist evaluation reuses the existing deterministic wardrobe engine for compatible owned references, redundancy, validated combinations, gap resolution, style/fit/season and budget evidence. It does not manufacture purchase scores or outfit counts. The simulator product remained external during evaluation and styling. Under-specified minimal bookmarks return limited guidance until an explicit single-product refresh supplies enough attributes; a failed refresh leaves the bookmark intact.

The ten requested wishlist conversation patterns have deterministic coverage. General questions read only the authenticated user's wishlist. Numeric answers use verified prices and explicit currencies; foreign, removed and stale entries cannot qualify. Explicit styling resolves only the selected item when necessary and produces a structured mixed outfit through existing components. Explicit similar/cheaper actions reuse existing search boundaries and budgets; cheaper search requires a usable verified price baseline. These paid-capable actions were not exercised against a live provider.

Purchase confirmation is separate from closet import. The user reviews actual paid amount and metadata, then supplies an authorized photo through the existing editor. A stable draft ID supports retry without creating a second record. The link step checks ownership, wishlist association and completed draft state. Removing a bookmark never deletes an already owned garment. During simulator testing, replacing a photo originally reset confirmed metadata; this was fixed, covered by regression tests and reverified with the real UI.

## Automated validation and security

| Check | Final result |
| --- | --- |
| `npm --prefix functions test -- --runInBand` | 57 suites, 930 tests passed |
| `npm test -- --runInBand` | 73 suites, 446 tests passed |
| `npm run typecheck` | Passed |
| `npm --prefix functions run build` | Passed |
| `npm --prefix functions run lint` | 0 errors, 102 warnings |
| `npm run lint` | 0 errors, 9 warnings |
| `CI=1 npx expo export --platform ios --output-dir [local path]` | Passed |
| `node scripts/benchmark-wardrobe.cjs …` | Five sizes, five samples each; zero provider/model calls |
| `git diff --check` | Passed |
| Actual Auth/Functions/Firestore/Storage emulator security checks | 107 passed |

The full suites include existing product-link/retailer extraction, Zara cache/variant regression, Channel3 shopping, visual search, ownership and wardrobe/stylist benchmarks. New coverage includes malformed identities, concurrent saves, variant/currency separation, migration, missing/stale prices, threshold editing/rearming, unknown stock, wrong size, quota limits, worker leases, fanout continuation, delivery deduplication, permission denial, account switching/deletion, import retry and explicit bookmark styling. All controlled negative alert cases produced zero false positives.

Lint warnings concern import/require patterns and non-null assertions, including tests. They remain warnings, not an assertion that the repository is warning-free. The complete source diff for this goal was reviewed against a private pre-goal hash baseline; preexisting dirty changes were not replaced. The package change is the Expo-compatible notifications dependency and its lockfile dependencies.

Sanitized check names and results: wishlist 38 (local evidence), save rules 34 (local evidence), beta rules/storage/deletion 24 (local evidence), ownership 11 (local evidence). No credentials, bearer tokens or raw user/runtime logs are included. `functions/.secret.local` remains ignored by Git; its contents were not printed or added to this report.

The isolated project was `demo-aura-local` with loopback ports: Auth 19298, Firestore 18899, Functions 15811 and Storage 19709. The security scripts used these local addresses; the older beta script was adapted only in the private QA checkout. The new wishlist harness accepts `GCLOUD_PROJECT`, `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST` and `WISHLIST_FUNCTIONS_HOST`, and refuses non-loopback/non-demo targets. Product fixtures and synthetic accounts are private QA setup, not production seed data.

### Performance evidence

The existing wardrobe engine benchmark ran in local Node v22.23.4. For 10/50/100/250/500 garments, cold medians were 3.63/71.24/48.56/41.84/93.54 ms and warm medians were 0.26/0.77/0.84/1.69/4.65 ms. The larger sets use bounded sampled evaluation. These are engine timings, not native-device or end-to-end production latency. Raw sanitized benchmark (local evidence)

## Actual iOS simulator evidence

Tests used the existing AURA iOS development build against local Firebase emulators, with native UI interaction and real local Auth/Firestore/Storage. Provider transport returned controlled fixture products. Synthetic images were authored for testing, not copied from retailer photography. Some screenshots retain the development warning indicator; they are not release-build screenshots.

| Flow | Observed result | Screenshots |
| --- | --- | --- |
| A — Shopping save and relaunch | Saved loafers, opened wishlist, force-relaunched, bookmark remained | Saved (local evidence), relaunch (local evidence) |
| B — Stylist save | Saved jacket from stylist recommendation; shared saved/unsave state displayed | Stylist (local evidence), shared state (local evidence) |
| C — Target | $80 target; 119/109/99/79/79 → exactly one target event | Target event (local evidence) |
| D — Exact size restock | Chocolate/M separate from L; one confirmed restock, no unknown/repeat event | Selected size (local evidence) |
| E — Stale data | Stale $89 observation labeled honestly; stale $1/restock candidate generated no new event | Stale state (local evidence) |
| F — Evaluate and style | 60 validated combinations, 12 supporting owned items, mixed owned/external outfit; closet stayed at 16 | Evaluation (local evidence), outfit (local evidence) |
| G — Purchase and handoff | User confirmed $75 USD; one reviewed garment; authorized photo persisted after relaunch | Purchase (local evidence), paid amount (local evidence), owned (local evidence), reopened (local evidence) |
| H — Remove | Removed L bookmark; zero remaining matching alert subscriptions; no later event; 17 owned items retained | Removed variant (local evidence) |
| I — Two users | Account B had zero wishlist/events; restoring A showed its two active items and two events | Second account (local evidence), first account restored (local evidence) |
| J — Empty wishlist | Clear empty state and shopping action | Empty state (local evidence) |
| Invalid item link | Missing/removed/other-account explanation, no product disclosure | Invalid link (local evidence) |

For Flow I, logout used the real UI. The simulator's secure-text automation could not reliably enter the second password, so the isolated QA startup fixture signed in the second account through the ordinary Firebase Auth SDK. It did not inject wishlist state. Restoring the first account used the same isolated startup path. The separate late-callback regression additionally covers an account switch without a relaunch.

The final backend read confirmed two active saved/imported records, two in-app events and 17 owned garments. Sanitized observations (local evidence) and image hashes (local evidence) accompany the screenshots. Final webhook/quota, exact-variant saved-state and minimal-bookmark styling corrections were covered by automated regressions; the entire A–J UI sequence was not repeated after these final changes.

One target-price event (local evidence)

Authorized garment reopened after relaunch (local evidence)

## Measured consumption and remaining configuration

The fixture transport recorded three Channel3 fixture responses and three fixture quota reservations. It recorded **seven model transport attempts blocked before external network access** during QA setup and existing Home/stylist background paths. This is zero live model requests, not zero attempts across the entire QA session. General wishlist answers and tested bookmark/save paths need no external model call. No live provider balance delta was measured because there was no live request. Actual provider/model charges attributable to this run are zero. Usage evidence (local evidence)

| Setting | Required current state / meaning |
| --- | --- |
| `WISHLIST_HISTORY_RIGHTS_CONFIRMED` | False/unset; no live durable provider history |
| `WISHLIST_MONITORING_ENABLED` | False/unset; batch monitoring disabled |
| `WISHLIST_SCHEDULE_ENABLED` | False/unset; no recurring scheduled resource registered |
| `WISHLIST_WEBHOOK_ENABLED` | False/unset; live webhook resource disabled |
| `WISHLIST_PUSH_ENABLED` | False/unset; real registration path gated; emulator mocks allowed only locally |
| `EXPO_PUBLIC_WISHLIST_PUSH_ENABLED` | False in documented default; no automatic native permission request |
| `WISHLIST_DAILY_CREDIT_LIMIT`, `WISHLIST_MONTHLY_CREDIT_LIMIT` | Zero by default; no paid monitoring fallback |
| `WISHLIST_FIXTURES` | Used only together with `FUNCTIONS_EMULATOR=true` in isolated QA |
| `WISHLIST_EMERGENCY_STOP` | Available to suppress monitoring regardless of other enable flags |
| `CHANNEL3_API_KEY` / webhook secret | Backend secret boundaries only; not needed for fixture acceptance; no production secret changes made |

Request ceilings, batch size, concurrency and active/inactive intervals are configurable with bounded values. Merely opening the wishlist reads saved state; it does not perform a paid lookup. Exact names/defaults are in `wishlistMonitorPolicy()` and [COSTS.md](COSTS.md). This report does not authorize setting enable flags or deploying resources.

## Remaining release gates

1. Establish applicable permission for durable provider-derived price history/metadata. Permanent provider-image retention remains disabled independently; user-owned photos already work.
2. Validate authenticated live product detail, exact merchant/color/size/storefront matching and fresh merchant price/stock evidence under a new explicit testing authorization. A provider-listed price must not be relabeled verified.
3. Resolve the availability documentation conflict and verify live signing, event payloads, subscription creation/cancellation, mapping, retries and reconciliation. No live provider subscription was created or cancelled here.
4. Implement and validate the real notification delivery service, native push configuration, physical-device permission/token lifecycle and logout/deletion behavior. Mock success is insufficient for release.
5. Load-test large shared subscriber groups and due-work throughput, establish production Firestore/Functions capacity and alert latency, and validate rules/indexes/configuration before a separately authorized deployment. Free detail requests remain subject to provider quotas.

All independent local work requested by this goal is complete. These external validation and permission gates remain explicit; production activation stays disabled.
