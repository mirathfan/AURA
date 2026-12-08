# Regression · PASS

| Check | Independent phase result |
|---|---|
| Mobile Jest | 773 tests passed across 88 suites |
| Functions Jest | 1,250 tests passed across 76 suites in the final shipping regression, including the specialist photo reservation test |
| Root / Functions lint and TypeScript | Passed. Existing lint warnings remain. |
| Standalone Functions build | Passed using an independent, newly prepared package outside the mobile installation |
| Expo dependency check | Dependencies up to date |
| Security and lifecycle | 178 emulator checks and 76 local checks passed across account deletion, consent, ownership, ingestion, media, wishlist and financial behavior |
| Packaged backend | 17 emulator checks passed. Temporary emulators exited. |
| Firestore spending transactions | Concurrent QA and global reservations, exhausted allowance, duplicate settlement, unknown response, revocation and deletion fence exercised offline |
| Agent, finance and shopping | 30 agent cases and 75 financial cases. All 13 offline regression commands succeeded, including wardrobe and shopping recommendation benchmarks, recovery guards and Firestore performance checks. |
| Historical model comparison | Replayed 92 cases from four historical configurations, including 76 authored model responses. No new comparison traffic or spending. |
| Intelligence | 213 deterministic assertions passed. The 36 historically unverified assertions are still unverified. |
| Frozen inputs | Verified the previous 76 attempts and preserved spending evidence. Recorded Luna rehearsal used offline provider transport. |

The previous 772/1,243 suite counts describe an earlier release. The current run includes added staging isolation, spending and routing regression cases. A passing unit suite does not cover the native keyboard, network conditions on an iPhone or TestFlight delivery. See the separate acceptance records.

## Interrupted Firestore connection

A fresh demo Firestore emulator ran the application Firebase client SDK under an authenticated synthetic identity and the staged rules. Disabling network access on that client left its cached closet readable. A favorite edit became a pending local write while the server still held the original value. Re-enabling the connection acknowledged the edit exactly once, cleared the pending state and left one item on the server. The emulator exited. This checks the data layer independently of the iPhone radio, latency and native offline interface.
