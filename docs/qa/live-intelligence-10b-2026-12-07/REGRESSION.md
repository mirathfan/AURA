> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Final regression and restoration — December 7, 2026

**PASS within local tested scope.** The final source run reports 84 mobile suites / **607 tests** and 68 Functions suites / **1,136 tests**. Root lint, root TypeScript, Functions lint and Functions TypeScript pass. Lint retains 23 client and 113 backend warnings from the surrounding checkout; no errors. Functions build passes. Test-only quote/lint errors found in an earlier run were corrected and the final run is retained.

| Command | Final result |
|---|---|
| `node scripts/check-beta-local.cjs` | All six gates pass: client lint/type/tests and backend lint/type/tests |
| `npm run build` in `functions/` | PASS |
| `node scripts/audit-aura-intelligence.cjs --set development --output <private-qa>/intelligence-final.json` | 213 PASS, 0 FAIL, 36 historical UNVERIFIED |
| Financial benchmark cases in Functions suite | 75 PASS |
| Local native Debug build / launch | Build tool reported successful; actual final JS exercised in simulator via Metro. Not a new Release/device certification |
| Actual native selection, edit, undo, save, override, hidden money, wishlist, chat scope | Results and limitations in LIVE_RESULTS / BEFORE_AFTER |

| Offline check | Exit | Seconds |
|---|---|---|
| intelligence-audit | 0 | 1.62 |
| intelligence-eval | 0 | 0.27 |
| agent-eval-gate | 0 | 0.19 |
| wardrobe-benchmark | 0 | 0.67 |
| financial-benchmark | 0 | 0.60 |
| personalized-shopping-recommendations-eval | 0 | 0.47 |
| shopping-wardrobe-gaps-eval | 0 | 0.23 |
| shopping-recommendation-scoring-eval | 0 | 0.25 |
| test-check-beta-local | 0 | 0.03 |
| test-cloud-recovery-guards | 0 | 0.13 |
| test-health-canary | 0 | 0.55 |
| test-cloud-rehearsal-preparation | 0 | 0.13 |
| firestore-performance | 0 | 0.28 |

All three shopping benchmarks pass. Financial/wardrobe performance benchmarks, Firestore performance, evaluation gate and local/cloud guard scripts pass. No cloud write or actual cloud rehearsal was executed by these offline checks.

## Security and lifecycle

Actual local Auth/Firestore/Storage rules and callable/domain checks, **242/242**:

| Suite | Checks | Exit |
|---|---|---|
| beta-security | 24 | 0 |
| shopping-ownership-security | 11 | 0 |
| wardrobe-save-security | 34 | 0 |
| ai-consent | 12 | 0 |
| media-safety | 22 | 0 |
| account-deletion | 18 | 0 |
| photo-ingestion-race | 23 | 0 |
| indexing-recovery | 22 | 0 |
| wishlist | 38 | 0 |
| wardrobe-financial | 38 | 0 |

Wishlist's initial attempt stopped after 14 checks because private fixture rights were not enabled on the Functions worker. After enabling only authorized local-fixture rights, all 38 passed. Financial 38 passed. The other eight groups ran against `demo-aura-beta` auth/firestore/storage only; no Functions secret-loading or production services were started there. The two Storage emulator suites did not overlap.

## Restoration and preservation

Independent restoration (local evidence) passes: 123 original app bundle files, 653 original app data files (OS-managed container metadata preserved), 1,119 original QA source files and the system clipboard. The prior offline emulator export's 23 files are byte-identical, preserving 184 Firestore documents, 8 stored objects and 2 accounts. This phase never imported those originals into the test emulator; synthetic data lived separately. App and all temporary service ports, including the paid gateway, are stopped.

Source preservation (local evidence) compares 1,600 baseline file hashes: 1,585 unchanged and 15 intentional existing-file edits; no baseline file is missing. Five new code/test files implement evaluation enforcement. Branch, HEAD and Git index remain unchanged. Existing generated evaluation reports were copied into this evidence and restored from the original checkpoint. Card component geometry files are unchanged. No secret/configuration file in the original project was modified.

This phase does not repeat Phase 10A's prolonged Release memory/performance matrix, physical-device tests, cloud operational checks or distribution gates. Those historical limits remain explicitly open.
