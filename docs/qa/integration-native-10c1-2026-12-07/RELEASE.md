# Release decision

## Internal Phase 10C.2 scope

The next internal phase can use this integrated candidate, the isolated backend package and the recorded conversations. Keep the internal Luna opt-in confined to the demo emulator. The production default remains Mini. The [$0 offline rehearsal](REHEARSAL.md) can be repeated without a provider credential.

## External TestFlight · FAIL

The evidence does not support inviting external testers. There was no signing, distribution upload, deployment or production configuration change.

| Open gate | Why it matters |
| --- | --- |
| Physical-device Release stability and memory | Both shipping configurations compiled for Simulator. The first stress run uncovered a crash, and the corrected Debug simulator process still reached a high physical footprint. Confirm the corrected behavior, memory pressure and responsiveness on a representative physical device. |
| Live fashion and compatibility quality | The last matched live review scored Luna low at 3.993 for fashion and 3.955 for compatibility against a 4.0 target. The corrected handling of old responses does not establish the quality of fresh generations. [Original model decision](../final-model-selection-10b6-2026-12-07/MODEL_DECISION.md). |
| Isolated cloud operations and privacy | Emulator authorization, ownership, lifecycle, recovery, index manifests and privacy gating passed. Deployed IAM, real index readiness, trigger recovery, privacy enforcement, crash monitoring and rollout controls remain unverified. |
| Spending controls | The local per-user generation limit worked. Production-wide spending and provider-side limits still need independent verification. Follow-up work should also make the daily quota error's retry timing clearer. |
| Outstanding evaluation evidence | The broader offline intelligence audit retained 36 unverified cases. No live model call or external-device session was authorized in this phase. |
| Distribution and image rights | No signed physical-device archive, external TestFlight build or invitations were created. Permanent provider-image retention stays disabled. Real provider images were not written to storage in this rehearsal. AI photo polishing remains disabled. |

The checked-in [10B.6 report](../final-model-selection-10b6-2026-12-07/README.md) and [10C handoff](../internal-10c-2026-12-07/README.md) retain their historical decisions. Use the [10C.1 acceptance report](README.md) for this candidate.
