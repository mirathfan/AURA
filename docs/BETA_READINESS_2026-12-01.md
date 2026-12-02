# AURA beta preparation — December 1, 2026

> December 2 follow-up: see [item-deletion rollout](BETA_DELETION_ROLLOUT_2026-12-02.md) for the newly authorized rehearsal and conditional production scope. Earlier pending-approval statements below are historical.

Status: **Build 10 is validated and available to the existing internal tester; external beta NO-GO. Backend/runtime, device and disclosure gates remain open.**

Base source: `6ee3b3dd4dc915651fa9c354788dff13ebc6d1c1`. Preparation branch: `release/beta-2026-12-01`.
This report supersedes older local QA and build-availability assumptions, not historical cloud evidence.

## Work completed

- Refreshed GitHub; the starting main checkout was clean and synchronized.
- Updated dependency locks within existing version ranges, plus targeted overrides. Next.js is locked to 16.4.6 and PostCSS to 8.5.34.
- Upgraded backend OpenAI SDK to 6.49.0 and Sharp to 0.35.6. IMG.LY now resolves the same patched Sharp instance; its Zod 3 dependency is isolated because its declarations and runtime configuration require that API. Modern backend consumers use Zod 4.6.7.
- Kept Expo Router on SDK 54's compatible 6.x range. Pinned React Navigation core 7.14.0 and routers 7.5.3 after newer transitive versions broke the existing warm password-reset integration test. All ten router integration cases pass with the pins.
- Hardened incoming native links against encoded query/fragment delimiters, repeated percent encoding, backslashes and decoded whitespace/control characters. These must never be reflected into a Router URL. Added six regression cases.
- Updated native CocoaPods lock for Expo 54.0.38 and Expo Asset 12.0.14. Expo dependency compatibility check passes.
- Repaired workstation-only executable links and esbuild file permissions. These local installation repairs are not repository changes.
- Confirmed EAS account access. The most recent listed production build is still build 9 from the old source, not this candidate. Later listed builds are simulator builds.
- Confirmed local signing files exist and the provisioning profile includes Sign in with Apple and expires May 12, 2027.
- Confirmed all four public policy/support routes return HTTP 200. The live privacy page lacks the current source's consent disclosure; publishing remains necessary.

## Validation

Completed checks are distinguished from the remaining runtime/account gates.

- Baseline full local runner: client/backend lint, TypeScript and 863 tests passed.
- Baseline isolated emulator integration: indexing recovery, account deletion, consent, security rules, ingestion races and shared media all passed; no production or paid-provider operations.
- Updated website: TypeScript, lint and production build passed.
- Updated backend: compilation and image-processing smoke passed; IMG.LY loads and resolves the patched shared Sharp instance.
- Updated deterministic outfit evaluation: 30 cases, 100% pass rate; not a real-provider evaluation.
- Updated full local runner: all six checks passed. After the link hardening, client TypeScript/lint and all 357 client tests passed; the backend has 512 passing tests (869 total).
- Subsequent link-hardening regression: five encoded-path cases failed before the fix; all 49 navigation tests pass after it, including the existing reset/OAuth tests.
- Updated emulator integration: indexing recovery, account deletion, consent, security rules, ingestion races and shared media all passed with the final dependency set. Providers were mocked.
- Native iOS Release simulator build passed; installed and launched successfully with the final JavaScript bundle. Existing-session Home, Profile and Closet screens rendered and tab navigation worked. This is a limited smoke test, not fresh-user or physical-device certification. The automation tap helper did not trigger navigation; explicit 150 ms touch down/up did.
- Root lockfile dry-run installation and `git diff --check` passed.
- Local evidence is retained outside Git in `/Users/athfan/wardrobe-ai/qa-artifacts/beta-2026-12-01/`.

## Dependency risk remaining

`npm audit --omit=dev` reports zero critical findings across client, backend and website after the changes. Counts include inherited dependency chains, not distinct exploitable issues.

- Client: 12 high and 3 moderate findings. Remaining high findings include malformed-percent decoding in the Router/query-string chain, image-size parsers used by Metro, and schema/tooling dependencies. External native links are length-bounded and normalized, and their query/fragment data is discarded by `src/navigation/incomingLinks.ts`; the new encoded-path guard additionally prevents decoded delimiters/percent sequences from reaching the Router. This reduces the exposed path but is not a universal proof of non-exploitability. A compatible upstream fix or separately tested backport is still needed. Do not force Expo SDK 58 merely to silence audit output.
- Backend: 2 high and 8 moderate findings. IMG.LY still requires Zod 3.25.76, which npm flags for constrained-collection memory exhaustion. Both application call sites pass a fixed small output configuration rather than a user-supplied schema/configuration. This is a scoped exposure assessment, not elimination of the advisory.
- Website: zero high/critical production-dependency findings; 5 moderate findings remain.

## External blockers and ordered continuation

