# December 2 deletion rollout

Athfan authorized an isolated rehearsal, followed by a compatible production
deployment if it passes, with low costs. This supersedes the earlier pending
approval language for this specific work. External review/invitations remain
out of scope.

## Root cause and release scope

Build 10 calls `deleteClosetItem`; production returned 404 because the function
was absent. The candidate already implements authenticated, owner-scoped,
idempotent item removal and a durable cleanup fence. No replacement native
build is needed to provide that endpoint.

The fresh production inventory contains 52 functions in four source groups.
The 34 November 18 functions contain byte-identical copies of the sixteen
candidate deletion/recovery dependency modules. The eighteen September
functions include legacy account deletion and draft/style-memory maintenance;
they are not certified for the complete account/media cutover.

The focused rollout adds the missing item callable and recovery/finalization
handlers, matching guard rules and additive field indexes. Existing eight
composite indexes, including both 2048-dimensional vector indexes, are retained.
Production's `releaseControl/mediaSafety.cleanupEnabled` is false/missing and
must remain so: wardrobe removal can commit and queue cleanup, but this rollout
does not certify physical image erasure or enable broad historical media GC.
Legacy-worker/upload drain and account/Apple deletion remain beta gates.

## Isolated result

The corrected, fresh deployed rehearsal passed **9/9** checks. It verified
anonymous/cross-owner rejection, actual callable deletion, duplicate requests,
a natural five-minute scheduler sweep with shared-reference preservation, a
real Storage finalization event, a real Firestore create event, scheduled
account resumption with Auth deletion last, and survival of the other account.
Initial upload events were observed before deletion; the scheduled assertion
also required the job to advance its next due time, avoiding attribution of a
Storage retry to the scheduler. Both test accounts were cleaned up.

See [redacted result](evidence/deletion-rehearsal-2026-12-02.json).

## Production result

**Item removal is deployed and the production synthetic smoke passed 7/7.**
The positive request used the Firebase JavaScript client's `httpsCallable`,
matching Build 10's callable path. Negative tests proved unauthenticated and
cross-owner denial and blocked direct client recreation after deletion. The
second synthetic account and shared image survived. This is backend evidence,
not physical-iPhone UI acceptance.

| Function | Active revision |
|---|---|
| `deleteClosetItem` | `deleteclosetitem-00001-goj` |
| `recoverAccountDeletions` | `recoveraccountdeletions-00001-gib` |
| `removeDeletedAccountUpload` | `removedeletedaccountupload-00001-vof` |

The client callable is publicly reachable but requires Firebase authentication
and enforces ownership. The scheduler and event handler remain private.
The five-minute Scheduler job completed its first natural production attempt
at 11:50 UTC (05:50 Chicago) with successful status. The Storage finalizer uses
the CloudEvent signature and retry-enabled delivery.
Firestore rules release `6fef3b10-f3cc-4c62-9b64-41b0426e3446` and Storage release
`7fb557e8-9d0a-4792-aaf9-ae552aae2538` exactly match the checked-in sources.
All fourteen field-index entries are READY; the unindexed permit projection
remains intentional. Pre-activation aggregate inspection found zero due
ingestion jobs, so this rollout did not intentionally restart a paid AI backlog.

The two production synthetic Auth users, user trees and files were removed.
Two minimal completed synthetic account fences remain to reject late event
recreation; they have no due time or personal content. No real wardrobe item
was intentionally deleted in testing. See the [production result](evidence/deletion-production-2026-12-02.json).

Isolated cleanup removed all four functions, the scheduler, event triggers,
source buckets, artifact repository, four dedicated service accounts and their
custom grants. Four synthetic identities across both rehearsal runs were
verified absent, and the pre-existing isolated cleanup switch was restored.
Only the baseline test Storage bucket remains; no Run service or artifact
repository remains in the isolated region. Existing billing/caps were preserved.

## Reproducible runtime

`ops/deletion-runtime` and `scripts/package-deletion-runtime.cjs` reproduce the
nineteen tested package files exactly. The archive SHA-256 is
`f72e029a8f07fd8e01d1c7429cf8f2ef54c0fdf11494fb019aba888e49c71e96`.
Its locked Firebase Functions SDK is 7.4.0, while the main workspace lock is
7.3.2; the production deployment must use the rehearsed archive and lock.

The isolated setup exposed two gcloud-specific configuration requirements:
explicit Firebase project/bucket configuration, and
`FUNCTION_SIGNATURE_TYPE=cloudevent` for event handlers. These are runtime
configuration fixes, not changes to the application handler logic. The first
attempt also left the cleanup switch off. Its partial observations do not
substitute for the fresh pass with the corrected configuration.

## Validation and controls

- December 2 emulator regression: 24 security, 18 account-deletion and 22
  shared-media checks passed (64 total), with no external provider calls.
- Backend lint/build passed. Root lint passed with nine warnings and no errors.
- Exact package reproduction and `git diff --check` passed.
- The locked deletion runtime audit found zero high/critical findings and eight
  moderate transitive dependency findings; no untested dependency updates were
  applied during deployment.
- Live rehearsal evidence and synthetic cleanup results are retained outside
  Git under `../qa-artifacts/beta-2026-12-02/verified-rehearsal`.
- Each new handler uses zero minimum instances, one maximum instance,
  concurrency one, one CPU and 512 MiB. No paid AI providers are included.
- The isolated project's existing Run cap and budget configuration are
  preserved. These do not constitute a hard cap on all cloud services.
- Runtime, event delivery and scheduling use separate identities. Runtime
  Storage access is limited to its own bucket; no new Editor grant is needed.

## Rollback and remaining acceptance

Keep the production media-cleanup switch off. On callable regression, remove
its public invocation binding to stop new requests; preserve already accepted
item fences/jobs. Stop the new scheduler/finalizer if necessary. Do not roll
back to permissive rules or restore deleted item documents over those fences.
The captured pre-rollout rules, function/source inventory and IAM metadata are
outside Git for review, not instructions to discard accepted deletions.

Physical-device discovery found no connected physical iPhone (the connected
devices were simulators). Build 10 installation, actual touch-driven deletion,
sign-in and Apple revocation still need disposable-account device acceptance.
Sentry source maps/alert receipt, support-mailbox receipt, final privacy/export
answers, and the broader backend cutover gates remain unverified. External
beta remains NO-GO until those gates are closed.
