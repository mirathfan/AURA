# AURA beta preparation — December 1, 2026

Status: **NOT RELEASED — account access and runtime release gates remain open.**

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
- Build 10 finished successfully on EAS. Submission `1e04106a-2ce6-4069-adc2-8deae58c3fa9` was scheduled using the existing App Store Connect credential. EAS confirms it is waiting in the free-tier queue (approximately 89 minutes quoted when enqueued); upload to Apple has not started. No paid queue upgrade was purchased. Apple has not yet shown build 10 in the observed TestFlight list. No external invitations were sent.
- Production backend and rules remain unchanged. The overwrite fix must ship with the rehearsed backend/rules release. Full application-trigger/scheduler recovery, actual Apple revocation, physical-device flows, monitoring/source maps and final store disclosures remain release gates. Current billing remains enabled only as authorized; the $1 Run cap does not cover all Google Cloud services or establish final incurred charges.

## Overnight continuation: recovery and release acceptance

**Current decision: external beta NO-GO.** Build 10 succeeded; its existing submission remains in the EAS free-tier queue (observed again after about 27 minutes). No duplicate submission, paid upgrade, external review or tester invitation was made.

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
| Install and launch | TestFlight shows 1.0.0 (10); cold launch and session restoration work | Submission queued; physical phone unavailable |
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