1. Firebase CLI has no authorized accounts. Sign in, refresh the production inventory, and compare functions, rules, indexes, secret metadata, schedules and old-client compatibility with the candidate. No live-state parity is claimed.
2. App Store Connect showed cached build information, but refreshing redirected to login with `authResult=FAILED`. Cached status is not current TestFlight evidence. Sign in and verify app/review information and build availability.
3. Vercel CLI has no saved authentication. Sign in and publish the validated website after verifying its project/production alias. The current source uses `support@getaura.app`; mailbox delivery remains unverified.
4. EAS production lists a Sentry DSN but does not list `SENTRY_ORG`, `SENTRY_PROJECT` or `SENTRY_AUTH_TOKEN`. Configure source-map upload and prove a readable test event plus alert delivery; account-level settings were not inspected.
5. Complete isolated cloud integration with actual trigger/scheduler delivery and real-provider smoke, then the rehearsed backend rollout. Emulator success alone cannot certify production behavior.
6. Build and submit a matching signed candidate only after the source/native and backend compatibility gates pass. Do not distribute the old build 9 as this candidate.
7. Verify physical-iPhone signup, Apple/Google auth, reset links, camera/cutout/upload, consent decline/revoke, styling/edit/save/planning, poor-network recovery and account deletion. Complete current App Privacy/review/export-compliance answers and spend-alert delivery before external invitations.

No deployment, TestFlight upload, external invitation, intentional production user-data edit or billing/IAM change was performed in this preparation pass. The simulator restored an existing signed-in session; normal app reads and telemetry may have occurred.


## Authenticated continuation — December 1

- Firebase and Vercel sign-ins verified. App Store Connect still redirects to the sign-in form after refresh; Apple access remains blocked.
- Refreshed production metadata: 52 live functions, last updated September 1 or November 18. Six candidate exports are absent: `continueAccountDeletion`, `deleteClosetItem`, `getAccountDeletionStatus`, `recoverAccountDeletions`, `removeDeletedAccountUpload`, and `revokeAppleForAccountDeletion`. Neither live ruleset matches the candidate. This supersedes the older 48-function inventory.
- The five-minute indexing recovery schedule now exists and reports a recent attempt. This does not prove the candidate's complete recovery behavior. Only the wardrobeIndexJobs.dueAt collection-group override is present; the other required overrides remain missing.
- Preserved both live 2048-dimensional vector indexes in the active repository manifest. No Firestore index, rule, function, IAM or data mutation was performed.
- Only OPENAI_API_KEY exists in Secret Manager. APPLE_REVOCATION_PRIVATE_KEY remains missing; Apple Team/Key configuration and real revocation testing remain required. Never paste private key material into chat.
- No Cloud Monitoring alert policies were returned. Budget listing returned 403, so budget coverage remains unverified. Firebase project listing returned only the production project; isolated cloud rehearsal is not ready.
- Corrected the local Vercel link from stale project name `website` to existing project `mirathfan-projects/aura`, preserving the same project ID. Published the updated website successfully and verified HTTP 200 for privacy, terms, support and deletion pages. Live privacy now includes consent disclosures. Support mailbox delivery and successful signup persistence remain unverified.
- Pinned website Node to 22.x after the open-ended engine constraint selected Node 26 in Vercel. The final production deployment `dpl_3tWE9TBiCr1Q6kQNcxyLVkLst8Wj` built successfully and is READY on the canonical alias. Retained CLI-generated environment ignore patterns to protect local credentials. Invalid signup requests return HTTP 400 without writing a signup record.
- Root and website lint passed. Raw cloud evidence is retained outside Git in `qa-artifacts/beta-2026-12-01/live-metadata`; it contains metadata, not secret payloads or user document contents. Storage metrics were paginated and are not treated as a complete inventory.

The account/key prerequisites above were subsequently resolved as recorded below. Complete cloud rehearsal and production cutover checks before backend deployment and external distribution. Historical documents describe earlier authorization scopes and are not new approval requirements.


## Apple key configuration completed — December 1

- Authenticated App Store Connect access confirmed. Every listed build, including build 9, is expired. A matching new signed candidate is still needed.
- Apple Developer listed no registered keys. With explicit owner approval, registered `AURA Account Revocation`, key ID `YCQDZ38DK5`, for Sign in with Apple on primary App ID `com.kasat.aura`, team `K26C7529CY`. No additional Apple services were selected.
- Located the downloaded key, restricted its filesystem permissions, and retained a private backup outside the repository. Private material was not printed or committed.
- Created `APPLE_REVOCATION_PRIVATE_KEY` version 1 in production Secret Manager; metadata confirms ENABLED. A private readback/public-key comparison and local signature verification passed without any Apple network request.
- Configured the Team ID, Key ID and client audience in the ignored project-specific functions environment file. This is deployment configuration, not proof of a deployed function or runtime IAM binding. No function was deployed in this step.
- Both Apple revocation Jest suites passed: 12 tests. Real Apple exchange/revocation/re-registration is still untested.
- Direct project reads confirm `aura-rehearsal-20261011` still exists and is ACTIVE, but billing is disabled and no billing account is linked. The Firebase project list alone had not established its absence. Cloud rehearsal cannot execute in that state; no billing or IAM setting was changed.


## Isolated cloud rehearsal — December 1

