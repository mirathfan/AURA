> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Defects — 2026-12-06

23 confirmed findings: **0 P0, 13 P1, 9 P2, 1 P3**. **17 corrected**,6 remaining P2 findings. Counts treat each root cause once; new tests/formatting fixes are not additional product defects. Dependency advisories, live-provider quality and deployment gaps are separately tracked risks, not inflated defect counts.

## D01 · P1 · Retry amplification and unbounded model output · CORRECTED

**Root cause/reproduction:** Default SDK 503 retries produced3 transmissions; response bodies lacked a shared full-lifetime budget.

**Impact:** Unnecessary spend and stalled requests.

**Correction:** Force SDK retry0,60 s full-response timeout/cleanup,store:false and 8192 output cap preserving lower limits.

**Regression/evidence:** 23 transport/budget tests; actual SDK3→1 intercepted transmissions;60.126 s deadline fixture.

**Remaining risk / next step:** Application/job retries remain bounded separately; no global dollar cap.

## D02 · P1 · Empty/unindexed wardrobe embeddings · CORRECTED

**Root cause/reproduction:** Hybrid retrieval embedded queries even when supplied inventory was empty or had no current-hash index.

**Impact:** 24 unnecessary embeddings for 4 concurrent unindexed styling requests.

**Correction:** Return early for empty input; require current index before embedding; retain structured owner fallback.

**Regression/evidence:** 4 hybrid retrieval budget cases; generation-load-before/after:24→0, generation4→4.

**Remaining risk / next step:** Current indexed positive path covered;500-item styling cap remains.

## D03 · P1 · Distinct shopping variants suppressed · CORRECTED

**Root cause/reproduction:** Title-only/namespace-ambiguous identity collapsed missing-brand/color or different-size products.

**Impact:** Correct product choices disappeared.

**Correction:** Provider namespace and selected-variant keys; conservative cross-merchant equivalence.

**Regression/evidence:** Two failing-before cases,12 targeted tests; original scoring expected ordering unchanged.

**Remaining risk / next step:** Provider identity quality still depends on current upstream data.

## D04 · P1 · Closet cache overwrites fresh state · CORRECTED

**Root cause/reproduction:** Late disk hydration and queued callbacks survived newer snapshots/unsubscribe.

**Impact:** Stale/account-outdated UI and cache updates.

**Correction:** Active lifetime and first-server-snapshot precedence guards.

**Regression/evidence:** Two failing-before cases; subscription regressions incl sentinel: 4 pass.

**Remaining risk / next step:** Broader tab listener/memory profiling remains.

## D05 · P1 · Unsafe URL connection and cleanup · CORRECTED

**Root cause/reproduction:** Hex IPv4-mapped private IPv6 bypassed checks; connection resolved DNS again; unused bodies retained.

**Impact:** Potential SSRF/rebinding and resource leaks.

**Correction:** Pin validated DNS addresses in Undici; block credentials/private aliases; abort/cancel/destroy.

**Regression/evidence:** 10 failing-before safeFetch cases pass, build and full Functions suite.

**Remaining risk / next step:** DNS and redirects still lack one combined deadline; no live attack test.

## D06 · P1 · Incomplete inventory creates false gaps · CORRECTED

**Root cause/reproduction:** 250-item sample missed footwear at 251; completeness was lost.

**Impact:** Unnecessary shopping advice presented as a real wardrobe gap.

**Correction:** Propagate completeness;1,001 sentinel/1,000 bound; suppress unsupported gap claims.

**Regression/evidence:** Failing-before inventory test plus6 target cases; incomplete/complete positive controls.

**Remaining risk / next step:** Home and styling have smaller bounds; no full1,001 native wardrobe run.

## D07 · P1 · Registration profile write/routing race · CORRECTED

**Root cause/reproduction:** Concurrent root/preferences permits overwrote each other and Auth routed before setup finished.

**Impact:** 403 onboarding write, wrong display name/partial profile.

**Correction:** Serialize writes; counted pending setup gates routing for email/Apple/Google setup.

**Regression/evidence:** Real concurrent403/200→sequential200/200;35 auth tests; native Robin name retained.

**Remaining risk / next step:** Live Apple/Google redirects not exercised.

## D08 · P1 · Earlier outfit option references · CORRECTED

**Root cause/reproduction:** Resolver used latest batch/fallback for earlier or invalid ordinal.

**Impact:** Edited or saved the wrong look.

**Correction:** History-aware exact batch/ordinal resolution; invalid ordinal returns clarification.

**Regression/evidence:** Failing reference cases plus action/save/calendar suite: 69 pass.

**Remaining risk / next step:** Live model interpretation of ambiguous turns remains unverified.

## D09 · P1 · Previous footwear undo · CORRECTED

**Root cause/reproduction:** Previous-shoes utterance had no exact owned historical resolution.

**Impact:** Requested undo could regenerate different shoes.

**Correction:** Resolve prior owned footwear only when other garment IDs match; ambiguous history clarifies.

**Regression/evidence:** History/identity/ambiguity tests; native different-shoes kept 3 other IDs.

**Remaining risk / next step:** Native exact undo gesture/utterance not independently observed.

## D10 · P1 · Alternative count/routing · CORRECTED

**Root cause/reproduction:** Show me two alternatives missed structured generation/count patterns.

**Impact:** Wrong branch/count or text-only response.

**Correction:** Shared/client/server alternative intent and count recognition.

