# Integrated candidate validation

A clean isolated checkout used APFS copies of locally installed dependencies and Node 22.23.4. No production secrets or environment files were installed in it. This verifies the integrated tree with existing dependencies. It does not prove a fresh registry install. A second offline run after the score freeze returned the same counts. Subsequent commits add only reports, evaluation scripts, tests and synthetic evidence.

| Check | Before evaluation | After score freeze |
| --- | --- | --- |
| Client and Functions TypeScript | passed | passed |
| Client lint | 0 errors, 23 warnings | same |
| Functions lint | 0 errors, 117 warnings | same |
| Functions build | passed | passed |
| Mobile Jest | 745/745, 85 suites | same |
| Functions Jest | 1,192/1,192, 70 suites | same |
| Financial benchmark | 75/75 | same |
| Agent gate | 30/30 | same |
| Intelligence assertions | 84 | 84 |
| Offline audit | 213 passed, 0 failed, 36 unverified | same |
| Offline scripts including shopping and recovery | 13 passed | same |
| Guarded historical preflight | 28/28 | 28/28 |

The separate isolated emulator checks passed 254/254 across 11 suites on the same application source. They were not rerun after evaluation. The historical preflight counted 28 turns containing 21 fixture attempts. Local guarded tests covered concurrent oversubscription, duplicate dispatch, interruption, malformed usage and bounds. No model, production route, Firebase rules or feature was changed for scoring.

## Commands and records

Run node scripts/check-beta-local.cjs, npm --prefix functions run build, the Functions Jest wardrobeFinancialBenchmark.test suite, node scripts/audit-aura-intelligence.cjs, node scripts/aura-intelligence-eval.cjs and node functions/scripts/runAuraEvalGate.cjs. The [gate record](evidence/regression.json) lists the remaining offline checks. [Security counts and preservation](evidence/verification.json) and [preflight outcomes](evidence/preflight.json) were verified against the isolated logs. [Evaluator checks](../../../scripts/model-comparison-10b4/README.md) require no API access.
