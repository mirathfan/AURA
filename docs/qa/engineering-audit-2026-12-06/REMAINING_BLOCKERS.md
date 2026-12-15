> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Remaining blockers — 2026-12-06

## Before external beta

1. Verify a signed Release build on physical iOS devices: launch/restoration, real background removal, long-session memory/frame timing, interrupted upload/save/generation, network loss and 500/1,000-item behavior. Debug simulator evidence is insufficient.
2. In an authorized isolated deployed environment, verify Auth expiry/federated flows, current rules/indexes, deletion/indexing/media scheduler delivery, least-privilege IAM/Secrets, bucket behavior and error monitoring. Local emulators cannot certify these.
3. Set provider/project spending controls and tested kill switches. Per-user limits and request dedupe exist; global hard OpenAI spend control is still missing. Keep polishing, recurring wishlist monitoring and permanent provider-image retention disabled.
4. Resolve the six remaining P2 findings in [DEFECTS](DEFECTS.md), beginning with consistent inventory limits/partial counts and Release reproduction of the bulk-update stall. Define supported limits explicitly before inviting users with larger wardrobes.
5. Approve current privacy/Channel3 disclosures and signed-app declarations; retest consent migration. Review provider-image contractual permission independently of preview availability.
6. Complete the 36 live-model conversation-quality cases in a separately authorized, budgeted evaluation, including named garments, mixed owned/shopping edits and five/seven-day diversity. Deterministic contracts and controlled cards do not close this gap.

## Five largest engineering risks

| Risk | Why it matters | Mitigation |
|---|---|---|
|Release/native performance and recovery gaps |Debug 1000-item bulk stall and unattributed native allocations; successful Vision cutout absent |Physical Release profiling, representative interruption tests and supported inventory contract |
|Cloud control/delivery unverified |Local rules cannot prove IAM, indices, Auth expiry, scheduler/retry behavior or signed identity flows |Isolated deployment rehearsal with deletion/recovery evidence |
|Provider spending growth |Fan-out, indexing backlog, multiple endpoints/accounts; no global hard dollar cap |Global reservations/caps, conservative beta entitlements, dashboards and kill-switch rehearsal |
|Incomplete inventory/history scaling |500 for styling versus 1000 for Closet;300 Profile counts; unbounded remote chat reads |Pagination/completeness and exact statistics; bounded context contracts |
|LiveAI/catalog/legal uncertainty |36 quality turns, live catalog variant/availability, retention rights and current disclosures |Budgeted human-scored evaluation and explicit permissions before feature enablement |

Dependency advisories need maintained compatibility updates and additional reachability checks; none was silently dismissed as safe. Android native/device checks remain unavailable here. No production approval, deployment or invitation is implied by completing the engineering audit.