**Regression/evidence:** 35 new conversation contracts,82 targeted tests plus backend count case.

**Remaining risk / next step:** 36 live-quality turns remain unverified.

## D11 · P2 · Stale profile after focus/account switch · CORRECTED

**Root cause/reproduction:** Profile hook did not refresh on focus and late cache could overwrite newer state.

**Impact:** Old measurements/preferences displayed.

**Correction:** Focus refresh,server precedence,clear on account switch.

**Regression/evidence:** 3 failing-before hook tests pass; actual profile navigation checked.

**Remaining risk / next step:** Refresh timer and broad listener lifetime review remain.

## D12 · P1 · Height/weight edits discarded · CORRECTED

**Root cause/reproduction:** Edited body fields lost to stale canonical values during normalization.

**Impact:** Save reported success while 170 cm persisted instead of172.

**Correction:** Synchronize body and canonical measurement values,including clear.

**Regression/evidence:** 5 failing-before cases; native summary and DB both 172 after save/reopen.

**Remaining risk / next step:** Units/Region still changes labels without converting stored numbers.

## D13 · P2 · Blank form creates orphan drafts · CORRECTED

**Root cause/reproduction:** Eager mount/reset effect allocated drafts before any input.

**Impact:** Unnecessary writes and blank records.

**Correction:** Allocate on ingestion/save only.

**Regression/evidence:** Before 2 draft writes;25 hook tests pass; native open/cancel 1000 items/0 drafts.

**Remaining risk / next step:** Previously created blank audit draft retained until environment restoration.

## D14 · P1 · Channel3 absent from consent prompt · CORRECTED

**Root cause/reproduction:** Primary catalog provider differed from SerpApi-only wording.

**Impact:** Inaccurate third-party sharing disclosure.

**Correction:** Explicit Channel3 data/retention wording; consent version2026-12-06 requires renewed choice.

**Regression/evidence:** Legacy consent/disclosure regression;15 privacy tests; native new prompt and decline.

**Remaining risk / next step:** Public policy/legal approval and deployed app declarations remain release gates.

## D15 · P2 · Silent Closet 300 cutoff · CORRECTED

**Root cause/reproduction:** 1,000 stored garments displayed 300 and excluded older search results.

**Impact:** User could not find older owned garments.

**Correction:** Closet 1,000 bound with sentinel and partial-state explanation.

**Regression/evidence:** Native 1000 after/300 before screenshots; oldest garment search;4 subscription tests.

**Remaining risk / next step:** Beyond 1000 pagination and Profile/Home partial labeling remain.

## D16 · P1 · Bulk laundry rule budget exceeded · CORRECTED

**Root cause/reproduction:** Scalar-only batch evaluated unused per-item media permits first.

**Impact:** Actual 12-item laundry/favourite commit denied at rules budget.

**Correction:** Evaluate scalar-only writes before media permits, reuse the safe-field list, and compare immutable wear dates directly. Every original type, ownership, deletion and media check remains.

**Regression/evidence:** Failing 12-item commit → pass; 22 media checks and all 34 photo-save checks pass, including missing/expired permits and foreign references.

**Remaining risk / next step:** Large atomic batches still face documented Firestore access limits.

## D17 · P3 · Stale standalone benchmark fixtures · CORRECTED

**Root cause/reproduction:** Scripts assumed mandatory outerwear/purchase gaps and allowed native/network imports; media fixture created now-server-owned wear date.

**Impact:** False regression failures or unsafe harness dependency.

**Correction:** Trace contract; retain original scoring order; use explicit positive/negative gap cases and offline boundary; seed legacy wear via Admin while asserting client create denied.

**Regression/evidence:** All 3 shopping scripts pass; media22 checks pass.

**Remaining risk / next step:** Contract tests are not live fashion quality or production security certification.

## R01 · P2 · Debug bulk inventory stall · REMAINING

**Evidence:** Actual 1000→0 admin replacement stalled JS>60 s;403/407 Hermes samples in Firestore document changes.

**Remaining risk / next step:** Release reproduction and SDK/listener strategy needed; no safe feature-freeze data-layer replacement.

## R02 · P2 · Unbounded remote conversation history · REMAINING

**Evidence:** loadChatMessages reads entire messages collection; local 50-message cache does not bound remote read.

**Remaining risk / next step:** Implement cursor pagination with explicit historical context semantics; arbitrary truncation would lose conversation behavior.

## R03 · P2 · Inconsistent wardrobe capacity · REMAINING

**Evidence:** Actual styling rejects 1000 at 500 cap;Home/Profile default300.

**Remaining risk / next step:** Define supported limits and bounded retrieval/pagination together; simply raising limits increases context/read spend.

## R04 · P2 · Profile partial counts labelled totals · REMAINING

**Evidence:** Actual 1000-account Profile displayed 300 Closet items/Unworn.

**Remaining risk / next step:** Use exact aggregation or explicit partial statistics; profile derived signals also use subset.

## R05 · P2 · Measurement units relabel values · REMAINING

**Evidence:** Units & Region changes labels without canonical conversion across body/advanced-fit fields.

**Remaining risk / next step:** Define canonical units and migrate/round consistently; broad conversion without legacy policy risks altering user data.

## R06 · P2 · Safe fetch DNS/redirect deadline gap · REMAINING

**Evidence:** DNS resolves before transport timer; redirects get fresh timeout.

**Remaining risk / next step:** Add one cancellable overall budget with DNS/body tests; no actual hung DNS/native outage claim.
