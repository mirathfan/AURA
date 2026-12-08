> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Regression — December 7, 2026

All applicable local gates pass. Machine summary (local evidence) records final counts and log hashes. The final source does not claim new production, signed-device or live-provider acceptance.

| Check | Result |
|---|---|
| `node scripts/check-beta-local.cjs` | All six gates PASS |
| Root lint / TypeScript | 0 errors; 23 lint warnings / PASS |
| Mobile Jest | **737 tests, 85 suites PASS** |
| Functions lint / TypeScript | 0 errors; 115 lint warnings / PASS |
| Functions Jest | **1,184 tests, 69 suites PASS** |
| `npm run build` in `functions/` | PASS |
| Security/lifecycle | **254 checks PASS** across 11 suites |
| Intelligence audit | 213 PASS, 0 FAIL, 36 UNVERIFIED |
| Agent deterministic evaluation gate | 30/30 PASS; no LLM judge |
| Financial benchmark | 75 cases PASS |
| Three shopping benchmarks | PASS |
| Wardrobe and intelligence benchmarks | PASS |
| Firestore performance checks | Three tests PASS, including 1,000-item cases |
| Private native simulator build | PASS; 0 errors, 931 dependency/native warnings reported |
| Controlled native flows | 21 assertions PASS across two evidence files; limitations documented |

Lint/native warnings are retained; a passing exit code does not resolve them. The Phase 10B report listed 113 backend warnings; this run has 115, so no warning-count improvement is claimed. Intentionally denied security, quota and malformed-provider cases can print error logs while their expected assertions pass. The full expanded check was rerun after removing ten redundant tests. Security/benchmarks/build results cover the same unchanged runtime/rule source; no runtime change followed them.

The 11 security/lifecycle suites are beta security (24), shopping ownership (11), wardrobe save (34), AI consent (12), media safety (22), account deletion (18), photo-ingestion race (23), indexing recovery (22), session state (12), wishlist (38) and financial privacy (38). The indexing burst/recovery test takes about 176.5 seconds due to its intentional quota/retry workload. See security evidence (local evidence), wishlist/financial evidence (local evidence), and new rule cases (local evidence). These are local rule/callable checks; expired-token production Auth, deployed IAM and scheduler behavior remain separate release gates.

Full offline commands, from repository root unless noted:

```sh
node scripts/check-beta-local.cjs
npm --prefix functions run build
node scripts/audit-aura-intelligence.cjs --set development --output [local path]
node scripts/aura-intelligence-eval.cjs
node functions/scripts/runAuraEvalGate.cjs
node scripts/benchmark-wardrobe.cjs
node scripts/benchmark-wardrobe-financial.cjs
node scripts/personalized-shopping-recommendations-eval.cjs
node scripts/shopping-wardrobe-gaps-eval.cjs
node scripts/shopping-recommendation-scoring-eval.cjs
node scripts/test-check-beta-local.cjs
node scripts/test-cloud-recovery-guards.cjs
node scripts/test-health-canary.cjs
node scripts/test-cloud-rehearsal-preparation.cjs
npm run test:firestore-performance
node scripts/measure-aura-remediation.cjs [local path]
```

The cloud-named commands above exercise local guards/preparation; they do not contact or mutate production. Exact commands/exits/durations (local evidence) retain the actual rerun paths. The agent-gate runner overwrites its conventional `reports/` output; this run copied the new report into this evidence directory and restored the original preexisting output afterward.

Security commands are `node scripts/test-{suite}.cjs`, with the two final suites named `test-wishlist-security.cjs` and `test-wardrobe-financial-security.cjs`. They require demo-project emulators. The first nine ran with `GCLOUD_PROJECT=demo-aura-beta`, Firestore `127.0.0.1:8089`, Auth `127.0.0.1:9098`, Storage `127.0.0.1:9198` and `FUNCTIONS_EMULATOR=true`; the final two used `demo-aura-local` and ports 18899/19298/19709 plus local Functions 15811. Run these only with the local fixture provider interceptor and fresh synthetic state; the current session's services have been stopped.

No live provider, production configuration, deployed rehearsal, physical device, TestFlight distribution or external invitation was attempted. Original QA restoration and unchanged ledger are verified in preservation evidence (local evidence).