- Owner authorized re-enabling billing and continuing with low costs. Linked only `aura-rehearsal-20261011` / `1087494190017` to its existing billing account and verified billing enabled. Production was not changed.
- Enabled Budget API only on the rehearsal project and supplied that project as the API quota consumer. This resolved the earlier shared-CLI-consumer 403. The existing $25 all-services alert remains; its early thresholds are preserved. Created and verified a $1/month Cloud Run spend cap (`56289ddc-4fa8-424d-91a1-2c7ddc7ab0f5`, CONFIGURED), scoped only to the rehearsal project and Run service. It does not cap build, artifact, storage, or other service costs.
- Deployed the existing four-file private health canary with dedicated runtime (zero project roles) and builder (`roles/run.builder`), 0 minimum/1 maximum instances, concurrency 1, 1 CPU/512 MiB, 15-second timeout and request-based CPU. No AI calls or user data. The expected Artifact Registry service-agent binding was automatically added; no default Compute Editor role was restored.
- Found a real cloud-only endpoint defect: `/healthz` returned a Google frontend HTML 404 before app dispatch on both generated service URLs. Authenticated `/` reached the handler and returned its plain `Not found` response; anonymous `/` returned 403. Changed the canary and its controller/tests to `/aura-health`. The second build/deployment then passed 20 authenticated health requests and rejected anonymous access with 403. Both builds succeeded. Local canary tests: 37 passed; root lint passed.
- Removed both service revisions by deleting the test service, deleted its artifact repository and both source buckets, removed the builder role and deleted the two dedicated test identities. Disabled soft-delete retention on the newly created managed source bucket before cleanup so test source copies are not retained for seven days. Existing managed service agents remain.
- Added Firebase to the isolated project for the forthcoming application-backend rehearsal. No app database, Auth test users, provider secrets, scheduler or application functions have been provisioned there yet. Billing stays enabled as requested; alerts/cap stay in place. No assertion of final charges: billing reporting is delayed.
- Started signed iOS production build 10 (`49bbcb78-ee79-470d-8c93-c51867b084cc`) from this candidate. EAS incremented app.json and native Info.plist consistently. No TestFlight upload or tester distribution is implied by a build request.

Cloud canary PASS is narrow build/deployment/IAM evidence. Full Firebase event delivery, consent, media/deletion recovery, real-provider and physical-device validation remain outstanding before external beta.

## Live Firebase security checks — December 1

- Provisioned the isolated default Firestore database (nam5), email/password test Auth, and default Firebase Storage bucket (us-central1). Deployed candidate Firestore rules/index definitions and Storage rules. Granted the Firebase Storage service agent the required Firestore rules-check role, scoped to this test project. No provider credentials or application functions were copied or deployed.
- Live Firestore checks passed 9/9: owner access, cross-account and anonymous denial, consent protection, direct deletion denial and internal-job protection. Removed both synthetic Auth users and all three seeded documents.
- Live Storage checks exposed a real overwrite weakness: an owner upload to an existing object path succeeded and changed its generation/content. Added explicit `resource == null` to all five create rules. After propagation, repeated live checks passed 7/7 with bucket versioning disabled: new upload/read succeed; overwrite, direct deletion, anonymous access and cross-account access fail. Removed synthetic users and live/versioned test objects. The bucket has versioning and soft-delete retention disabled; earlier tiny soft-deleted test versions may remain until their original retention expires.
- Added permanent emulator coverage for immutable item, flat-item, profile, outfit and transcription uploads. Invalid-type and oversized tests now use fresh object paths so overwrite denial cannot mask validation bugs. Beta security checks passed 24/24; shared-media checks passed 22/22. Root lint passed with nine existing warnings and no errors.
- Build 10 finished successfully on EAS. Submission `1e04106a-2ce6-4069-adc2-8deae58c3fa9` was scheduled using the existing App Store Connect credential. The free-tier queue subsequently cleared: EAS confirms upload success and App Store Connect now shows the binary as Validated. No paid queue upgrade was purchased. See the verified Build 10 metadata below. No external invitations were sent.
- Production backend and rules remain unchanged. The overwrite fix must ship with the rehearsed backend/rules release. Full application-trigger/scheduler recovery, actual Apple revocation, physical-device flows, monitoring/source maps and final store disclosures remain release gates. Current billing remains enabled only as authorized; the $1 Run cap does not cover all Google Cloud services or establish final incurred charges.

## Overnight continuation: recovery and release acceptance

**Current decision: external beta NO-GO.** Build 10 succeeded; its earlier queued status is superseded by the verified Apple validation/internal availability below. No duplicate submission, paid upgrade, external review or tester invitation was made.

### Recovery evidence

`run-cloud-recovery-smoke.cjs` executes the compiled candidate's real cleanup helpers against **only** `aura-rehearsal-20261011`, using the existing authorized Firebase session. Its temporary credential file is mode 0600 in a mode-0700 temporary directory and is removed after execution. It creates two unique synthetic users and only touches their data. It refuses production targets, missing execution opt-in, emulator overrides and credential overrides before loading credentials.

Actual execution: **8/8 PASS** — concurrent acceptance creates one fence; late privileged writes fail; injected Storage failure persists retry with Auth retained; live lease prevents duplicate cleanup; expired lease recovers under concurrent workers; the final sweep removes late objects before Auth deletion; completed cleanup is idempotent with a minimal tombstone; the other account remains intact. All synthetic users, documents, tombstones and live objects were cleaned up. Only the synthetic job's timestamps were advanced to test the ten-minute settle boundary without waiting or changing production behavior. Four local target/credential guard tests also passed.

