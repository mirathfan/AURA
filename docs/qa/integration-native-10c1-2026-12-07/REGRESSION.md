# Regression results

| Check | Result |
| --- | --- |
| Mobile | 763 of 763 tests across 87 suites. TypeScript passed. Lint exited successfully with warnings. |
| Functions | 1,235 of 1,235 tests across 72 suites. TypeScript, lint and compilation passed. |
| Purchase history and wardrobe value | All 75 financial expectations passed. The financial benchmark ran at 10, 50, 100, 250 and 500 garments. At 500 garments the cold median was 33.8 ms and the cached median was 0.99 ms. |
| Shopping and wardrobe intelligence | Personalized recommendations, gap detection, recommendation scoring, wardrobe benchmarks and the Firestore membership/performance checks passed offline. |
| Agent evaluation | 30 of 30 cases passed. No model judge ran. The broader development audit reported 213 passes, zero failures and 36 unverified entries out of 249. Those entries remain unverified. |
| Frozen requests and spending controls | 28 historical turns, 21 unchanged request bodies. Three budget-policy tests passed. Zero new paid attempts. |
| Historical four-model replay | 92 application cases and 76 archived model outputs. The historical verifier also checked 33 previously persisted turns. Those 33 are separate from the new simulator evidence. |
| Internal rehearsal | 12 frozen candidate requests, two profile/transport gates, three occasion controls and the shoe edit passed. Five original recorded proposals were also compared with the 10B.6 base and their original histories. |
| Security and lifecycle | 178 emulator checks plus 76 packaged-worker checks. The 45 rehearsal preparation, recovery and canary tests passed. |
| iOS builds | Debug and Release both built for iOS Simulator with Xcode 27.2. The Release app contains its JavaScript bundle. Both builds were unsigned. Sentry uploads were disabled. No device archive or distribution upload was produced. |

[Machine-readable results](evidence/regression.json), [build receipts](evidence/builds.json), [financial benchmark](evidence/financial-benchmark.json), [wardrobe benchmark](evidence/wardrobe-benchmark.json).

## Failures investigated

The initial full mobile run had two timing failures in the authentication and router suites during cold native builds. The two suites passed in isolation. A subsequent run had one five-second authentication test timeout during host suspension. The final combined suite passed with the original test timeouts. The product's auth tests were unchanged.

Independent replay reproduced both museum rejections and the missing replacement-shoe name. Device testing also exposed the general-chat route, changed item order on undo, a missed assistant-message write, interrupted shopping confirmations and the closet-header crash. The [integration history](INTEGRATION.md) separates each application correction. The early failed runs remain visible in the acceptance record.

During cleanup, the emulator bulk-delete helper reported an error after deleting the boundary wardrobe documents. A check found its synthetic sign-in still present. Cleanup then removed only that verified test identity. An independent check confirmed the user, root document and wardrobe were gone. The original 470 garments were checked again before shutdown.
