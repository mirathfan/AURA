> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Cost protection

**Live OpenAI requests 0; live Channel3 requests/credits 0; paid spend $0.** Provider counts here are intercepted fixture events, not invoices. No credit purchase or overage was enabled. Channel3 remains primary. Permanent provider-image retention, optional photo polishing and recurring wishlist monitoring remain off. Ledger summary (local evidence).

## Existing enforceable bounds

|Expensive action / boundary|Maximum or bound established by source/tests|
|---|---|
|Outfit generation engine|4 generative calls per engine request; shared SDK retries 0, 60 s provider timeout. Six eligible role-query embeddings can each attempt up to 3: engine plus role retrieval ≤22 transmissions. Unindexed fixtures skip these 18 potential embedding attempts|
|Plain chat / legacy structured stream / voice|Plain response or simple stream: 1; legacy structured stream: up to 2 (stream + structured conversion); transcription: 1. Agent/import branches and later memory work are separate|
|Outfit-photo extraction / layout|With auto-polish off: detection 1 + up to 6 crop quality calls = 7. Layout: optional detection 1 + image reconstruction 1 + metadata 1 + fallback locator 1 = 4. Later user saves/indexing are additional work|
|Photo ingestion|One vision transmission per eligible processing attempt, up to 3 images in its payload; leases and a one-hour failed-source suppression apply. Explicit later retries mean no finite lifetime per-photo provider ceiling is established|
|Single shared OpenAI SDK operation|1 transmission even on retryable 503; caller-level branches are separate|
|Durable garment indexing|1 embedding call per worker attempt,≤8 non-quota attempts/job;4 concurrent slots;40 jobs/sweep;10/min 50/day per user|
|Catalog text search|Cold miss: 1 search transmission. Warm ID cache: up to N detail transmissions, N≤12 by default and ≤20 by configuration. No automatic provider POST retries|
|Visual / similar search|Cold image/query resolution: 1 search transmission; warm visual ID cache: up to 12 detail transmissions. Detail refreshes are separate HTTP calls|
|Exact product-link lookup|1 REST lookup plus up to 3 catalog verification transmissions for a selected Zara variant. The separately enabled legacy UCP fallback can add up to 3 more. Ordinary verified metadata needs no model call; retailer/AI fallback is a separate path|
|Four simultaneous identical catalog consumers|Fresh isolated probe: 1 search + 3 detail calls; fifth cached consumer: 1 detail, 0 search. Five consumers returned the same one-product fixture. Source bound for N cached IDs: 1 + 4N HTTP calls before quota rejection; this is not five credits|
|Save outfit / wear / manual arithmetic|No generation required; idempotent write protects duplicate taps. Eligible saved-memory indexing is a separate bounded job|
|Photo metadata / extracted garments / fallback import|Ingress and lifecycle dedupe, consent, byte/dimension/output/time bounds exist; fan-out includes metadata and later indexing. No single global per-user-action provider ceiling is claimed across all routes|
|Storage upload|30 s retry budget and 60 s total caller deadline, native task cancellation; exact transmission count depends on retry timing|
|Storage URL read|15 s retry budget, 20 s caller deadline, no application retry added|
|All endpoints/accounts combined|**No enforced global OpenAI dollar maximum.** Per-user limits cannot supply one|

The request engine cap 4 is independent of SDK retries 0. Background attempts 8 do not multiply by the embedding helper's default 3 because indexing explicitly selects retries 0. Thus at most 8 non-quota embedding transmissions per indexing job, not 24. Multi-item extraction can create multiple jobs; repeated users/endpoints can spend beyond any one route's cap. Cache TTL/expiration, reservations, concurrent request leases, input/output limits, negative failure behavior and revoked consent are covered by the backend and authenticated suites. A bounded caller timeout does not prove the server stopped all work.

Current per-user endpoint limits include chat 6/min 40/day, outfit chat 10/min 100/day, intent 20/min 200/day, photo ingestion 3/min 25/day, product import 5/min 30/day, catalog search 3/min 20/day, refresh 10/min 100/day, extraction/layout 2/min 15/day, and audio 6/min 60/day. These are local code controls, not verified deployed settings. Exact operation logs are in `load-final.json`/`generation-load-final.json`; retry counts and cache hits must be read per endpoint, not inferred from total HTTP traffic.

## Measured fixture traffic and source limits

The clean 29-call load run passed authenticated success, duplicate wear (eight requests, one increment), 401/400 rejection and concurrent 429 rejection. Its catalog cache was already warm: five detail calls, no new search. The separate cold concurrency probe (local evidence) establishes one shared search and four total detail calls including the cached fifth consumer; cold consumers took 2.225–3.130 s and the subsequent cached consumer 237 ms. The isolated four-generation group used exactly four generation fixtures and zero embedding fixtures in 374.58 ms wall time.

Channel3 already has transactional project-wide reservations: defaults 100 total requests/day, 20/minute, 10/second, 5 lookup/second, 100 estimated credits/day and 20 visual credits/day. Configured bounds and test fixtures differ; these are source defaults, not a statement about deployed configuration. Catalog-protocol calls count against request limits but are absent from the internal estimated-credit sum; actual billing must be verified separately. No live billing assumption was tested here.

Indexing quota deferrals with a finite retry time restore the attempt counter and can keep a job pending; eight is a non-quota attempt limit, not a bound on total scheduler invocations. Quota admission rejects before the corresponding embedding. Later changed items, explicit retries and user actions can create more jobs. No finite lifetime spend bound is claimed for those workflows. Image validation/CDN fetches, Storage operations and Firebase transactions also add HTTP work without being model/credit calls. Source references: `channel3Provider.ts`, `visualSearch.ts`, `channel3.ts`, `channel3Primary.ts`, `channel3Usage.ts`, `outfitContext.ts`, `embeddings.ts`, `extractOutfitItems.ts`, `ingestItemFromPhotos.ts` and `indexingRecovery.ts`.

## Proposed first 20-tester configuration (not applied)

Use a 20-account allowlist; start with generation 2/min 10/day/user, shopping 2/min 5/day/user and photo ingestion 2/min 10/day/user. Add transactional project-wide reservations, initially 200 model transmissions/day and 100 credited catalog operations/day, plus output/input-token budgets and a separately approved monetary evaluation budget. Keep polishing, recurring monitoring and provider retention off. Define an alert at 50%/80%, a tested hard shutdown at 100%, queue-age/error alarms and one operator-owned kill switch. Billing alerts alone are not shutdown controls.

This is a proposed conservative configuration, not a price forecast or current provider quotation. It requires authorized cloud configuration, reservations across all endpoints, provider account spending/overage verification and a rehearsal before external beta. Phase 10A made none of those changes. The 36 live-quality turns require separate authorization and a hard run budget.
