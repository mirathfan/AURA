> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# AURA Phase 9 engineering audit — 2026-12-06

**Audit completed; external TestFlight and public production readiness remain FAIL.** Local engineering validation improved, but signed-device performance, cloud operation, live-model quality and spending controls still need evidence. No production resources were accessed or changed, and no live provider requests, credits or charges were incurred.

The audit confirmed **23 findings: 0 P0, 13 P1, 9 P2 and 1 P3**. **17 were corrected; six P2 findings remain.** Each root cause, reproduction, correction, regression and residual risk appears in [DEFECTS](DEFECTS.md). Dependency advisories and unavailable production checks are tracked separately rather than counted as confirmed product defects.

Final validation: **1,099 Functions tests, 550 mobile tests, 242 local security/lifecycle checks, 213 asserted intelligence checks and 75 financial benchmark cases passed**. The 36 live conversation-quality turns remain explicitly unverified. All three shopping benchmark contracts passed. TypeScript, lint and Functions build passed; lint retains warnings. iOS Debug and Release simulator builds and iOS/Android/web exports passed. Android native/device validation was unavailable. See [REGRESSION](REGRESSION.md) for exact commands, scope, failed intermediate attempts and exclusions.

Actual iOS workflows A–Z were exercised to the extent supported by the local environment, using synthetic users and deterministic provider fixtures. Owned-photo persistence, an editable catalog preview, structured outfit edits, Saved Outfits reopening, calendar planning, money privacy, consent withdrawal and completed account deletion were observed with stored evidence. Successful Vision cutout, physical radio loss, signed Release runtime quality and live provider accuracy remain unverified. See [MOBILE_QA](MOBILE_QA.md).

## Measured changes

| Area | Before | After |
|---|---|---|
| SDK transmissions for one controlled 503 | 3 | 1 |
| Embeddings for four unindexed styling requests | 24 | 0; the same four generation calls remained |
| Closet displaying 1,000 stored items | 300 visible | 1,000 visible; oldest garment searchable |
| Empty form allocation | 2 eager draft writes | 0; native open/cancel retained the existing inventory |
| Bulk laundry update | 12-item batch denied | 12-item batch accepted; full photo-save/security regression retained |

These are request/correctness improvements, not a claim of faster native rendering. Seven native wardrobe sizes were measured; the 1,000-item update took 7.069 seconds including writes and automation. A separate 1,000→0 bulk replacement stalled the Debug JS thread for over 60 seconds and remains a Release investigation. [Performance evidence](PERFORMANCE.md).

## Costs and decisions

Projected monthly operating costs for light / average / heavy activity are approximately **$15.91 / $35.39 / $123.09 at 20 users**, **$39.70 / $146.59 / $635.55 at 100**, and **$349.54 / $1,522.02 / $6,424.86 at 1,000**. These are configurable assumptions using verified public prices, not bills or measured production spend. The complete 10,000/100,000-user model, action costs and sensitivity assumptions are in [API_COSTS](API_COSTS.md).

A controlled 20-person beta is plausible after the release gates; this audit does not yet establish external safety. Support for 100 active users is plausible but not load-certified. At 1,000 users, inventory contracts, indexing throughput, listeners/history and provider spend are the first concerns. Repeated generation and vision would become expensive first. The five largest risks and all twenty independent verdicts are in [RELEASE_READINESS](RELEASE_READINESS.md). Phase 10 may proceed as release hardening and isolated staging validation while feature freeze remains.

## Audit documents

| Document | Purpose |
|---|---|
|[ARCHITECTURE](ARCHITECTURE.md)|Installed stack, execution paths and lifecycle boundaries|
|[DEFECTS](DEFECTS.md)|Confirmed findings, corrections and remaining defects|
|[PERFORMANCE](PERFORMANCE.md)|Native and Node measurements; attribution limits|
|[SECURITY](SECURITY.md)|Ownership, privacy, transport and dependency review|
|[FIREBASE](FIREBASE.md)|Queries, writes, rules, jobs and cleanup|
|[API_COSTS](API_COSTS.md)|Pricing sources and configurable projections|
|[SCALABILITY](SCALABILITY.md)|Bounded load results and projected bottlenecks|
|[RELIABILITY](RELIABILITY.md)|Failure/retry, recovery and unverified scenarios|
|[MOBILE_QA](MOBILE_QA.md)|Actual iOS A–Z observations and screenshots|
|[REGRESSION](REGRESSION.md)|Commands, counts, failures, exclusions and restoration|
|[RELEASE_READINESS](RELEASE_READINESS.md)|Twenty verdicts and direct release answers|
|[REMAINING_BLOCKERS](REMAINING_BLOCKERS.md)|Prioritized manual and production gates|
|[CHANGED_FILES](CHANGED_FILES.md)|Phase 9 changes compared with the private checkpoint|

The original 214 dirty paths were preserved. Branch/HEAD remained unchanged. Original QA source, simulator data and the pre-audit emulator export were restored and verified; temporary services were stopped. The private recovery checkpoint remains outside Git. Aura card/canvas source hashes were unchanged. Restoration evidence (local evidence).
