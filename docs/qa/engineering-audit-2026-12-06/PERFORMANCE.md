> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Performance — 2026-12-06

## Measured environment

Local iOS **27.2 Simulator Debug**, AURA Product Links QA, Hermes, synthetic authorized images and loopback Firebase/Metro. Node benchmarks ran locally. No physical-device, distribution-build FPS, thermal, battery or production latency claims are supported. Concurrent tools/builds and warm caches affect these observations.

## Seven native wardrobe sizes

Each size was independently asserted in the actual Closet UI. The same disposable account/process was resized incrementally after recovering from a separate bulk-deletion stall.

| Items | Mutation/automation → visible expected count | Observed RSS KiB |
|---:|---:|---:|
| 0 | 1,250 ms (opening empty Closet) | — |
| 10 | 2,018 ms | 530,608 |
| 50 | 1,848 ms | 499,776 |
| 100 | 2,001 ms | 578,672 |
| 250 | 2,839 ms | 599,312 |
| 500 | 3,928 ms | 536,048 |
| 1,000 | 7,069 ms | 499,792 |

These are single observations including admin process startup, writes, network delivery and automation polling. They are **not cold-launch measurements, percentiles or pure render times**. CPU samples taken during delivery were approximately 16–121%, not steady-state utilization. Raw native measurements (local evidence).

At 1,000 items the earlier UI incorrectly showed 300. The corrected Closet showed 1,000; searching for the oldest Black Cotton tee found it beyond the old 300-document cutoff. Search observation took about 3.06 seconds including automation. An actual swipe advanced the visible rows from items 1000/999 to 996/995 and earlier rows. No measured FPS claim is made. Filtering/search at ten items, navigation to details, Calendar, Wishlist and Insights also worked.

## Node analysis

Fifteen iterations per size measured deterministic analysis, not React Native rendering. Median milliseconds for 0/10/50/100/250/500/1,000: **0.0316 / 1.669 / 31.834 / 29.215 / 30.403 / 33.190 / 46.621**. The 1,000-item p95 was **63.082 ms**. See scale evidence (local evidence). Nonmonotonic results are retained rather than smoothed. Financial benchmark reports cold/warm cache work and synthetic event summarization separately.

## Confirmed changes and before/after evidence

| Change | Before | After | Interpretation |
|---|---|---|---|
| Shared SDK retries | 3 intercepted transmissions on one 503 | 1 | Direct request/cost reduction; not a latency claim |
| Four unindexed styling requests | 24 unnecessary embeddings + 4 generations | 0 embeddings + 4 generations | 24 paid-operation opportunities removed; fixture latency rose from 1.16–1.42 s to 2.42–2.50 s with a cold worker |
| Closet capacity | 300 displayed for 1,000 stored | 1,000 displayed; oldest searchable | Correctness/capacity fix; no matched latency experiment |
| Cache race | delayed disk result overwrote fresh server data | source precedence and unsubscribe guard | Reproduced in tests; no invented render savings |
| Empty manual form | 2 eager draft writes in reproduction | 0; native cancel retained 1,000 items/0 drafts | Fewer unnecessary writes and orphan drafts |
| Laundry batch | 12-item write denied | same 12-item write accepted | Redundant permit reads removed by equivalent rule short-circuiting |

## Native profiling and failure

Bulk-admin replacement of a **1,000-item inventory with zero** while connected caused a Debug JS stall exceeding 60 seconds. A subsequent resize did not settle; app termination/relaunch recovered to the correct empty Closet. Native sampling showed the main thread waiting and the JS thread active. An actual five-second Hermes CPU capture put **403/407 samples** inside Firestore `__PRIVATE_applyDocChanges` / `__PRIVATE_syncEngineEmitNewSnapsAndNotifyLocalStore`; UTF-8 comparison, tree comparison and GC dominated self samples. Sanitized profile (local evidence). Raw Hermes timestamps were inconsistent; they are explicitly not interpreted as microseconds.

This bulk admin operation is larger than the ordinary UI delete path, but it is a release-scale warning. A Firestore/React Native SDK or subscription redesign requires a separate Release reproduction. It was not safe to replace the data layer under feature freeze.

The native leaks tool reported **53 allocations / 4,656 bytes**, with unattributed DefaultMallocZone stacks. Earlier process footprints were roughly 449–534 MiB, peaks 481–645 MiB. This does not prove an app-owned leak or memory safety. ETTrace was unavailable. Release Instruments/physical-device attribution, cold/warm launch, frame-time histograms, long-session cache growth and repeated image decoding remain unverified. Metro cold compilation observations (19.1 s and 34.5 s) were under different load and are not app launch benchmarks.
