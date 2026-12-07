> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Scalability — 2026-12-06

## Measured local limits

Load evidence (local evidence) contains 29 bounded authenticated/negative calls. A separate generation run (local evidence) submitted four concurrent real implementation requests against the provider fixture.

| Test | Result |
|---|---|
|4 concurrent same-query searches |1 catalog search; consumers each revalidated details; no paid traffic |
|Cached repeat |~49.9 ms response; no new search |
|8 concurrent same-day wear submissions |1 new wear event/increment,7 alreadyLogged;2.46–5.84 s with transaction contention |
|8 quota contenders |6 successes,2 HTTP429 responses |
|Unauthenticated / malformed |401 /400 |
|4 concurrent outfit generations |4 generation fixtures; after fix 0 unnecessary embeddings (previously24) |
|Seven local closet sizes |0–1,000 analysis and native rendering exercised; styling rejects 1,000 because its contract caps 500 |
|Indexing concurrency |4 slots; two25-item users isolated; rate-limit and recovery burst evidence in final regression report |

These tests do not simulate1,000 concurrent production users or measure regional cold starts, quotas, production vector indexes, mobile networks, push delivery or Firebase billing. Native single-account1,000-item testing and active-user counts are different dimensions.

## Projected bottlenecks

At20–100 users the design is plausible with enforced per-user quotas, consent, disabled image polishing and controlled beta admission. Measured local integrity supports a controlled rehearsal, not automatic external release approval. At1,000 active users, shared indexing throughput, cold-start/instance limits, hot cache/quota documents and provider spend need deployment measurements. Large individual wardrobes encounter the 500-item styling bound before the underlying database storage limit.

Long conversations read full message collections. Multiple tab listeners and cache lease polling amplify reads. The Debug Firestore document-change processing stall and high simulator footprints warrant Release investigation. Media deletion is resumable and conservative but can accumulate backlog if scheduler delivery is absent. Wishlist recurring monitoring stays off, so the audit does not imply a working high-volume price-alert service.

## Safe next load stage

After release gates: isolated paid-capable staging with approved hard dollar/request limits;20 synthetic sessions first, then 100, capped request rate and stored data; record p50/p95/p99 by callable, queue age, duplicate suppression, retry counts, error codes, Firestore document/index reads and image egress. Stop on spend/error/backlog thresholds. No such external load was authorized or run here.
