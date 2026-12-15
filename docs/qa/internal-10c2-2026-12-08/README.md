# AURA Phase 10C.2 · December 8, 2026

**Internal recorded-fixture rehearsal passed. External TestFlight stays on hold.**

The candidate starts at [the published 10C.1 commit](https://github.com/mirathfan/AURA/commit/c01f7ffdb2009e819d14f979498649c5d4efaef3). The three application fixes and the rehearsal were committed separately in an isolated Linux worktree. [PR #11](https://github.com/mirathfan/AURA/pull/11) was still open, draft and unmerged at that source commit when checked. No push, deployment, signed build, TestFlight upload or invitation occurred. Live provider requests and additional API spending were both zero.

## What changed

| Area | Prior behavior | Result |
| --- | --- | --- |
| Quota recovery | Chat could tell someone who had exhausted their daily allowance to try again in a moment. | The callable identifies the last exhausted window to reopen and returns its reset time. Chat shows a local date and time for a daily reset or seconds for a short wait. The caps remain six per minute and 40 per day for chat. |
| Consent and maintenance | A generic chat fallback could obscure the reason for a refusal. | Chat and common error handling share an allowlist of safe notices. Invalid reset data falls back to general advice. Raw diagnostics stay out of the notice. |
| Automatic styling | Explicit generation worked. Automatic mode returned no cards for the archived office-to-dinner and exhibition-to-evening requests. | Both routes delivered the original ordered garment IDs and occasion for each brief. Separate tests cover a bare itinerary, a reminder and a negative instruction. |

No model, rate cap, shopping permission, wardrobe schema, Firestore rule or AuraCard layout was changed. The internal request used `gpt-6-luna` with low effort, default tier, `store=false` and the existing schema. Production Mini, image retention restrictions and disabled AI photo polishing were left unchanged.

## What the evidence establishes

The [rehearsal](../../../scripts/internal-10c2/rehearse.cjs) checked the independently compiled package against the checkout. All 285 manifest files and 204 emitted JavaScript files matched. A loopback HTTP server hosted the exported Firebase callable. Two fresh Auth emulator tokens, separate synthetic inventories and the Firestore emulator exercised ownership and concurrency. Only the model SDK constructor was replaced in the rehearsal process. It checked the request configuration and eligible candidates before returning a hash-verified recording. The ordinary provider path rejected a missing fixture.

All **17 checks** passed, including missing authentication, consent revocation and renewal, stale consent, maintenance and recovery, both quota boundaries, denial of client writes to the controls, quota isolation and a pending account deletion. The quota cases seeded counters at the limits. Seven successful fixture invocations reused two archived responses, one from Luna low and one from Sol medium. All 29 garment documents matched their originals. [Sanitized receipt](evidence.json)

In a separate Node spot check, a midnight UTC daily reset appeared at 6 PM in Chicago in December and 7 PM in June, 5:30 AM in Kolkata and midnight in UTC. The harness also refused a different project, an incorrect emulator port and a supplied API key placeholder before it started any service.

The broader five-proposal replay covered both exhibition recordings, the footwear change, office-to-dinner and wet-weather walking. All five passed without repair. The frozen request check passed 12 request bodies, two local gates, three occasion controls and one footwear edit.

## Historical comparison

A fresh build of `c01f7ff` and this candidate produced byte-identical JSON across **92 cases**. Both returned cards for 75 of 76 recorded generations. The Mini T7 cold-weather response still requested repair. The rehearsal supplied no second generation. All four office-to-dinner cases delivered, and all four shopping refusals took zero generation attempts.

The strict Phase 10B.5 verifier reported a mismatch. Its snapshot predates [ordered undo](https://github.com/mirathfan/AURA/commit/0c7b70d29c2a72b7b9f7872501357be353c07286). Only the order of items in three T5 responses differed from that snapshot. The garment sets and text were identical, and all four T5 results restored T3's exact order. The historical verifier and expected data remain unchanged. The SHA-256 for both current replays is `83a86f9993d765cfced42bcf56984cc8520ccf716aea1a7ad498f4065dd42f5b`.

## Regression

| Check | Result |
| --- | --- |
| Mobile and Functions | 772 tests in 87 mobile suites and 1,243 tests in 72 Functions suites. Both TypeScript checks and both Functions builds passed. |
| Lint | No errors. 23 client warnings and 117 backend warnings. |
| Security and lifecycle | 178 Auth, Firestore and Storage emulator checks plus 76 wishlist and financial checks against the packaged callables. |
| Financial and agent evaluation | 75 financial cases within Functions and 30 agent evaluation cases passed. |
| Operational guards | 45 offline preparation, recovery and canary tests and three budget-policy tests passed. |
| Additional offline checks | Wardrobe and financial benchmarks, three shopping evaluations, the intelligence evaluation and eight Firestore and local gate tests passed. |
| Intelligence audit | 213 passed, zero failed, 36 historical cases still unverified. |

The Linux sandbox denied the Firebase Functions worker's Unix socket. The 76 callable checks used a loopback Express host, fixture users in Auth and the actual packaged Firebase handlers. The 17 new checks used the same hosting approach with real emulator sign-ups. This leaves stock worker startup, cloud IAM, App Check enforcement and deployed triggers unverified. A repeat wishlist run overlapped a local rebuild and could not load the compiled module. Both 38-case suites passed after compilation completed.

## Reproduce locally

Use Node 22, the repository's pinned dependencies, Java 21 and Firebase CLI 15.13.0. Run from a clean checkout with no provider or cloud credentials in the shell. The directory name passed to the preparation script is an offline package label. The only runtime project is `demo-aura-beta`. Use fresh emulators without import or export.

```sh
set -eu
qa=$(mktemp -d)
npm --prefix functions run build
node scripts/check-beta-local.cjs
node scripts/check-internal-10c.cjs
node scripts/internal-10c1/verify-recordings.cjs
node scripts/prepare-cloud-rehearsal.cjs aura-rehearsal-10c2 "$qa/package"
npm --prefix "$qa/package/functions" ci
npm --prefix "$qa/package/functions" run build
firebase emulators:exec --project demo-aura-beta --config firebase.beta-test.json \
  --only auth,firestore "node scripts/internal-10c2/rehearse.cjs '$qa/package'"
node --test scripts/test-cloud-rehearsal-preparation.cjs \
  scripts/test-cloud-recovery-guards.cjs scripts/test-health-canary.cjs
node scripts/audit-aura-intelligence.cjs --set development --output "$qa/audit.json"
PYTHONDONTWRITEBYTECODE=1 python3 scripts/final-model-selection-10b6/test_budget.py
(
  export AURA_INTERNAL_STYLIST=luna-low FUNCTIONS_EMULATOR=true GCLOUD_PROJECT=demo-aura-beta
  python3 scripts/application-intelligence-10b5/replay.py "$qa/replay.json"
  shasum -a 256 "$qa/replay.json"
)
```

## Handoff

Apply the mailbox patch to a clean branch based on the exact published commit. Git will recreate the five commits with local committer metadata.

```sh
git switch -c internal/phase-10c2-fixtures c01f7ffdb2009e819d14f979498649c5d4efaef3
git am -3 "$HOME/Downloads/AURA-Phase-10C2.patch"
```

The next useful check is a Release build on a physical iPhone. Exercise these notices through the actual text field and Send button, repeat both briefs and stress account switching between small and 1,001-item wardrobes. Measure memory pressure, responsiveness and recovery across backgrounding. No iOS build, Simulator session or physical-device run was performed for this patch.

The [10C.1 release gates](../integration-native-10c1-2026-12-07/RELEASE.md) remain open. Isolated cloud recovery, privacy enforcement, monitoring, global spending controls and distribution need separate evidence. Recorded outputs cannot raise the last live fashion and compatibility scores of 3.993 and 3.955 to the 4.0 threshold or resolve the 36 missing histories.
