> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Inventory performance

## Exact freeze reproduction

With the authenticated synthetic 1,000-item account open in Closet, run `GCLOUD_PROJECT=demo-aura-local FIRESTORE_EMULATOR_HOST=127.0.0.1:18899 AURA_AUDIT_ROOT=[local path] node scripts/resize-engineering-closet.cjs 0` in the private QA clone. Observe the actual native UI and 100 ms heartbeat. The baseline Debug deletion committed in 243 ms but remained stale at 115.6 s; Release committed in 228 ms and still displayed 899 at 63.7 s. These were real SDK/listener stalls, not slow database commits. Baseline binaries/source were preserved before changes.

Hermes attributed 413/418 samples to Firestore `applyDocChanges`/limbo membership and UTF-8 comparison. The narrow Firestore 4.11.0 RN patch performs changed-key checks while preserving full reset/reconnect rebuilds. The differential oracle tests 1,000 transitions and Unicode equality. Patch application to clean original bytes matches installed SHA-256 `[local digest]`.

Application publication coalesces a burst into its latest snapshot, cancels pending publication on unsubscribe, aligns Home/Closet/Profile limits, avoids heavy hidden/incomplete Home derivation, and stops similarity work after the original 20-result output is complete. Sparse nonmatching similarity inputs can still be quadratic; no universal linear-time claim.

## Native size matrix (milliseconds)

|Items|Baseline Debug UI upper bound|Baseline Release UI upper bound|Final Debug callback delivery|Final Release callback delivery|
|---:|---:|---:|---:|---:|
|0|4205|—|4797|3291|
|10|1055|3954|9|27|
|50|2319|3679|71|54|
|100|3269|2082|254|69|
|250|3221|3577|295|293|
|500|5896|3574|595|553|
|1000|5958|4108|1555|798|

Every row's displayed count was independently checked. Baseline UI timings include automation observation latency; final delivery ends at the app's server-snapshot publication. Do not divide these columns to claim a precise speedup. Zero rows differ: final zero is 1,000→0, baseline Debug zero is 100→0, baseline Release zero was prepared before launch. The exact 1,000→0 baseline above is the valid freeze comparison. Baseline Release startup ran while an export was active; its session-wide heartbeat maximum is not an uncontended startup benchmark.

The final matrix's maximum foreground heartbeat gap is 2.770 s Debug and 2.027 s Release. An earlier candidate showed 4.115/2.452 s; one stale-Metro coalescing run and a Debug navigation-miss pass were explicitly discarded. Final offline-only changes were subsequently rebuilt and checked with cold launch/reconnection; they do not alter server bulk-query bounds.

## Completeness and domain behavior

1,000 remains the declared supported wardrobe bound. A1,001st sentinel marks truncation, rather than claiming a partial result is complete; >1,000 production support is not certified. Search found item 63 below the old 300 cutoff, Shoes filtering returned 250, Profile showed 1,000, and original garment IDs were retained through restore. Exact financial arithmetic, owned-reference constraints and hybrid retrieval pass existing domain suites. Fifteen backend samples per size show wardrobe analysis median 40.12 ms at 1,000; this is local Node timing, not mobile frame time.

Bulk deletion still produces 3,003 SDK callbacks and 1,501,500 document visits. Those visits are **not billable Firestore read counts**. The subscriber callback itself is short; SDK view work and downstream rendering still require attention. No loading-screen delay, record omission or architecture replacement was used to hide the freeze.

Evidence: Debug (local evidence), Release (local evidence), baseline profile (local evidence), backend sizes (local evidence).