This is live database/Auth/Storage evidence with a locally executed worker, **not** evidence of deployed Eventarc or Scheduler delivery. Read-only API inventory confirms Cloud Functions, Eventarc and Cloud Scheduler are not enabled on the rehearsal project. The overnight scope excludes enabling new paid services and broadening IAM. Those restrictions prevent the complete deployed recovery rehearsal; they do not block this narrower test. No billing, IAM, service enablement or production deployment was performed in this continuation.

### App entry and monitoring

Launched the existing Release simulator installation through `com.kasat.aura`; the Home screen rendered normally with the restored session and bottom navigation. This was the previously built simulator candidate, not the signed TestFlight binary and not a fresh provider login. Physical-device inventory lists the paired iPhones as **unavailable**. No OS controls were bypassed and no actual account was deleted.

Sentry regression suite passed **3/3**, including redaction of credentials, user content, identifiers and URLs. This does not establish source-map upload, live event delivery or alert receipt. Build 10's recorded environment includes its Sentry DSN; source-map credentials and a readable symbolicated event remain unverified. Root lint passes with nine warnings and no errors. No application/backend source change or new native build is needed for the new diagnostic scripts.

### Production rollout packet — prepared, not executed

1. Require a specific production rollout scope after the isolated event/scheduler and drain rehearsal passes. Snapshot current 52-function metadata, deployed source/image revisions, Rules versions, indexes, scheduler/trigger settings, secret **version IDs**, and effective IAM. Reconcile against the current 58-export candidate, not historical 57-export documents. Keep private snapshots outside Git. Confirm a tested restore procedure that reapplies current deletion/retirement fences.
2. Rehearse the complete safe set of handlers, including `continueAccountDeletion`, `deleteClosetItem`, `getAccountDeletionStatus`, `recoverAccountDeletions`, `removeDeletedAccountUpload` and `revokeAppleForAccountDeletion`. Bind the Apple secret only where required. Verify existing and new retry/recovery paths, real finalization events, overdue work recovery and unrelated-user isolation. Do not replace provider credentials with test stubs in a production package.
3. Before cutover, prove an invocation/write hold that also covers old revisions, direct URLs, events, retries and in-flight work. Merely pausing a scheduler or setting an AI flag is not a complete hold. Preserve active data references and permanent deletion/media tombstones; install all eight indexes and nine overrides and wait for required readiness.
4. Under the verified hold, deploy the complete compatible handler set and final rules, including immutable uploads. Verify revisions, secret bindings, effective access and actual event delivery. Retire old writers before reopening. Do not open a partially deployed fleet. Keep accepted deletion/recovery work running after reopening.
5. Run bounded synthetic production smoke only under the specific approved rollout scope; record client/backend versions, auth, consent, media and deletion results. Externally distribute only after all acceptance rows below pass.

Rollback is a forward-safe checkpoint after any deletion/consent/media acceptance: keep fences, consent revisions, quotas, leases and accepted cleanup. Stop new AI/retirement if needed while preserving deletion recovery. Do not revert to Build 9, permissive old rules or old writers; do not restore deleted accounts, clear tombstones or reuse retired object paths. A failed partial rollout stays under the hold until the complete safe version is restored. No rollback or restore was executed.

### Physical iPhone and disclosure acceptance

Use an explicitly disposable test account through the **app entry point**, after a compatible backend is deployed and Build 10 is processed. Never delete Athfan's personal account as a test. Record PASS/FAIL, build number, iOS/device, timestamp and redacted evidence for each row:

| Gate | Required observation | Current state |
| --- | --- | --- |
| Install and launch | TestFlight shows 1.0.0 (10); cold launch and session restoration work | Apple validated; existing internal group has access; physical checks not run |
| Apple/Google/email auth | Fresh sign-in, cancel/error recovery and password-reset deep link return to the correct screen | Not verified on physical phone |
| Manual wardrobe | Decline AI sharing; camera/library, local cutout, upload, edit, save and deletion work; no AI dispatch before consent | Physical check pending |
| Consent and styling | Accept current disclosure; generate/edit/save/plan an outfit; revoke; subsequent AI requests/retries are blocked while manual features remain | Physical/provider check pending |
| Poor network | Interrupted upload/relaunch avoids duplicate or missing items; retries respect consent/deletion fences | Physical check pending |
| Apple account deletion | Profile → Account → Delete account; fresh Apple authorization/revocation; status after relaunch; server settles then removes Auth/data; a second session is fenced; later signup is fresh | Real Apple exchange/revocation and device check pending |
| Monitoring | One controlled non-sensitive test error from the candidate yields readable source location/build tags and reaches the intended alert recipient; cleanup/recovery errors are visible | Scrubbing tests pass; delivery/source maps/alerts unverified |
| Public support | Privacy, terms, support and deletion pages open from the app; support@getaura.app can receive and answer a test request | Web HTTP checks passed earlier; mailbox receipt needs owner verification |
| Store privacy/review | Owner confirms data categories/purposes and linkage for account identifiers, wardrobe/photos/audio/chat, preferences and diagnostics against actual enabled features/processors; final minimum age and retention are accurate; review account/instructions prepared | Owner acceptance pending; no answers submitted |
| Export compliance | Confirm the native `ITSAppUsesNonExemptEncryption=false` declaration matches actual use before accepting Apple's compliance answers | Declaration present; owner compliance acceptance pending |

