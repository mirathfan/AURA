> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Regression validation — 2026-12-06

## Independently repeated baseline and final results

| Check | Baseline | Final result |
|---|---:|---|
| Functions Jest |1,076 / 62 suites|**1,099 / 64 suites PASS**|
| Mobile Jest |490 / 74 suites|**550 / 80 suites PASS**|
| Original authenticated security groups |145|**145 PASS**: beta 24, shopping ownership 11, wardrobe save 34, wishlist 38, financial 38|
| Expanded lifecycle/security groups |Not part of the reported 145|**97 PASS**: consent 12, media 22, account deletion 18, photo-ingestion races 23, indexing 22|
| Intelligence benchmark |213 asserted, 36 unverified|**213 PASS, 0 failures; 36 remain unverified**|
| Financial benchmark |75|**75 PASS**|
| Shopping benchmark scripts |Three contract disagreements investigated|**All three PASS**, with explicit reconciliation below|
| AURA evaluation gate |Separate deterministic evaluation|**30/30 PASS**, 8 standard + 22 hard; no live-model quality claim|
| Root TypeScript / Functions build |Passed|PASS|
| Root lint |Passed with warnings|0 errors, 22 warnings|
| Functions lint |Passed with warnings|0 errors, 113 warnings|
| Exports |Local only|iOS, Android and web PASS|
| Native builds |Local simulator only|Debug PASS; Release PASS, 520.949 s, zero errors, 4,410 native/dependency warnings|

The counts overlap in exercised behavior and must not be added into one claimed coverage percentage. The final Jest runs took 27.237 s (Functions) and 21.607 s (mobile). The intelligence profile/spec hashes remained `[local digest]` / `[local digest]`; see the raw artifact for canonical values if transcribing. No fixtures were called live.

The original baseline, final benchmark, separate suite JSON and build result are retained under `evidence/`. Raw command logs and private runtime checkpoints remain under `[local path]`; they are not publishable artifacts.

## Commands actually run

From the repository root, unless noted:

```sh
npx tsc --noEmit
npm run lint
npm test -- --runInBand
npm --prefix functions run lint
npm --prefix functions run build
npm --prefix functions test -- --runInBand
node scripts/aura-intelligence-eval.cjs
node scripts/shopping-recommendation-scoring-eval.cjs
node scripts/shopping-wardrobe-gaps-eval.cjs
node scripts/personalized-shopping-recommendations-eval.cjs
node scripts/benchmark-wardrobe.cjs
node scripts/benchmark-wardrobe-financial.cjs
node scripts/test-check-beta-local.cjs
node scripts/test-cloud-recovery-guards.cjs
node scripts/test-health-canary.cjs
node scripts/test-cloud-rehearsal-preparation.cjs
node functions/scripts/runAuraEvalGate.cjs
npx expo export --platform all --output-dir [local path]
```

The native Debug and Release builds used XcodeBuildMCP with `ios/AURA.xcworkspace`, scheme AURA and the selected iOS 27.2 simulator. Release used `CODE_SIGNING_ALLOWED=NO`; the built Release app was not launched against production configuration. XcodeBuildMCP timed out at 300 seconds, but the underlying build continued: the activity log reports **Build succeeded**, zero errors and a complete app executable. Native Release evidence (local evidence). Android SDK/device tooling was absent, so a JS export is the extent of Android validation.

## Emulator reproduction

Use isolated local demo projects. Never point these commands at a real project. Start the beta Auth/Firestore/Storage emulators with the repository's `firebase.beta-test.json`, then run the scripts below with `GCLOUD_PROJECT=demo-aura-beta`, `GOOGLE_CLOUD_PROJECT=demo-aura-beta`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8089`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9098`, `FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9198` and `FUNCTIONS_EMULATOR=true`.

```sh
node scripts/test-beta-security.cjs
node scripts/test-shopping-ownership-security.cjs
node scripts/test-wardrobe-save-security.cjs
node scripts/test-ai-consent.cjs
node scripts/test-media-safety.cjs
node scripts/test-account-deletion.cjs
node scripts/test-photo-ingestion-race.cjs
node scripts/test-indexing-recovery.cjs
```

