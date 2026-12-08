# AURA 10C.4 · personal TestFlight release

**Installable now.** Open TestFlight on the owner's iPhone and install **AURA 1.0.0 (11)**. The App Store Connect state is **Testing** for one verified internal tester. In AURA, use **Forgot password?** with the email of that internal tester to choose a separate staging password. The staging wardrobe starts empty. Production was not changed.

| Decision | Verdict |
|---|---|
| Isolated staging deployment, model identity and spending ceiling | PASS |
| Structured styling, general assistant and authenticated streaming | PASS |
| Durable staging deletion and recovery | PASS |
| Backend coverage | PASS for deployment, PARTIAL for feature availability |
| Native workflow and performance acceptance | PARTIAL |
| Signed device archive, Apple processing and owner-only access | PASS |
| Production/external beta readiness | FAIL |
| Physical installation and three-day iPhone experience | UNVERIFIED |

## Direct answers

| # | Question | Answer |
|---|---|---|
| 1 | Is GPT-6 Luna actually live? | Yes, for approved staging styling requests. |
| 2 | Outfit generation model? | `gpt-6-luna`, low reasoning. |
| 3 | General conversation model? | `gpt-6-luna`, including the tested streaming route. |
| 4 | Any stylist calls still using GPT-5.4? | No staging conversational or structured substitution was observed or permitted. Production retains its previous models. Mini remains the specialist for garment photographs. |
| 5 | Did a real staging request return Luna? | Yes. Structured, general and streaming returned exact provider receipts. |
| 6 | Is staging isolated? | Yes for the verified backend, client identity, caches, credentials and signed artifact. No production users or wardrobes were copied. |
| 7 | Is deletion compatible and recoverable? | Yes on staging for the enabled email provider. The durable job completed independently after an index correction. Production still has the old contract. |
| 8 | Are required services deployed? | All 64 declared Functions were active, 13 indexes ready, four schedules enabled and five event triggers registered. Some provider features are intentionally restricted. |
| 9 | Is Channel3 operational? | Its code is present. Live catalog requests are disabled in this environment because no further credit was authorized. |
| 10 | Is visual search operational? | No live catalog results are available under the current allowance. |
| 11 | Is wishlist operational? | Yes for save, deduplication and removal. Live provider-driven price refresh is restricted. |
| 12 | Is financial intelligence operational? | Yes for the exercised financial settings, migration and deterministic cost-per-wear question. |
| 13 | Does remote push work? | No. The signed app lacks the APNs entitlement. |
| 14 | How much of USD 2.00 was consumed? | USD 0.026140 conservatively accounted on the phase ledger, with USD 0.026140 attributable to automated QA. This is not a provider invoice. |
| 15 | How much remains? | USD 1.973860 at the recorded verification. Later personal use decreases this. |
| 16 | Is there a cutoff across paid paths? | Yes. All supported OpenAI transports reserve atomically. Unsupported operations fail closed. Concurrent exhaustion and unknown-result holds were tested offline. |
| 17 | Which exact GitHub commit? | Implementation `a04735850741f86be26e28d1aaeb49875b45bd27`. Signed archive `30fa6c5fe366eeb772cd301fda43617d5bac2e18`. [Final documentation revision](GITHUB_PUBLICATION.md). |
| 18 | Is GitHub synchronized? | Yes for the implementation, verified by fetching all 18 commits. The final report revision is checked separately. PR 11 remains draft. |
| 19 | Which build was uploaded? | AURA 1.0.0 (11), from the verified staging IPA. |
| 20 | Has Apple processed it? | Yes. The build status is Testing. |
| 21 | Can the owner install now? | Yes. Open TestFlight with the verified internal Apple account. Physical installation is an owner action. |
| 22 | Which account should be used? | TestFlight uses the verified Apple account. Inside AURA use the separate provisioned staging email/password account with the same email. |
| 23 | Is the production wardrobe untouched? | Yes. No production mutations or data migration occurred. |
| 24 | What should be tested first? | Confirm build 11 and the empty staging closet, add one actual photo, grant AI consent, then ask for and save a grounded outfit. |
| 25 | What blocks external beta? | Production deletion compatibility, hardware/privacy and reliability validation, provider permissions, push, federated auth decisions and a separately authorized external release. |

## Evidence and operator guides

- [Environment isolation](ENVIRONMENT_ISOLATION.md), [cloud deployment](STAGING_DEPLOYMENT.md), [backend compatibility](BACKEND_COMPATIBILITY.md), [feature availability](FEATURE_AVAILABILITY.md)
- [Model configuration](LUNA_CONFIGURATION.md), [live results](LIVE_LUNA_RESULTS.md), [spending controls](SPENDING_CONTROLS.md)
- [Account deletion](ACCOUNT_DELETION.md), [security and privacy](SECURITY_AND_PRIVACY.md), [rollback and AI kill switch](ROLLBACK.md)
- [Regression](REGRESSION.md), [native acceptance](NATIVE_ACCEPTANCE.md), [memory and performance](MEMORY_AND_PERFORMANCE.md)
- [GitHub publication](GITHUB_PUBLICATION.md), [signing and archive](SIGNING_AND_ARCHIVE.md), [TestFlight delivery](TESTFLIGHT_UPLOAD.md), [remaining blockers](REMAINING_BLOCKERS.md)
- [Personal iPhone checklist](IPHONE_TESTING_CHECKLIST.md), [bug report template](BUG_REPORT_TEMPLATE.md), [AI quality sheet](AI_QUALITY_SHEET.md)

All three disposable staging identities and their temporary memberships were independently removed. The two deletion tombstones and cumulative spending ledger remain. Personal staging authentication, its membership, the verified backend and the automatic cutoff remain enabled. The isolated simulator and temporary local emulators were stopped, and signing setup was restored.
