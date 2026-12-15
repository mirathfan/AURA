> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Firebase and persistence — 2026-12-06

## Scope

Only `demo-aura-local` (Auth 19298, Firestore 18899, Storage 19709, Functions 15811) and isolated `demo-aura-beta` test emulators were used. No production records, indexes, rules, Secrets, IAM or billing were changed. Main source changes were tested locally; deployed rules remain unverified.

## Collection and lifecycle inventory

The machine-readable source call inventory (local evidence) indexes query/listener/write/transaction call sites by file and line. The execution groups below explain the ownership and lifecycle of the relevant paths; generated cache/job prefixes are internal.

| Paths / family | Access and lifecycle | Efficiency / integrity findings |
|---|---|---|
| `users/{uid}` and preferences/privacy | Owner reads; protected writes through permits; callable consent | Registration writes now sequential; consent version 2026-12-06; no client entitlement escalation |
| `items`, `purchases`, `wearSummaries`, wear events, financial state | Owned garments; canonical financial callable; idempotent wear transactions | Ten-purchase USD 550 aggregate verified; cross-owner references denied; financial updates stay server-owned |
| `savedOutfits`, `outfits` (calendar), liked/favourite feedback | Exact owned snapshots; owner reads; protected mutations | Calendar reopen verified; saved subscription limit 80; feedback/favourite queries bounded 50 |
| `chats`/legacy threads and nested messages | Owner isolated; account recursive cleanup | Chat-list pagination exists; `loadChatMessages` and some message reads remain unbounded |
| Style memory, wardrobe intelligence and wardrobeIndexJobs | Owner inputs; Admin lease/hash/quota guarded output | Four concurrent unindexed generations no longer embed queries pointlessly; current-index positive test retained |
| `wishlist`, observations, notification subscriptions | Owner action callable; explicit storefront/identity checks | 38 authenticated checks; unknown price/market stays unknown; recurring monitoring off |
| shopping references/cache and provider usage | Server validation, short-lived catalog snapshots; user save separate | Duplicate search lease prevents extra search, but details refresh per consumer remains; previews do not authorize retention |
| `mediaPermits`, mediaControl, retirement/sweep/inventory jobs | Internal permits/leases; immutable owned Storage objects | Reordering equivalent scalar-only branch avoids unused permit reads; 12-item batch and 22 media checks pass |
| accountDeletionJobs/itemDeletionJobs | Server fences before cleanup; minimal tombstones | Recent auth required; 10-minute settling window; explicit retry/recovery; no deleted account recreation |
| functionRateLimits and usage ledgers | Server transaction counters, owner hashed IDs | Contention tested; clients cannot reset counters; TTL/index deployment not asserted |

## Reads and writes

Emulators do not produce billable invoices. The following are source-derived upper bounds/components, not measured production charges. Cache hit, retries, listener reconnects and rule dependent reads change totals.

| Action | Database work / bound |
|---|---|
| Closet subscription | At most1,001 queried docs for supported1,000 inventory (one sentinel); changed docs on live updates; disk hydration adds no network read |
| Home/Profile subscription | Default301 including sentinel; visible subset 300; Profile still labels some partial statistics as totals |
| Shopping owned context | Up to 1,001 queried,1,000 used; completeness propagated to avoid false purchase gaps |
| Styling retrieval | Existing500-item contract; larger wardrobe rejected explicitly, not silently styled from an arbitrary subset |
| Protected profile/item edit | Permit callable reads and writes projection/lease, then client write plus rule dependent reads; concurrent same-target permits must serialize |
| Common rate limit | Two window documents read and incremented in a transaction, plus active-account check; rejected requests do not reset counters |
| Same-day wear | Concurrent eight submissions produced one increment and seven already-logged results |
| Search cache | Four simultaneous same-query calls made one fixture catalog search; cached repeat ~49.9 ms; four detail refreshes remained |
| Analysis/financial view | Pure calculations issue zero provider requests; initial reads/listeners supply recorded data |
| Deletion | Paged tree/Storage/rate-counter work plus verification and settling; costs grow with owned data, not constant-time |

Firestore vector search can bill index-entry reads separately. Index configuration is present locally; emulator pass does not validate production composite/vector index deployment. Account cleanup, reference-aware media retirement, late upload finalizers, interrupted ingestion and cross-user rules are covered by separate integration scripts. Orphan cleanup is intentionally conservative when another active snapshot references the same image.

## Remaining database work

Paginate entire remote chat history; unify declared inventory limits and partial-state labels; profile persistent listeners across hidden tabs and Release account switching; measure reconnect/listener reads with deployed monitoring. The 60 s search lease /55 s waiter and 250 ms polling can create many Firestore operations under sustained contention. Keep load bounds until this is measured and redesigned. No N+1 or circular-import suspicion is presented as a confirmed defect without its execution trace.
