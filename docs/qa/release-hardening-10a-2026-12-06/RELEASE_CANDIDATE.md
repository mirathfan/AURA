> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Release candidate decision

**Local candidate: PARTIAL. External TestFlight: FAIL / not approved.** The minute-long freeze is resolved in measured Debug/Release reproduction, and five original findings plus three additional confirmed defects are corrected. Residual multi-second hitches and unattributed long-session memory growth remain. 1,000-item data integrity and bounded conversations pass the exercised local scenarios.

## Before external beta

1. Profile a signed physical iOS Release build on representative devices: final 30-minute memory plateau, frame/startup budgets, 1,000-item interaction, real background removal and interrupted upload/save/generation. Resolve unacceptable hitches or memory growth with attributable evidence.
2. Authorize an isolated deployed backend rehearsal: Auth expiry/federated sign-in, rules/indexes, IAM/Secrets, deletion/index/media schedulers and retries, Storage behavior and monitoring. Emulator acceptance of expired JWTs cannot validate production authentication.
3. Implement/verify global provider reservations and hard spending limits, conservative 20-tester entitlements and kill switches. Per-user quotas and billing alerts do not enforce a project dollar ceiling.
4. Complete the 36 separately authorized, budget-capped live conversation-quality cases and current catalog identity/availability checks. Synthetic cards and benchmarks do not certify fashion reasoning.
5. Approve privacy/provider disclosures and signed-app declarations; resolve provider-image retention permission before enabling it. Keep polishing and recurring wishlist monitoring disabled until separately budgeted and verified.
6. Review dependency advisories and signed native build warnings with reachability/compatibility evidence; Android native/device validation remains outstanding where relevant.

## Phase 10B

The repository and bounded evaluation harness are prepared for Phase 10B. Readiness is **PARTIAL** until an isolated credential set and hard run budget are authorized. The remaining memory/physical/cloud gates must stay visible even if controlled quality evaluation proceeds independently. No live call, deployment or invitation is authorized by this Phase 10A report.

## Restoration and handoff

The original QA source, installed binary, simulator data, system clipboard and emulator state are independently restored. All temporary ports are closed and the app remains stopped, matching the initial service state. The restoration receipt (local evidence) records exact counts and the two normalized Auth bookkeeping fields; raw checkpoint material remains private. Work remains in the original dirty checkout for review. See [acceptance verdicts](README.md) and [remaining findings](REMAINING_FINDINGS.md).