Next owner actions: make a physical iPhone available/unlocked when ready; verify the support mailbox and final age/retention/store disclosures; authorize the narrowly specified missing rehearsal services/IAM if deployed event testing should proceed. Production rollout remains a separate specific approval after the technical gates pass. No passwords or private keys need to be pasted into chat.

## Decision packet: minimum deployed recovery rehearsal (not authorized/executed)

This proposal closes **only the deployed deletion/media-recovery delivery gap**, not the full 58-function release, consent-indexing/provider behavior or production drain/restore gate. All resources below are confined to `aura-rehearsal-20261011` / `1087494190017`; existing billing, $1 Run cap and alerts remain unchanged. No production credentials, Apple key, AI calls, public invoker, real users, emails or external testing.

### Requested resources and permissions

Enable exactly `cloudfunctions.googleapis.com`, `eventarc.googleapis.com`, `cloudscheduler.googleapis.com`. Required Run, Build, Artifact Registry, Pub/Sub, Storage, Firestore, Identity Toolkit, IAM, Logging and Monitoring APIs are already enabled. Stop for review if activation requires any additional API or grants Owner/Editor. No Secret Manager API/secret is needed for these three handlers.

Deploy only `continueAccountDeletion`, `removeDeletedAccountUpload`, `recoverAccountDeletions` from an isolated package retaining the actual candidate handlers. Use Cloud Functions v2 in us-central1, a Firestore document-created Eventarc trigger in nam5 on `accountDeletionJobs/{uid}`, a Storage finalized trigger in us-central1 on the existing test bucket, and one authenticated HTTP Scheduler job in us-central1 every five minutes. Preserve exact-generation deletion and handler retries. Explicitly resolve the scheduled handler's transport and OIDC audience before deploy; inspect the manifest rather than inferring it from the export name. A rehearsal-only configuration wrapper sets all three to minimum 0 / maximum 1 instance, concurrency 1, 1 CPU, 512 MiB, request-based billing, and at most the candidate's 540-second timeout. Wrapper changes do not alter production source or business logic. Missing target IDs or unresolvable manifest fields stop execution.

Proposed dedicated service accounts (all names end in `@aura-rehearsal-20261011.iam.gserviceaccount.com`):

| Identity | Exact proposed grant and resource scope |
| --- | --- |
| `aura-recovery-runtime` | `roles/datastore.user` on this project. Custom project role `auraRecoveryAuth` containing only `firebaseauth.users.get`, `firebaseauth.users.delete`, bound on this project. Custom role `auraRecoveryObjects` containing `storage.buckets.get`, `storage.objects.get`, `storage.objects.list`, `storage.objects.delete`, bound only on bucket `aura-rehearsal-20261011.firebasestorage.app`. No secret access, account creation, IAM mutation or provider credentials. Validate custom-role support at preparation; do not silently substitute a broader role. |
| `aura-recovery-build` | `roles/logging.logWriter` on this project; `roles/storage.objectViewer` on the actual rehearsal source bucket(s), maximum two; `roles/artifactregistry.writer` on the single us-central1 rehearsal repository. Explicit build identity; never restore default Compute Editor. |
| `aura-recovery-events` | `roles/eventarc.eventReceiver` on this project; `roles/run.invoker` only on the two event receiver services. No Auth/Firestore/Storage data role. |
| `aura-recovery-scheduler` | `roles/run.invoker` only on the recovery scheduler target service. No project data role. |
| Existing operator `mirathfan@gmail.com` | Already project Owner; do not expand its grants. Use existing authority to act as the four dedicated identities and manage only the stated resources. No service-account key download. |

