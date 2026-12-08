> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Offline regression and restoration

**PASS on local engineering checks.** All checks began with paid control off and the broker unreachable. The final ledger matches the post-live copy byte for byte. These results do not override the semantic failures in the native run.

| Gate | Observed |
|---|---|
| node scripts/check-beta-local.cjs | Six gates passed |
| Client lint and TypeScript | 0 lint errors, 23 warnings. TypeScript passed. |
| Functions lint and TypeScript | 0 lint errors, 115 warnings. TypeScript passed. |
| npm --prefix functions run build | Passed |
| Mobile Jest | 737/737 across 85 suites |
| Functions Jest | 1,184/1,184 across 69 suites |
| Behavioral additions | 48 Functions and 130 mobile above the original baseline, included in totals |
| Security and lifecycle | 254 checks across 11 local suites |
| Development intelligence audit | 213 passed, 0 failed, 36 unverified of 249 |
| Agent gate | 30/30 standard and hard cases, no paid judge |
| Financial | 75/75 in the suite, confirmed by an isolated rerun. Five workload sizes in the separate benchmark. |
| Shopping | Personalized recommendations, wardrobe gaps and scoring passed |
| Additional offline checks | Wardrobe benchmark, intelligence eval, local-check tests, recovery guards, health canary tests, rehearsal preparation and Firestore performance passed |
| Native post-run | Selection, shoe swap, undo, save, chat switch and reopen verified. Natural edits and permission boundaries failed. |

## Receipts

Exact offline commands (local evidence) · Exit codes, test counts and private log hashes (local evidence) · Agent gate (local evidence) · Financial rerun (local evidence) · Financial timings (local evidence) · Audit (local evidence).

| Suite | Checks | Exit | Seconds |
| --- | --- | --- | --- |
| beta-security | 24 | 0 | 5.38 |
| shopping-ownership-security | 11 | 0 | 3.21 |
| wardrobe-save-security | 34 | 0 | 0.61 |
| ai-consent | 12 | 0 | 3.73 |
| media-safety | 22 | 0 | 4.32 |
| account-deletion | 18 | 0 | 6.7 |
| photo-ingestion-race | 23 | 0 | 2.24 |
| indexing-recovery | 22 | 0 | 174.84 |
| aura-session-security | 12 | 0 | 3.18 |
| wishlist | 38 | 0 | 11.12 |
| wardrobe-financial | 38 | 0 | 9.9 |

The first nine ran through firebase emulators:exec with firebase.beta-test.json and demo-aura-beta using Auth, Firestore and Storage. Wishlist and financial checks used demo-aura-local with local Functions and fixture interceptors. Security receipts (local evidence) · Local receipts (local evidence) · Session assertions (local evidence). Expected denials and lint warnings were retained in local logs.

## Restoration

All checks passed (local evidence). The original simulator remained isolated. Exact manifests match 123 binary files, 656 data files, two 23-file emulator exports, both prior budget files and 1,121 original QA files. The new device was shut down and deleted. Simulator defaults were returned to the prior QA device. Metro, helper servers, broker and emulator suites stopped. All 16 checked ports are closed. Temporary local credentials and command files were removed. Clipboard bytes, pre-existing generated gate reports, branch, HEAD, index and status outside this report match. The complete 1,846-file candidate and its private archive verify against the freeze. No deploy, push, purchase, invitation or distribution action occurred.
