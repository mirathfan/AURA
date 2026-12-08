> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Regression and restoration · December 7, 2026

**Local gate passed.** The gate summary (local evidence) records command exits, test counts, lint and offline commands. Security cases (local evidence) were parsed from each suite's actual results. The separate controls and component runs overlap the full suite and are not added to the Jest totals.

|Run|Result|
|---|---|
|`node scripts/check-beta-local.cjs`|Client and Functions lint, TypeScript --noEmit and Jest all passed. 85 mobile suites, 745 tests. 70 Functions suites, 1,192 tests. Zero skipped in these totals.|
|`npm --prefix functions run build`|Passed after the final wording correction.|
|Two isolated emulator projects|178 checks across nine security suites plus 38 wishlist and 38 financial checks. 254 passed. Includes ownership, consent, media, account deletion, ingestion races, indexing and session access.|
|Intelligence audit and evaluation|20 conversations (local evidence), 249 historical audit rows, 213 passed, 0 failed, 36 still unverified. 84 evaluation assertions (local evidence) passed.|
|Agent gate|30/30 (local evidence) across 8 standard and 22 hard cases. Existing generated reports restored.|
|Financial|75/75 benchmark tests (local evidence) included in Functions. Performance measurements (local evidence) use 30 samples per size.|
|Wardrobe and performance|500 items (local evidence) reached 28.15 ms cold and 1.98 ms warm median in the final run. 1,536 sampled combinations validated. Three Firestore checks (local evidence) passed.|
|Shopping and safety scripts|Personalized recommendations, wardrobe gaps, recommendation scoring, local gate self-test, recovery guards, health canary and cloud rehearsal preparation passed offline. No cloud rehearsal executed.|
|Simulator and preflight|[A–O results](NATIVE_ACCEPTANCE.md), 28 frozen rows, 30 cards and 24 supplemental observations. [Preflight](CONTEXT_LIMITS.md) passed per request.|

## Commands and isolation

The gate invokes installed ESLint, tsc and Jest directly for both projects. Offline command list (local evidence) records 13 exit codes including `npm run test:firestore-performance`. The extra financial count used `cd functions && ./node_modules/.bin/jest --runInBand --verbose wardrobeFinancialBenchmark.test`. Beta security runner (local evidence) ran under firebase emulators:exec for demo-aura-beta, auth, firestore and storage with an isolated websocket port. Local runner (local evidence) used demo-aura-local and the isolated Functions emulator. Runner files are audit copies with local path substitutions. They depend on the isolated fixture setup and are not production scripts.

## Failures, warnings and exclusions

- Six original negative controls failed as intended. Early correction rounds also overblocked new generation and normal boots requests, changed keep/reopen shopping context, overfiltered comparative warmth and misread workplace intent and narrow edits. The refinements separate reference requests from fresh styling, preserve non-authorizing context and keep qualified layering advice. An early full gate dropped inherited per-item and total limits on a budget refinement and erased an explicitly supported office title when normalized input was missing. Both were corrected. The final weather regression first failed and then passed. Two subsequent G-2 red controls detected the missing cross-option rejection. An initial Jest dynamic-import harness error was corrected using a static import. Reconstructing the graph fixture required restoring candidate metadata and missing-role diagnostics. Both corrected tests and the full offline graph replay passed.
- An intermediate D-2 envelope exceeded the guard. Cold carousel output also exposed sandals. Both triggered targeted fixes and reruns. The final exact-temperature guard was replayed against captured text after the native session. The additional G-2 change was also validated after the simulator session. Neither correction has a new screen capture.
- Lint detail (local evidence) contains 23 client warnings, comprising 12 import-order, eight require imports, one array style, unused useAuth in profile screens and a missing setMessages dependency in chat hydration. Functions emitted 117 non-null assertion warnings. Zero errors. These warnings remain outstanding.
- Test output includes Animated.View updates outside act, invalid Firebase configuration and optional-save failure exercises, and mocked Zara 403/fallback paths. Emulator rate-limit warnings came from rejection tests. The Firebase Functions package age notice, Metro color-mode notice and debug VirtualizedList warning remain. An initial simulator inspection timeout was retried. None is evidence of a live provider failure.
- No fresh providers, paid judge, production data, deploy, push, signing, physical device, TestFlight, invitation, production IAM or production trigger test. Historical unverified rows remain unverified. Long asynchronous conflicts and the forced alert case are described in [blockers](REMAINING_BLOCKERS.md).

## Restoration

Verified hashes and shutdown (local evidence) cover the original app bundle, data, two emulator exports, original QA copy and both historic ledger directories. The private checkpoint contains 2,028 verified file entries. Branch, HEAD, index, prior status and clipboard matched. The temporary simulator was removed and all 17 checked ports were closed. Temporary harness credential files were removed. The historical balance was never opened for spending. No new paid usage, production resource changes or image-retention changes occurred.
