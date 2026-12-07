> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Native iOS validation — December 7, 2026

Controlled native verification is complete within the local-only scope. Simulator **AURA Product Links QA**, iOS 27.2, ran the actual AURA application, existing `handleAsk`, Firebase client and local callables. Model, catalog and embedding transports were controlled fixtures; no real provider credentials or historical paid gateway were used. The private build used the same source architecture/navigation/AuraCard components.

A private command bridge supplied text to the actual handler. Semantic native snapshots, visible screens, history navigation, app termination/relaunch and a real Retry control tap were inspected separately. Native text-entry automation reported success but did not establish a populated input field, so full keyboard composition is **UNVERIFIED**. This limitation is not represented as an end-to-end typing pass.

| Flow | Established result |
|---|---|
| Dinner → three alternatives → option two | Exact displayed second composition selected; no model call for selection. |
| Shoes-only edit → previous shoes | Other four IDs retained; original footwear restored exactly, including accessory state. Array order is not treated as identity. |
| Streetwear | Dinner, temperature and relaxed brief retained while aesthetic changes. |
| Snow / walking | Warmth indexing fixed; final snow message/card explicitly says technical footwear performance is unverified. |
| Negative black-shoe feedback | Tan footwear can replace shoes while black trousers and the coat remain unchanged. |
| Save / reopen / relaunch | Exact selected IDs persisted; reopened chat and post-relaunch jacket edit retain non-jacket IDs. |
| Product search $100 → $80 | Fixture $89 shoes appear under the first strict cap and are absent under the second; discover context survives without an outfit. |
| Return to owned-only | Only owned IDs; no catalog request on the owned-only transition. |
| New chat / A→H→I account switch | No unrelated selected outfit, dinner/weather context or foreign inventory carried into the next chat/account. |
| Deleted selected garment | Existing selection is rejected as unavailable before model generation. |
| Temporary palette override | Actual request retains relaxed fit without inventing dinner; next request restores saved color avoidance. |
| Controlled 503 → Retry | Failure is shown; native Retry succeeds, changes only footwear and replies to the same user turn. |

Primary evidence (local evidence) has 14 independent assertions and 16 successful-path timing observations. Override/retry evidence (local evidence) adds seven assertions. All 56 sanitized observations (local evidence) preserve diagnostic retakes, failures and snapshots; they are not 56 successful user scenarios. Twenty-one local transport records (local evidence) include 20 fixture responses and one deliberate 503.

The original negative-color, product-only routing, warmth-metadata and event-inference failures led to production fixes and regression cases. Private harness failures are separate: CI Metro served stale bundles until restarted; a measurement import prevented Functions startup; a synthetic identity precondition prevented one request; and the palette fixture matched old history rather than the current query. The 70-second bootstrap timeout and early retry attempt remain in the observation record. They were corrected without contacting a provider. An early private `retry-tap.json` refers to that bootstrap incident, not the final controlled-503 Retry proof.

The final phrase aliases/no-op handling and legacy root prose fields were covered by the offline regression after the native session. They are not claimed as additional native observations. The last source change removed redundant tests only and did not change runtime behavior.

## Screenshots

Dinner context retained through aesthetic edit (local evidence)

The dinner screenshot is from A6 before the later warmth-indexing correction; it establishes occasion/UI continuity, not final cold-layer suitability.

Exact saved outfit reopened (local evidence)

Strict shopping cap leaves no eligible fixture product (local evidence)

Deleted selection is rejected (local evidence)

Snow response qualifies unknown footwear properties (local evidence)

Recovered native Retry card (local evidence)

All pictures are authorized fixture illustrations. They establish rendering and metadata flow, not the actual photographed garment, visual fit or live fashion quality.

## Reproduction and restoration

Use a fresh private copy and demo Firebase project with loopback Auth/Firestore/Storage/Functions. Copy the frozen synthetic profiles, compile the current Functions code, and require the local provider interceptor before function module loading. Feed the preserved controlled requests/responses through the local replay server; never read the real `.secret.local` or start the historical paid broker. Invoke the current handler through a private-only bridge, inspect native UI/storage, then restore the checkpoint. The actual private controller/interceptor/server remain at `[local path]`; their hashes and public synthetic payloads are recorded in the evidence. These temporary hooks are not in production source.

The original native binary (123 files), original data (653 files), QA source (1,119 files), clipboard and original emulator export are restored/unchanged. OS container metadata follows the reinstalled container; the container path changed as expected. All 17 checked temporary ports are closed and the original app is stopped. Preservation proof (local evidence) and restoration receipt (local evidence) provide the checks.
