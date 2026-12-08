> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Wishlist intelligence — December 5, 2026

**Local work complete.** See [the acceptance report](README.md) for all sixteen verdicts, [changed files](FILES.md), [cost forecasts](COSTS.md) and sanitized evidence. Production activation remains disabled pending the explicit release gates below.

## Scope and safety boundaries

Continue the existing implementation. Baseline: 790 Functions tests, 432 mobile tests, 61 wardrobe benchmark scenarios and 69 security checks. Previous dirty work is preserved; a private before-change hash manifest is held in `[local path]`.

No live provider/model credits, production changes, deployments, remote pushes, purchases, paid overages, external notifications, recurring jobs, or permanent provider images. Fixture delivery and explicit local tests only. AuraCard geometry stays unchanged.

## Audit and architecture decision

Existing saves are append-only records in `shoppingRecommendationFeedback`, mixed with viewed/dismissed feedback. There is no wishlist collection, route, canonical variant identity, observation history, or notification delivery infrastructure. Keep feedback backward compatible and migrate legacy saves into one canonical `users/{uid}/wishlist` collection. New saves and unsaves use that collection as their durable source of truth; feedback remains separate as AGENTS.md requires. Reuse product references, offer freshness, minor-unit money, wardrobe purchase evaluation, mixed outfit ownership and reviewed garment import boundaries.

Stable bookmark identity includes provider, product/listing, merchant, region, currency and sorted option selections. Provider metadata/history retention is disabled by default; user-authored labels, notes, targets and stable references remain usable. Controlled emulator fixtures can exercise permitted metadata and history. Provider imagery is never copied into closet storage by this flow.

## Official provider findings

Reviewed December 5, 2026: [Publisher Terms](https://channel3.ai/terms/publishers), [caching](https://channel3.ai/docs/guides/caching), [pricing](https://channel3.ai/docs/pricing), [rate limits](https://channel3.ai/docs/faq/rate-limits), [product detail](https://channel3.ai/docs/guides/product-detail), [variants](https://channel3.ai/docs/guides/variant), [webhooks](https://channel3.ai/docs/guides/webhooks/setup), [availability caveat](https://channel3.ai/docs/guides/webhooks/availability).

- Stable IDs may be retained; price, stock and offer URLs need refresh. Titles/images have short cache lifetimes. Durable price history and permanent image rights are not established for AURA.
- Product-by-ID refresh and subscriptions currently cost zero credits. Search, lookup, visual and similar operations cost credits. Legacy daily price tracking is deprecated and must not be activated.
- Subscriptions currently target en-US/USD, support pinned selections and deliver at least once. The specific availability guide warns that another variation can trigger the event. Treat webhooks as refresh hints; independently verify the intended exact selection before any restock alert.
- Default quota is 10 requests/second, five lookup requests/second and 10,000 requests/day, including free requests. Request quotas and credits are separate controls.

## Implementation progress

- Implemented canonical server-owned bookmarks, migration, variant identities, realtime account-scoped save state and wishlist UI across shopping, visual, product-link and stylist surfaces.
- Implemented bounded integer price observations, target/percentage/restock transitions, server-only events, preferences and disabled shared monitoring/webhook/push boundaries.
- Reused wardrobe evaluation and deterministic stylist answers; implemented explicit purchase confirmation and idempotent reviewed-photo handoff.
- Complete final regressions: **930 Functions tests in 57 suites, 446 mobile tests in 73 suites**. Existing 61 wardrobe and 39 stylist-shopping benchmark cases pass. TypeScript, Functions build, iOS export and `git diff --check` pass. Root lint has nine warnings, Functions lint has 102 warnings; both have zero errors.
- Actual local emulator security checks: **107 passed** — 38 wishlist, 34 wardrobe/save rules, 24 beta rules/storage/deletion and 11 shopping ownership. Includes forged evidence rejection, token lifecycle, migration, shared leases, fanout beyond 200 subscribers, stable webhook-event deduplication and import recovery.
- Actual iOS **A–J complete**: save/relaunch, stylist save state, exactly one target event for 119/109/99/79/79, exact Chocolate/M restock, stale rejection, grounded evaluation, mixed outfit ownership, confirmed purchase, one reviewed-photo import, relaunch persistence, removal, two-account isolation and empty state. Invalid item deep linking also passed. Eighteen sanitized screenshots are retained.
- Flow G confirmed $75 USD paid on December 5, preserved name/brand/category/color, created exactly one owned record and reopened its authorized photo after relaunch. Owned fixtures increased from 16 to 17. Stored photo: 28,984 bytes; SHA-256 `[local digest]`.
- Flow H removed the L variant and its alert subscription without deleting the imported M garment. Flow I showed zero records/events in the second account, then restored two active wishlist records and two events in the first account. Secure-field simulator automation required the private QA startup Auth SDK sign-in path; wishlist state itself was not mocked.
- Corrected issues found during review/testing: keyboard obstruction, photo replacement resetting confirmed metadata, exact-size save-state matching, malformed identity collisions, stale/null-price transitions, device/account cleanup, durable shared fanout, separate lookup rate limits, stable webhook body IDs and temporary resolution for explicit styling of one minimal bookmark. Affected and full regressions passed after corrections.
- All provider responses were intercepted fixtures. Measured: three provider fixture responses, three fixture quota reservations, seven blocked model transport attempts during setup/background paths, **zero live provider/model requests, zero credits and zero real notifications**. No scheduled job, permanent provider image, deployment or push was enabled.
- Complete goal diff review and file/hash manifest finished. Acceptance report and 36 monitoring forecasts are saved. The previous dirty implementation and AuraCard geometry remain intact.

## Remaining release gates

1. Applicable permission for durable provider-derived history/metadata; permanent provider images remain off independently.
2. New explicit authorization for live product/merchant/exact-variant freshness verification; this goal's live budget is zero.
3. Live subscription creation/cancellation and signed webhook validation, including the conflicting availability documentation.
4. A real push sender, native configuration and physical-device delivery/lifecycle testing.
5. Production capacity/backlog/fanout testing and rules/index/configuration validation before any separately authorized deployment.

All independent local acceptance work is complete. These gates do not invalidate the fixture-backed implementation results and must not be represented as completed production validation.
