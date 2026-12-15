# Regression results · PASS locally

| Check | Current result |
| --- | --- |
| Root and Functions lint, TypeScript and Functions build | Complete local beta gate passed. Functions also compiled in the separate rehearsal package without the mobile installation. |
| Jest | 772 mobile tests in 87 suites and 1,243 Functions tests in 72 suites passed. Financial subset includes 75 cases. |
| Security and lifecycle | 254 checks passed. Nine emulator suites contributed 178 checks. The separate wishlist and financial suites contributed 38 each. [Suite results](evidence/security-suites.json). |
| Packaged backend | 17 checks passed with two isolated accounts, seven recorded attempts and 29 original garments. No fallback to a live provider. [Assertions and package counts](evidence/packaged-rehearsal.json). |
| Financial, wardrobe and shopping | [Financial](evidence/financial-benchmark.json) and [wardrobe](evidence/wardrobe-benchmark.json) benchmarks ran on synthetic inputs. Personalized recommendations, wardrobe gaps and shopping scoring passed. |
| Agent and intelligence | 30 agent cases passed. The deterministic audit returned 213 passes, zero failures and 36 explicitly unverified assertions. These 36 remain open. |
| Recovery and production configuration | Cloud recovery guards, packaged rehearsal preparation, canary policy, local release gate, budget controls, Firestore performance and Expo SDK dependency compatibility passed. [Offline command results](evidence/offline-checks.json). |
| Recorded historical pipeline | 92 replay cases over four models. The replay SHA-256 `83a86f9993d765cfced42bcf56984cc8520ccf716aea1a7ad498f4065dd42f5b` matches the published 10C.2 expectation byte for byte. Historical corpus verification covered 76 authored responses and 33 persisted native turns. |
| Recorded 10C.1 and internal model | Historical recording checks and positive/negative controls passed with the existing schemas and validators. Luna was restricted to the fixture-backed emulator. |
| iOS Release JavaScript | Direct export completed with 42 assets. All five new bundle-verifier tests passed. The final signed payload check and stock app smoke are reported separately. |

**Investigated discrepancies.** Running the 17-check rehearsal after other suites in the same emulator failed its empty-store assertion because four documents already existed. The complete unchanged rehearsal passed in a fresh emulator. The older 10B.5 strict comparator also sees the previously documented T5 restored-order difference in three models. The original comparator was checked against its own baseline. The current output matches 10C.2 exactly. No baseline, threshold or original failure log was rewritten.

The 500-garment wardrobe benchmark had a cold median of 42.94 ms and a warm median of 1.97 ms on this host, with zero engine model or provider requests. These are synthetic engine timings. [Native acceptance](NATIVE_ACCEPTANCE.md) reports separate simulator measurements. No new paid AI, shopping or hosted build request was made.