Expected additional platform identities/bindings: `service-1087494190017@gcf-admin-robot.iam.gserviceaccount.com` → `roles/cloudfunctions.serviceAgent`; `service-1087494190017@gcp-sa-eventarc.iam.gserviceaccount.com` → `roles/eventarc.serviceAgent`; `service-1087494190017@gcp-sa-cloudscheduler.iam.gserviceaccount.com` → `roles/cloudscheduler.serviceAgent`, each on this project. Grant the Cloud Storage service agent `service-1087494190017@gs-project-accounts.iam.gserviceaccount.com` `roles/pubsub.publisher` on this project only if absent and required for direct Storage events. Preserve existing Run/Build/Artifact Registry/PubSub/Firestore/Firebase service-agent bindings and the Storage-to-Firestore rules role. No new blanket Token Creator grant is proposed; if an effective platform token-minting permission is missing, stop and identify the exact principal/resource instead of broadening access automatically. These standard platform roles carry resource-management authority and are part of the approval, not incidental invisible setup. [Google function IAM](https://docs.cloud.google.com/functions/docs/concepts/iam), [Eventarc identities](https://docs.cloud.google.com/eventarc/standard/docs/functions/roles-permissions), [custom build identity](https://docs.cloud.google.com/functions/docs/building).

Fresh IAM read confirms no rehearsal runtime/build identity currently remains. The preexisting Firebase Admin SDK service agent has SDK-admin and Token Creator grants; this proposal does not reuse or expand that identity.

### Cost envelope, aborts and cleanup

Propose **one attended two-hour window**, at most three sequential builds/deployments (one per handler), no automatic rebuild, at most 20 build-minutes each, and no machine larger than e2-highcpu-8. Build machine/time must be inspectable and enforced/cancelled; do not start an opaque build that cannot satisfy this limit. At current listed default-pool prices, 60 minutes costs $0.36 at e2-standard-2 or $0.936 at e2-highcpu-8 before free allowances. One Scheduler job is roughly $0.003/day before shared free quota; pausing is still billable. Google-source Eventarc Standard events have zero event fee, while Pub/Sub transport remains separately billed. [Build pricing](https://cloud.google.com/build/pricing), [Scheduler pricing](https://cloud.google.com/scheduler/pricing), [Eventarc pricing](https://cloud.google.com/eventarc/pricing).

Working estimate: **$0.50–$2 outside Run**, mainly builds plus short-lived artifacts/logs/storage/database operations; propose a **$5 total operational allowance**, not a hard billing guarantee. Existing $1 Run cap does not cap build, Artifact Registry, Firestore, Storage, Logging, Eventarc/PubSub or Scheduler costs and does not guarantee instantaneous cutoff. No reliance on shared free tiers. Three continuously active 1-CPU services for the full window would exceed normal test usage; resource bounds, elapsed-time shutdown and operator checks are primary controls. Billing data is delayed: stop at $2 newly reported actual cost or $5 estimated exposure, whichever is detected first; do not wait for billing to detect a loop.

Limits: two synthetic Auth users; ≤40 seeded documents; ≤20 objects/1 MiB total; ≤100 triggered deliveries including retries; ≤24 scheduled runs; ≤10,000 reads, 1,000 writes, 3,000 deletes; ≤10 MiB application logs; ≤2 GiB images/source artifacts; ≤100 MiB non-build egress. Native dependency downloads and image storage can exceed these estimates: stop on inability to meet artifact/egress bounds. Review resource counters and job progress every five minutes. Stop new producers immediately for any unexpected principal/API/public binding, cross-user access, repeated identical event (>5 deliveries), no state progress over two scheduler ticks, cleanup >30 minutes after settle, build >20 minutes, object/document/log bounds exceeded or cap activation. Never retry a failed deployment automatically.

On abort, pause the synthetic scheduler and stop test producers; retain the isolated accepted job/fence until the existing guarded local recovery worker finishes cleanup. Do not widen IAM or lift the cap to drain. Then remove the two event triggers and their dedicated transports, Scheduler job (not merely pause), three functions/Run revisions, single image repository and source objects/buckets; remove only this run's grants and four dedicated identities. Keep baseline database/bucket/APIs/billing/budgets and preexisting service agents. Remove only this run's synthetic user records/tombstones after verification. Record any retained logs/soft-deleted artifacts and delayed charges. If normal cleanup cannot run, preserve evidence and identify remaining resources for the owner—do not delete the whole project or clear unrelated work.

### Acceptance evidence to collect

1. Record source hash, resolved three-function manifest, runtime/build identities, IAM diffs, actual bucket/database locations and limits before seeding. Anonymous invocation must return 403; no `allUsers` or `allAuthenticatedUsers` grant.
2. Create an accepted deletion fence via the actual `beginAccountDeletion` helper for synthetic account A. Without invoking `.run`, observe the Firestore-created event ID, target revision and worker progress. Verify A's client read/write/upload fence while account B retains access.
3. Upload a privileged synthetic late object under A and capture its generation. Observe the **real** Storage finalized event and deletion of exactly that generation; B's object remains. Repeated delivery must be idempotent.
4. Seed A's synthetic job with an active crash lease: real scheduled ticks must not steal it. Expire only A's lease, then observe a naturally scheduled OIDC request (not a manual local call), retry/progress, ten-minute settle enforcement and final Auth-last deletion. Capture scheduler attempt time/status, target logs, dueAt/stage transitions and completed tombstone.
5. For one bounded transient failure, use a rehearsal-only fault hook restricted to A and one invocation, with source diff recorded; verify the handler persists retry and a later natural scheduler tick recovers. This fault-injected variant is evidence of recovery behavior, not byte-identical production runtime. Do not simulate failure by broad IAM changes or taking down shared services.
6. Observe two clean subsequent scheduler ticks, zero unexpected pending synthetic work, no provider calls, B preserved, cleanup inventory empty and negative IAM checks. Retain counts/timings/event IDs and redacted results; no tokens or real payloads. A pass permits planning the next full release rehearsal, not automatic production rollout or external beta.

## Store answers and operational preflight — draft for owner review

These are proposed answers based on candidate source, not submitted App Store Connect declarations. Apple's labels include collection by integrated third parties and distinguish identity linkage from tracking; pseudonymous IDs are not automatically anonymous. [Apple privacy details](https://developer.apple.com/app-store/app-privacy-details/).

| Question/category | Draft answer and source evidence |
| --- | --- |
| Does the app collect data? | **Yes.** Firebase stores account, wardrobe, conversation, preference, outfit and usage records; AI and diagnostic processors receive selected data. Do not answer “No data collected.” |
| Name / email / User ID | Collected; linked to user; App Functionality. Auth profile/email/provider UID and user-scoped records. User ID is also used for Analytics in `src/lib/analytics.ts`; select that purpose for identifiers where applicable. |
| Photos or Videos / Audio Data | Collected; linked to user for selected wardrobe/outfit uploads and temporary transcription audio; App Functionality. Photos are used for Product Personalization when AI styling is enabled. Do not describe all image processing as local. |
| Other User Content | Collected and linked: styling chat, preferences, sizes, wardrobe metadata, feedback, saved/planned/worn outfits and user-supplied calendar/context; App Functionality and Product Personalization. AI-assistant chat should be reviewed under Other User Content rather than automatically claiming private person-to-person messaging. |
| Product Interaction | Collected and linked; Analytics and applicable Product Personalization. Launch/AI/wardrobe events persist under `users/{uid}/launchEvents`; saved/worn feedback shapes recommendations. |
| Crash Data / Other Diagnostic Data | Collected; App Functionality and Analytics where used to measure reliability. Conservatively **linked**: Firestore error events contain UID/session ID, and Sentry uses a stable hashed UID. `sendDefaultPii:false` and scrubbing do not make all diagnostics anonymous. Performance Data needs SDK/archive review; tracesSampleRate=0 alone does not prove no startup/hang metrics. |
| Precise Location / Coarse Location | Do **not** attest “approximate only.” `useLocalWeather.ts` and `weatherDaily.ts` interpolate unrounded device latitude/longitude into Open-Meteo requests. Draft Precise Location for App Functionality; review whether coarse data is also retained by processors. Provider log retention/linkage must be confirmed before selecting “not linked.” Balanced accuracy and a rounded local cache key do not round outbound coordinates. |
| Search History / Other Data Types | Review stored shopping queries/product links and backend chat/agent persistence for Search History; style/fit/size attributes may need Other Data Types in addition to Other User Content. Do not mark excluded until the enabled feature and processor mapping is signed off. |
| Tracking | Draft **No** for cross-company advertising tracking: no such use was identified in the inspected flows and native manifest says false. Confirm all SDKs, enabled affiliate links and partner use before final attestation; absence of an ATT prompt is not proof. No targeted-ad purpose is proposed. |
| Financial, contacts, health, address/phone | No collection identified as dedicated features in this reviewed scope; do not infer “none” for arbitrary sensitive information users put in free text/images. Owner should confirm no enabled feature introduces these categories. |

Native `ios/AURA/PrivacyInfo.xcprivacy` currently has an empty `NSPrivacyCollectedDataTypes` array and accessed-API reasons; it is **not a completed data-collection inventory** and cannot substitute for App Store privacy answers. Reconcile the app and embedded SDK manifests/archive privacy report before external release. [Apple manifest guidance](https://developer.apple.com/documentation/technotes/tn3184-adding-data-collection-details-to-your-privacy-manifest). No manifest/native change or replacement build was made in this review.

Proposed disclosure correction for owner review: “If you allow location access, AURA sends the coordinates supplied by your device to Open-Meteo to fetch weather. Coordinates can be precise; permission and device settings affect accuracy. Open-Meteo may retain request logs, including geographical coordinates. AURA also stores account-linked operational events; Sentry receives scrubbed diagnostics with a pseudonymous identifier.” This is a draft, not published copy. Open-Meteo's [terms/privacy notice](https://open-meteo.com/en/terms) explicitly describes possible geographical coordinates in troubleshooting logs. Either correct public/in-app copy and store answers or deliberately reduce outgoing precision and verify a new build; do not represent Build 10 as already changed.

Export draft: the candidate's `ITSAppUsesNonExemptEncryption=false` means **no non-exempt encryption**, not “no encryption.” Observed use includes HTTPS/authentication and standard hashing via Expo Crypto; no proprietary cryptographic protocol was identified. Owner must confirm the complete native/SDK inventory and distribution obligations before retaining the exemption answer. Apple's [export guidance](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations) explains the usual OS-encryption exemption. No export answers or legal attestations were accepted.

Review-information draft: AURA provides a digital wardrobe and optional AI styling. Reviewers can decline AI sharing and manage wardrobe manually, then review/revoke under Profile → Privacy & AI. Account deletion is under Profile → Account → Delete account and uses durable cleanup with a settle interval. Provide a dedicated disposable review account privately only after backend/device verification; never place its password in Git or this report. Minimum age, final retention statements, reviewer contact and support mailbox ownership remain owner decisions. No review account was created or invitation sent.

### Monitoring and support metadata, read-only

Fresh EAS project **production** environment listing contains `EXPO_PUBLIC_SENTRY_DSN`; the account scope contains no Sentry variables. Neither scope lists `SENTRY_ORG`, `SENTRY_PROJECT` or `SENTRY_AUTH_TOKEN`. Local process/config inspection found no Sentry auth variables, `.sentryclirc`, or `ios/sentry.properties`; local `.env` files contain no `SENTRY_*` entries. Only names/presence were reported; no credential values were emitted. A DSN is an ingestion destination, not permission to inspect events or upload source maps. Source maps, alert recipients and readable live events remain unverified; owner needs an authorized Sentry project/session or protected upload credential configuration, not a pasted token.

DNS read-only: `getaura.app` publishes Google's five MX targets; SPF resolves through a delegated include to `_spf.google.com` with `~all`. `_dmarc.getaura.app` returned NXDOMAIN. DKIM selectors were not guessed. These observations establish routing/authentication configuration only; they do **not** prove `support@getaura.app` exists, is monitored or receives messages. Website support is a `mailto:` link; the beta signup API uses Google Sheets/Apps Script, not a support-mailbox delivery test. No email was sent and no DNS setting changed.

### Build 10 and next decisions

Historical observation: the single submission was queued after about 45 minutes. **Resolved:** EAS upload succeeded and App Store Connect validates Build 10, as recorded below. No requeue, duplicate upload or paid upgrade.

Apple receipt/processing, bundle/version/build, internal group access and available metadata are now verified below. Receipt alone does not allow external review/invitations. Installation and tightly limited offline cold-launch checks can precede backend compatibility; physical sign-in/deletion testing still requires the compatible backend and accepted scope. Build 10 points at production and must not be treated as an isolated-backend test client.

Owner-only blockers: approval of the exact three-service/four-identity rehearsal plan and operational cost allowance; protected Sentry access/configuration; actual support-mailbox verification; final privacy/location/age/retention/export declarations; an available unlocked physical iPhone and disposable testing identity; later specific production rollout approval. Technical blockers still include full deployed consent/indexing/provider/drain/restore validation, actual Apple revocation, final runtime IAM/secret binding, source maps/alert delivery, and any necessary disclosure/native corrections. External beta remains **NO-GO**.


## Build 10 verified in App Store Connect — December 1, 2026

The existing EAS submission completed successfully. A read-only refresh of the signed-in App Store Connect session confirmed:

| Field | Observed value |
| --- | --- |
| App / Apple ID | AURA: AI Personal Stylist / `6768546665` |
| Version / build / bundle | `1.0.0` / `10` / `com.kasat.aura` |
| Apple build record | `a9455e7c-c424-49cb-b6c9-d600b61d0a07` |
| Binary state | **Validated** |
| Upload time | December 1, 2026, 2:42 PM Chicago (20:42 UTC) |
| TestFlight list status | **Ready to Submit**, expires in 90 days |
| Access already present | `AURA Internal Testers`, Internal, 1 tester; 0 individual testers |
| Usage at observation | 1 invite shown; installs/sessions/crashes shown as dashes, not evidence of a completed device test |
| Minimum iOS / architecture / family | 17.0 / arm64 / iPhone and iPad |
| Build SDK / platform | `23A339` / `23A339` |
| Symbols / non-exempt encryption | Includes Symbols: Yes; App Uses Non-Exempt Encryption: No |
| Signing | Team `K26C7529CY`, Apple sign-in entitlement present, get-task-allow false, beta-reports-active true |

[Verified Apple build metadata](https://appstoreconnect.apple.com/teams/688ff9c5-dc43-4cfd-8b7d-fc6d71023dec/apps/6768546665/testflight/ios/a9455e7c-c424-49cb-b6c9-d600b61d0a07/metadata). “Ready to Submit” is not external beta review approval. Existing internal access was observed, not created in this continuation. Includes Symbols does not prove Sentry JavaScript source-map upload or readable Sentry events.

The coordinating chat reports authenticated Apple delivery mail at 20:42 UTC and TestFlight installation-ready mail at 20:44 UTC (2:44 PM Chicago), plus non-blocking ITMS-90725 SDK notice for an April 2027 deadline. This continuation independently verified Apple UI metadata and EAS success, not the original mail wording; retain the notice for exact SDK/toolchain requirement review. The observed binary is validated, so the notice has not prevented this internal build's processing. No rebuild/resubmission was started.

### Short internal iPhone checklist: safe now versus gated

**Safe installation check now (owner-assisted, no app/backend data test):**

1. Open TestFlight using the already invited Apple account on an iPhone running iOS 17 or later. Confirm AURA **1.0.0 (10)** and install; record device/iOS, version and installation success. Do not add testers or submit external review. A real user's existing AURA installation/session is not a disposable test environment.
2. Before opening AURA, use a device known to have **no personal AURA session or cached personal data**. Reinstalling alone does not establish that because keychain state may survive. If this cannot be established, stop at installation; do not open the app to inspect the personal account.
3. For the eligible clean/test-only device, turn off both Wi-Fi and cellular data before first launch. Cold-launch through the AURA icon; verify splash/start/login UI renders without crashing. Do not sign in, create an account, grant camera/library/location/calendar access or provide content. Force-quit and repeat once; record pass/fail and a screenshot containing no personal information.
4. If an authenticated screen or personal content appears, close the app immediately and stop. Do not browse or sign out/delete data as a workaround. Keep network disabled for this inspection and close AURA before restoring connectivity. An online restored session can automatically read data or emit telemetry, so it is outside this limited check.

**Still gated:** online Apple/Google/email signup/sign-in and reset links; restored-session/data browsing; photo upload/import/cutout/save/edit; consent acceptance/revocation; AI/search/styling; calendar/location; account/item deletion, Apple revocation and retry/recovery; deliberate crash/alert delivery tests. These require an approved disposable testing identity and compatible deployed backend, plus applicable provider/monitoring authorization. Build 10 targets production; no runtime endpoint switch to the isolated project is assumed. Never use Athfan's personal wardrobe/account for destructive verification.

Record installation and offline cold-launch as separate results, not a functional-beta PASS. No physical installation/launch was performed in this continuation. Owner action when convenient: make an eligible iPhone available and perform only the safe checklist, or report that the available phone contains a personal AURA session so testing stops at installation. All existing rehearsal/IAM/production approvals remain pending; no services, IAM, billing, production code, disclosures, external review or invitations were changed.
