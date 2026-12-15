> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Final regression

|Validation|Phase 9 / independent baseline|Phase 10A final|
|---|---|---|
|Functions Jest|1,099 /64 suites|1,106 /66 PASS|
|Mobile Jest|550 /80 suites|583 /84 PASS|
|Security/lifecycle|242|242 PASS across 10 groups|
|Intelligence assertions|213,36 live turns unverified|213 PASS, 0 fail, 36 still unverified|
|Financial benchmark|75|75 PASS|
|Shopping benchmarks|3|All 3 PASS|
|Aura evaluation gate|30|30/30 PASS, fixture/contract scope|
|TypeScript|PASS|PASS|
|Root lint|Warnings present|0 errors, 23 warnings|
|Functions lint/build|PASS with warnings|0 lint errors, 113 warnings; build PASS|
|SDK performance oracle|New|3 PASS; clean patch application byte-identical|
|Native Debug/Release|PASS|Both final configurations PASS; warning counts retained in artifacts|
|Platform exports|iOS/Android/web PASS|All 3 final exports PASS, public demo config only|

No test was removed to obtain a pass. New red/green coverage includes DNS deadlines, history ordering/bounds/account changes, wardrobe capacity, subscription coalescing/cache races, measurement conversion, storage deadlines and actual Expo Router stack behavior. Warnings include existing lint issues, Hermes undeclared-global diagnostics and dependency build script warnings; they are not silently counted as clean builds.

## Commands

From repository root:

```sh
npm run typecheck
npm run lint
npx jest --runInBand
npm run test:firestore-performance
npm --prefix functions test -- --runInBand
npm --prefix functions run lint
npm --prefix functions run build
node scripts/audit-aura-intelligence.cjs --set development --output <private-output>
node scripts/aura-intelligence-eval.cjs
node functions/scripts/runAuraEvalGate.cjs
node scripts/test-check-beta-local.cjs
node scripts/test-cloud-recovery-guards.cjs
node scripts/test-health-canary.cjs
node scripts/test-cloud-rehearsal-preparation.cjs
npx expo export --platform all --output-dir <private-output>
```

The 75 financial arithmetic cases are `functions/src/wardrobeFinancialBenchmark.test.ts`, included in the 1,106-test Functions run. The financial performance script is a separate benchmark. The remaining exact entry commands are:

```sh
node scripts/benchmark-wardrobe.cjs
node scripts/benchmark-wardrobe-financial.cjs
node scripts/personalized-shopping-recommendations-eval.cjs
node scripts/shopping-wardrobe-gaps-eval.cjs
node scripts/shopping-recommendation-scoring-eval.cjs
node scripts/benchmark-engineering-scale.cjs
```

The independent intelligence audit reports 213 passing assertions and 36 live turns UNVERIFIED; the legacy intelligence eval additionally passes 84/84. Native Debug/Release builds used XcodeBuildMCP `build_sim`. Exact generated native commands (local evidence) and all extracted native warning diagnostics (local evidence) are retained. Final Debug: 108.844 s, 223 reported warnings; Release: 51.207 s, 124 warnings; zero errors in either. The export command ran in the private QA clone with its demo-only public Firebase configuration; do not run that clone against production.

Authenticated security groups use `firebase emulators:exec --project demo-aura-beta --config firebase.beta-test.json --only auth,firestore,storage 'python3 <private-root>/run-security.py'`; the runner executes beta-security, shopping-ownership-security, wardrobe-save-security, ai-consent, media-safety, account-deletion, photo-ingestion-race and indexing-recovery. Set demo hosts 8089/9098/9198 and `FUNCTIONS_EMULATOR=true`. Wishlist/financial groups use demo-aura-local ports 18899/19298/19709/15811. Run one Storage emulator suite at a time.

The controlled failure harness intentionally reports expired-JWT rejection as FAIL because Functions emulator bypasses cryptographic verification; all other controlled provider fault cases pass. Production expiry remains UNVERIFIED, consistent with Phase 9. Native radio/physical-device tests, Android native builds/device tooling and live quality evaluation are not substituted with exports or mocks.

Rejected/intermediate runs retained privately: stale-Metro coalescing, wrong-screen Debug timing, export without public config, malformed private item fixture, initial restore script's unsupported Python `filter` argument, and overlapping global-ledger load measurements. Corrected relevant runs are used in the final report. Independent document/blob/auth/source/container comparisons now pass; see restoration (local evidence). No original QA service was left running.
