# AURA Phase 10C internal rehearsal

December 7, 2026 · **Local checks passed. Phase 10C remains partial. External beta remains on hold.**

The published source was `b079b660e317083e3c6fca8b17a20049460d21e1` on the integration branch for [draft PR #11](https://github.com/mirathfan/AURA/pull/11). The isolated branch `internal/phase-10c-luna` contains the changes below. The last code commit tested here was `f4ee03a67788663f53c1607e55e296f6e2a2b881`. A separate documentation commit carries this report. Applying the patches on another base will give them new IDs.

The three Mac-only Phase 10B.6 commits (`2b4da61`, `4b1a37f`, `c0f0269`) were unavailable in the published history. Their exact response envelopes, garment lists and screenshots were unavailable for replay here. The two reported problems have synthetic regression coverage. Confirm them against the original recordings and the iOS app on the Mac before closing them.

## Candidate and boundary

The demo profile uses `gpt-6-luna`, low reasoning effort, the default service tier and `store=false`. One or two requested looks use a 3,072-token output ceiling. Three or more use 4,096. Both initial and repair requests keep the same schema, validators and profile. Server-side opt-in requires `AURA_INTERNAL_STYLIST=luna-low`, `FUNCTIONS_EMULATOR=true` and `GCLOUD_PROJECT=demo-aura-beta`. Other project indicators must agree. Missing fixtures cannot fall through to OpenAI, Channel3 or SerpApi via the shared consent transport. The entry point below sets its own child environment and processes only frozen synthetic data.

With the opt-in absent, the default model remains `gpt-5.4-mini` and existing model overrides remain intact. Production configuration was never inspected or changed. No credentials, live provider requests, paid retries, cloud writes, deployment, GitHub publication or distribution were needed. Incremental provider spend was **$0.00**. The earlier comparison budget was left alone.

## What changed

| Area | Changed files and behavior |
| --- | --- |
| Internal requests | `functions/src/ai/wardrobeIntelligence/config.ts` and `outfitGeneration.ts` select the QA profile. `functions/src/shared/aiConsent.ts` denies live transport during rehearsal. Tests cover project mismatch, malformed config, defaults, overrides, caps and repair. |
| Occasion | `shared/auraOccasions.ts` recognizes the daytime exhibition and its transition to evening. Two synthetic labels delivered the intended blouse, skirt and flats without repair. An office-to-dinner label failed for the same brief. |
| Shoe edits | `agentResponse.ts` recovers a filtered replacement name only when a single edit has one old and one new pair and identical remaining garment IDs. The note also passes grounding. Existing shorter descriptions remain intact. |
| Regression tests | The three wardrobe suites for generation, compound occasions and agent responses, plus `functions/src/shared/aiConsent.test.ts`, add 17 tests. `scripts/check-internal-10c.cjs` runs the frozen request and rendering controls. |
| Isolated packaging | `scripts/prepare-cloud-rehearsal.cjs` copies the current index manifest and seven explicitly allowed shopping dependencies. `scripts/test-cloud-rehearsal-preparation.cjs` checks the hash and compiles outside the app. `src/types/ClothingItem.ts` imports Timestamp as a type. `functions/tsconfig.json` resolves that type via `functions/src/shared/firestoreTypes.ts` and the installed Admin SDK. |

## Results and limits

| Validation | Result |
| --- | --- |
| Client | 86 suites, 750 tests. TypeScript passed. Lint reported 23 warnings and zero errors. |
| Functions | 72 suites, 1,235 tests, including 75 financial benchmark cases. TypeScript and build passed. Lint reported 117 warnings and zero errors. |
| Internal check | 12 frozen prompt and schema hashes matched. Both local gates returned their expected reply without generation. Three occasion controls and one filtered footwear edit passed. |
| Historical replay | All 92 pipeline records matched the published 10B.5 JSON byte for byte. Of 76 recorded generations, 75 delivered cards and one still requested repair. All four office-to-dinner proposals passed and all four shopping refusals avoided generation. Eight additional public-route controls passed. |
| Offline intelligence | 30/30 agent cases and 213 deterministic assertions passed. The original 36 missing histories remain unverified. |
| Local security and lifecycle | 178 checks across nine suites using demo Firebase emulators, plus 38 wishlist and 38 financial checks using a local HTTP host for the exported callable handlers. |
| Rehearsal safeguards | 45 offline checks passed with no skips. The clean manifest has 285 verified files, 13 composite indexes and 10 field overrides. The standalone Functions build emitted the same 204 JavaScript files with matching hashes as the checkout. Four exported handlers loaded with network access blocked. |

The Firebase CLI worker could not bind its Unix socket on this Linux host. The fallback used the real compiled wishlist, wishlist-device and financial handlers over loopback, emulated Auth records for the suites' synthetic accounts, and emulated Firestore. The first fallback lacked synthetic accounts, then lacked the device route. Both were corrected before the final 76 checks. These results cover the handler logic and local rules. The stock Functions worker and cloud routing still require verification.

An initial shoe fallback repeated already-described footwear in four archived replies. The corrected replay is identical to the baseline, with SHA-256 `135d1a36af3aadbdfd68c5d4ec91a194e49c46ef32005d856f339aeba6101603`. The standalone build first exposed missing shopping sources. The corrected package uses the same installed Functions dependencies, copied in isolation with no mobile installation. The packaging-only type change left all 203 previously emitted JavaScript files byte-identical and added one type module. The index manifest hash is `4f86a399090ce984adbb41c82d182c96ad60eb8dc0075e11468e7580392cc617`. Packaging remains marked `PREPARED_NOT_AUTHORIZED`.

## Reproduce offline

Use Node 22 with the repository's client and Functions dependencies installed. Run from the candidate root. The internal check needs no API key. Keep the profile out of production environment files.

```sh
npm --prefix functions run build
node scripts/check-internal-10c.cjs
node scripts/check-beta-local.cjs
npm run lint
npm --prefix functions run lint
node --test scripts/test-cloud-rehearsal-preparation.cjs scripts/test-cloud-recovery-guards.cjs scripts/test-health-canary.cjs
qa=$(mktemp -d)
node scripts/prepare-cloud-rehearsal.cjs aura-rehearsal-10c "$qa/package"
node scripts/audit-aura-intelligence.cjs --set development --output "$qa/intelligence.json"
node scripts/benchmark-wardrobe-financial.cjs > "$qa/financial.json"
root=$PWD
(
  export AURA_INTERNAL_STYLIST=luna-low FUNCTIONS_EMULATOR=true GCLOUD_PROJECT=demo-aura-beta
  python3 scripts/application-intelligence-10b5/replay.py "$qa/replay.json"
  python3 scripts/application-intelligence-10b5/verify.py --replayed "$qa/replay.json"
  python3 scripts/application-intelligence-10b5/public_controls.py "$qa/controls.json"
  cd "$qa" && node "$root/functions/scripts/runAuraEvalGate.cjs"
)
```

The nine demo suites ran sequentially under `firebase emulators:exec --project demo-aura-beta --config firebase.beta-test.json --only auth,firestore,storage`. Their counts were beta 24, shopping ownership 11, wardrobe save 34, AI consent 12, media safety 22, account deletion 18, photo ingestion races 23, indexing recovery 22 and chat session isolation 12. The separate callable checks used fixture rights only. The replay verifier also reads historical native evidence. No fresh native run occurred.

## Mac integration and next gates

Save the attached mailbox in Downloads. Run this in the Mac checkout to preserve the unpublished history on its original branch. The guards stop if that checkout has changed since the supplied 10B.6 report.

```sh
(
  set -e
  cd /Users/athfan/.codex/worktrees/10b4/closet
  test -z "$(git status --porcelain)"
  test "$(git rev-parse HEAD)" = "$(git rev-parse --verify 'c0f0269^{commit}')"
  for rev in b079b66 2b4da61 4b1a37f; do git merge-base --is-ancestor "$rev" HEAD; done
  git switch -c internal/phase-10c-on-10b6
  git am -3 "$HOME/Downloads/AURA-Phase-10C.patch"
)
```

Rerun the offline commands there, then use the original 10B.6 recordings to compare final cards, persisted IDs and rendered chat introductions. Keep the existing draft PR and production Mini settings unchanged.

The latest supplied live scores remain 3.993 for fashion and 3.955 for compatibility, both below 4.0. No new live quality, latency or cost measurements were made. Isolated cloud IAM, rules, indexes, trigger recovery, operating limits, a production-wide spending ceiling, crash monitoring, signed native builds, physical-device sessions and external distribution remain open. Keep the feature freeze, existing AuraCard geometry, disabled photo polishing and provider image retention controls in place.
