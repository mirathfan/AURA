> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# AURA Phase 10A — December 6, 2026

**Overall: PARTIAL.** The independently reproduced minute-long inventory freeze is resolved in the tested scenario. Five of the original six findings are closed locally; the residual performance portion of R01 remains open. Three additional defects were corrected: upload deadlines, duplicate Home screens, and offline inventory cache replacement. Memory stability and external release readiness are not certified.

## Acceptance verdicts

|Check|Verdict|Evidence and scope|
|---|---|---|
|1. All six remaining findings|**PARTIAL**|R02–R06 pass locally; R01 minute-long freeze resolved, shorter hitches remain.|
|2. Inventory performance|**PARTIAL**|All seven sizes correct; 1,000 items usable, bulk work still takes seconds.|
|3. JavaScript responsiveness|**PARTIAL**|Final measured gaps 2.770 s Debug / 2.027 s Release during the matrix session.|
|4. Memory stability|**PARTIAL**|Long-session footprint growth remains unattributed; confirmed screen retention fixed.|
|5. Conversation scalability|**PASS**|Bounded pages/context; all historical IDs and supported references preserved.|
|6. Firebase listener management|**PASS**|Explore return 9→9 across five cycles; logout releases user listeners.|
|7. Network recovery|**PARTIAL**|Local socket, outage, upload, write and account recovery pass; deployed Auth expiry unverified.|
|8. Data integrity|**PASS**|Local counts, references, retry idempotency, confirmed writes and isolation pass.|
|9. Cost-control enforcement|**PARTIAL**|Local quotas/leases/retry bounds pass; no global hard OpenAI dollar cap.|
|10. iOS Release stability|**PASS**|Local simulator builds, launch, recovery and interaction pass; physical devices excluded.|
|11. Sustained application usage|**PASS**|30.39 instrumented minutes after excluding automation interruption; targeted fixes retested.|
|12. Regression integrity|**PASS**|1,106 Functions, 583 mobile, 242 security/lifecycle checks; builds/exports pass.|
|13. Readiness for Phase 10B|**PARTIAL**|Prepared for a separately authorized, budget-capped evaluation; no live evaluation run.|
|14. Readiness for external TestFlight|**FAIL**|Physical-device, cloud, budget, privacy and live-quality gates remain.|

## Before and after

|Measure|Before|After / qualification|
|---|---|---|
|1,000→0 inventory update|Debug still stale at 115.6 s; Release still 899 items after 63.7 s|Final matrix delivery 4.797 s Debug / 3.291 s Release; confirmed native counts|
|Maximum observed JS interruption|Debug heartbeat absent 76.2 s; recorded gap 39.285 s; Release recorded gap 32.076 s plus missing heartbeat|Final matrix-session maxima 2.770 s Debug / 2.027 s Release; 100 ms sampler, not frame time|
|Closet growth to 1,000|Baseline native UI observed within 5.958 s Debug / 4.108 s Release|Final server-callback delivery 1.555 s / 0.798 s; different timing endpoints, not a speedup ratio|
|Startup|Baseline maxima include startup/bundling; no clean comparable cold-start SLA|Candidate Release JS start→server inventory 3.116 s; observed Home ≤10.339 s; final cold offline cache restores 1,000|
|Peak / settled native footprint|No comparable pristine 30-minute native baseline|Long-run Release 630.0 / 495.2 MiB; later fixed navigation workload 385.4 / 235.4 MiB, different workload|
|Memory growth|Unattributed concern in Phase 9|151.3→495.2 MiB long run; no plateau claimed. Final Release size samples 196.4–217.9 MiB|
|1,000-message first load|1,000 returned, 163.08 ms|100 returned, 65.135 ms in warm Node/emulator client; native page access separately observed|
|Active listeners|Explore cycles 9→11→13|Five corrected cycles stay 9; logout 1 global subscription; tabs plateau after mounting|
|Firestore work|Full chat reads; SDK single-change scan visits 1,000|Per page ≤202 documents across two legacy-type queries; SDK changed-key visits 1. Bulk SDK still emits 3,003 callbacks / 1,501,500 document visits|
|Upstream bounds|Phase 9 retry fix already in baseline; no global spend ceiling|Generation ≤4 model calls/request; indexing ≤8 non-quota attempts/job; fixture traffic only; global spend ceiling still absent|
|Sustained run|Phase 9 short native session|35.67 wall minutes, 30.39 adjusted; subsequent correction-specific repeats|
|Open engineering findings|0 P0, 0 P1, 6 P2 remaining from Phase 9|0 P0, 0 P1, 2 P2 follow-ups: residual R01 hitches and unattributed memory growth; external gates separate|

## Direct answers

The exact 60-second freeze is resolved in both tested builds. AURA handled 1,000 garments with correct counts, search, filtering, references and arithmetic; multi-second bulk hitches remain. Memory has **not** been demonstrated to stabilize over extended use. Conversation reads, visible windows and model context are bounded without deleting history. Interrupted local operations recover safely in the exercised cases, with explicit limits in [NETWORK_RECOVERY](NETWORK_RECOVERY.md). Per-user spending protections are enforceable locally; a global dollar cutoff is not implemented.

Phase 10B can be prepared from this checkout, but executing it needs separately authorized credentials and a hard evaluation budget. External beta remains blocked by [RELEASE_CANDIDATE](RELEASE_CANDIDATE.md).

## Scope and evidence

No production access/configuration changes, paid or live provider requests, deployments, pushes, TestFlight uploads or invitations. Channel3 remains primary; provider-image retention and optional AI polishing remain disabled. Ordinary upload/background removal are preserved; successful physical-device background removal is not newly certified.

All 14 Phase 9 reports and relevant Phase 1–8 evidence were read. The source checkpoint preserves the dirty checkout, branch `fix/toast-date-format`, HEAD `6511a286722cab4ef567b4b490889ff73997a1de`, 669 expanded dirty paths and 1,444 file hashes. Private archive SHA-256: `[local digest]`.

See [REGRESSION](REGRESSION.md), [CHANGED_FILES](CHANGED_FILES.md) and the sanitized evidence (local evidence) directory. Private raw profiles and recoverable checkpoints remain under `[local path]`. **Restoration PASS:** independent receipt (local evidence) confirms 184 Firestore records, 8 stored objects, 2 accounts, 1,071 original QA source files, 123 installed app files and all 654 simulator data files. Auth identity/credentials match; the emulator normalized only `passwordUpdatedAt` and `validSince`. The system clipboard is restored, the app is stopped and all temporary ports are closed. All 34 checked card/canvas/layout files remain byte-identical to the source checkpoint.
