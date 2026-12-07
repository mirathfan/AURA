> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Memory profile

**PARTIAL: a stable long-session plateau has not been proven.** Native `vmmap`, simulator memgraphs/leaks, process RSS and foreground heartbeat were available. Raw memgraphs remain private; summaries and size samples are in evidence.

|Measurement|Observed|
|---|---|
|Long-run Release start|151.3 MiB physical footprint, 210.6 MiB peak;5 unattributed leak blocks/128 bytes|
|Long-run Release end|495.2 MiB footprint, 630.0 MiB peak;55 unattributed blocks/1,728 bytes|
|Malloc nodes / payload|146,410 /35,765 KiB →387,706 /77,149 KiB|
|Later corrected-navigation workload|235.4 MiB settled, 385.4 MiB peak; not the same workload as the long run|
|Final Release Closet 0/100/500/1,000|196.4/213.4/217.9/217.5 MiB; session peak 244.7 MiB|
|Final Debug Closet 0/100/500/1,000|491.0/523.9/528.7/528.5 MiB; session peak 534.7 MiB|

The long run included Home, Closet, image/detail viewing, long history paging, fixture generation/editing, shopping images, repeated navigation, account transitions and foreground/background cycles. The sampled RSS peak was 597.44 MiB. Compression and concurrent host builds make falling RSS insufficient evidence that retained allocations were released. Memory tools themselves can raise the footprint.

The confirmed navigation defect retained prior Home components and listeners. After correction, five identical Explore cycles retain one Home and 9 subscriptions. Hydration history tokens are now scope-bounded rather than an ever-growing Set; in-flight history requests are bounded to 16, active visible messages≤200, historical page≤100 and combined model context≤400. Subscriptions and pending publication timers are cleaned up on account change/unmount. These fixes address demonstrated retention; they do not explain every native allocation.

Image decoding/caches, native processing allocations and unattributed 32-byte malloc chains remain leads, not proven application-owned leaks. No large-base 64 or duplicate-image-buffer leak was independently attributed. Production photo processing and physical-device memory pressure remain unverified. Do not claim that 1,728 bytes explains 344 MiB of growth or dismiss unknown blocks as harmless.

Reproduce `vmmap -summary <native-pid>` at each workload checkpoint; use the iOS memgraph skill capture and `leaks --list`, `--groupByType`, `--traceTree` on the preserved graph. See start (local evidence), end (local evidence), and fixed-navigation footprint (local evidence). Before external beta, repeat a representative post-fix 30-minute workload on signed physical Release builds and agree device-specific memory/frame budgets.