The indexing script may take more than 180 seconds on a busy build host; the complete final run passed all 22 checks. Its 100-job recovery burst made 100 mocked provider calls in 11 logical sweeps over 1,459 simulated minutes, largest sweep 40. Two 25-item users respected isolation and the global four-slot bound. This is logical recovery evidence, not 1,459 minutes of real elapsed load.

The wishlist and financial suites ran against the isolated primary demo Functions emulator: project `demo-aura-local`, Firestore `127.0.0.1:18899`, Auth `127.0.0.1:19298`, Storage `127.0.0.1:19709`; set `WISHLIST_FUNCTIONS_HOST=127.0.0.1:15811` or `FINANCIAL_FUNCTIONS_HOST=127.0.0.1:15811` respectively.

```sh
node scripts/test-wishlist-security.cjs
node scripts/test-wardrobe-financial-security.cjs
```

For bounded engineering runs, use the same primary emulator addresses and the offline provider fixture (local evidence) in the Functions process. Keep synthetic account credentials in the private audit directory. Run one emulator suite at a time: Storage emulator instances can share temporary blob paths.

```sh
node scripts/seed-engineering-emulator.cjs [local path]
node scripts/benchmark-engineering-scale.cjs
node scripts/load-engineering-emulator.cjs
node scripts/load-engineering-generation.cjs
node scripts/test-engineering-write-race.cjs
node scripts/test-engineering-failures.cjs
node scripts/resize-engineering-closet.cjs 1000
node scripts/audit-engineering-inventory.cjs [local path]
node scripts/engineering-cost-model.cjs docs/qa/engineering-audit-2026-12-06/evidence/cost-inputs.json
```

The scale/resize scripts accept only the listed synthetic sizes and demo hosts. The failure harness has a 50-request ceiling and recorded seven actual requests, including the direct expired-JWT check. Restore the original emulator export and simulator data after each destructive synthetic run.

## Contract reconciliation and failed attempts

The three shopping scripts were traced against current behavior: provider identity/variant deduplication, verified ranking and incomplete-inventory suppression. Reusable offline boundaries replaced live-capable benchmark assumptions; expectations were reconciled to the documented contract with positive/negative cases. Ranking was not rewritten to satisfy an old expected order. The legacy media test now seeds a historical wear date through Admin and separately asserts that client creation of that server-owned date is denied.

The expanded 12-item laundry test reproduced the dependent-read limit. An initial rule reorder fixed that case but made a 36-field photo save exceed Firestore's 1,000-expression limit. Those intermediate versions were rejected. The final change reuses the safe-field list and directly compares immutable wear dates; all 34 photo-save and 22 media cases pass alongside the other security suites. No validation was removed.

Earlier wishlist/financial runner attempts omitted the explicit Functions host and failed harness setup; corrected environment runs passed 38 each. An indexing run hit the harness's 180-second timeout after 20 checks while the native build was busy; the complete rerun passed 22. These are preserved as intermediate failures, not included in the final pass counts.

The emulator accepted an artificially expired unsigned JWT. That assertion is **FAIL**, while production expiry rejection remains **UNVERIFIED**. The complete post-audit export also failed because the Storage emulator referenced a missing temporary blob after separate emulator runs. This is a harness limitation, not an established app defect; the original pre-audit export remained intact and restoration was independently compared. Successful live provider quality, native Vision cutout, signed-device performance, Android native behavior and production resource settings were excluded by environment or authorization.

## Restoration and preservation

The private checkpoint captured 1,347 files and the original 214 dirty paths before changes. The original QA source/configuration, simulator application data, clipboard and keyboard setting were restored; the fresh-install test changed the simulator container identifier, so original application data was restored into the current container while preserving system container metadata. The original 184 Firestore documents, eight Storage objects and two Auth accounts were re-imported with Functions disabled, exported again and compared independently. Temporary services were stopped. Restoration evidence (local evidence) and [Phase 9 file delta](CHANGED_FILES.md).
