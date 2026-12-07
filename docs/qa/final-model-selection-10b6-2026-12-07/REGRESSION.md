# Regression and restoration
All checks below were rerun on the integration worktree using local or fixture-backed dependencies. The original development checkout was left intact.

| Command or check | Result |
| --- | --- |
| `npm --prefix functions run build` | Passed. A fresh build supplied the validation code used in the scored run. |
| `node scripts/check-beta-local.cjs` | Passed client lint, TypeScript and all 750 tests, plus Functions lint, TypeScript and all 1,218 tests. Existing lint warnings remain. |
| Local emulator security and lifecycle suites | 254 passing assertions across 11 suites. Includes consent, deletion, ownership, index recovery, financial, wishlist and media lifecycle. |
| Financial benchmark and agent evaluation | 75/75 financial cases, 30/30 agent cases. No paid judge. |
| Offline development and shopping benchmarks | 13/13 commands passed, including wardrobe and financial performance, three shopping evaluations and release guard tests. The intelligence audit reported 213 passes, zero failures and 36 unverified observations. |
| Frozen context | 28/28 historical turns checked, covering 21 authorized serialized inputs. |
| Historical replay | 92 pipeline rows reproduced, covering 76 authored generations and 16 local controls. The prior 33 persisted native comparisons also passed the historical evidence verifier. These are separate from the nine new simulator comparisons. |
| Dedicated 10B.6 budget guard | Three offline test methods cover atomic rollback, restart uniqueness, concurrent claims, unknown body and incomplete group rejection. Live reconciliation verified 48 distinct claims, exact frozen body hashes, all token bounds and the sum of settled upper exposure. |
| Scored application tree | Source trees under `app`, `src`, `shared` and `functions/src` match the original freeze. Only evaluation scripts, reports and sanitized evidence were committed locally. |

[Machine-readable checks](evidence/regression.json), [restoration](evidence/cleanup.json), [preservation](evidence/preservation.json). The original checkout retained its HEAD, index and dirty status, file hashes, prior exports, app container and data. The previous spending ledgers and benchmark files retained their hashes. The disposable simulator was removed, launch services stopped, clipboard unchanged and original simulator still booted. The dedicated new private ledger was retained outside Git.
