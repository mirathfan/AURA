> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Wardrobe Intelligence — progress

Active objective: attachment `[local identifier]/Pasted text.txt`.

## Baseline and boundaries

- Preserve the dirty work on `fix/toast-date-format`. Baseline hashes: `[local path]` (944 non-QA files).
- Prior acceptance: 705 Functions tests, 424 mobile tests, 39 stylist shopping scenarios, 11 security checks.
- No deployment, push, TestFlight, billing changes, paid provider/model requests, or permanent provider-image retention.
- Reuse the prior isolated emulator harness and authorized image fixtures. Production credentials must never reach a live request during this goal.

## Audit

- `app/insights.tsx` already subscribes to inventory and daily outfits and reads preferences. Home already links to Insights.
- Existing Insights multiplies category totals and uses universal minimum counts/health scores. Planned use and wear history are mixed; wash-cycle count is incorrectly treated as lifetime wear.
- Existing suggestion/gap modules overlap. They must become adapters over one evidence engine.
- Reuse the pure outfit role resolver, validator, color/formality/style compatibility scorer; do not create a second outfit scoring algorithm.
- Inventory includes laundry; visibility excludes drafts/candidates. The default listener caps at 300; analysis needs a configurable bounded load and explicit completeness.
- Existing user profile document/local cache provides durable dismissals and offline reads; analytics is not durable preference state.
- Existing Channel3 normalization, recommendation scoring, explicit search, pagination, affiliate/freshness checks remain the commerce boundary.

## Execution

1. Shared deterministic inventory, combinations, gaps, similarity, wear/style evidence and purchase evaluation.
2. User-scoped cache/dismissals, concise existing Insights UI, grounded stylist and explicit shopping adapters.
3. At least 40 benchmark scenarios and 10/50/100/250/500 garment measurements.
4. Full regressions/security/build/lint/export and local iOS A–J with sanitized evidence.
5. Acceptance report with thirteen separate verdicts and remaining limitations.

Current: audit complete; implementing shared engine. No new provider requests made.

## Implementation and initial validation

- Shared pure engine: owned normalization, distributions, explicit wear/style evidence, conservative duplicate classification, bounded complete combinations via the existing outfit validator/scorer, grounded gaps and purchase evaluation.
- One user-keyed memory cache (8-owner cap); input fingerprint includes inventory/metadata/history/preferences/day/context. No provider, model or Firestore calls in the engine. Unscoped pure callers do not cache.
- Replaced overlapping legacy insight/gap/suggestion calculations with adapters. Preserved existing conservative discovery ranking and explicit repeated-basic override after regression caught altered shopping choices.
- Existing Insights UI now uses grounded counts, readiness, rediscovery, gap evidence and explicit Explore action. Durable dismissal uses the existing profile document and a dedicated transaction. Closet header links to Insights.
- Deterministic stylist analysis and owned-combination responses make zero model/provider requests. Original shopping path remains available for explicit product search.
- 50 analysis benchmark scenarios + 21 stylist checks passed. Focused old/new regression: 130 tests passed. Mobile shopping regression: 16 passed. UI routing tests cover no automatic search, exact selected ID, deleted ID rejection and clearing previous selections.
- Initial full regression exposed four Functions/two mobile ranking failures; corrected ranking behavior without changing those existing tests. Full final rerun pending.
- Node performance (5 samples/size) is in `[local path]`; cold medians 1.89–62.49 ms, warm 0.08–1.89 ms for 10/50/100/250/500 garments. Native timing not inferred from this.

## Local iOS underway

- Isolated `[local path]` runtime, simulator `[local identifier]`, app `com.kasat.aura`, Metro 8096; Firebase auth19298/functions15811/firestore18899/storage19709. Fail-closed fixtures in `[local path]` intercept paid transports.
- Existing test inventory/profile/history backed up privately in `[local path]`; restore with `node [local path] restore` after acceptance. Local rate windows separately backed up; global credits were not reset.
- A: Closet → Insights shows four owned garments and two validated combinations; zero provider/model requests on opening.
- B: Rediscover Oxford shirt now returns a structured card containing that exact ID and owned trousers/footwear; zero provider/model requests. Fixed route encoding and Expo parameter carry-over discovered in this actual flow.
- C: Actual gap evidence cites explicit formal preference, athletic footwear, and owned supporting IDs.
- D: Explicit Explore calls one synthetic Channel3 search; displays authorized fixture loafers at listed USD65 and measured two compatible combinations. Zero live credits/model requests.
- G: Dismissal persisted in profile; full app restart in progress to verify reopening.
- Evidence screenshots A/B/C/D stored under `evidence/`. Remaining E/F/G(reopen)/H/I/J, security checks, final tests/lints/export and engineering review/report.

## Simulator completion and corrections

- A–J exercised on the actual local iOS app. E saved one authorized fixture garment through the review/edit UI, increased owned inventory 4→5 and validated combinations 2→4, and removed the formal-footwear gap. The staged photo commit was replayed independently during rules debugging; final ownership/metadata save was done in the app. Full relaunch retained the saved image.
- F deleted Oxford shirt through the actual item actions and confirmation; inventory and supporting IDs immediately dropped it. I returned an owned-only structured outfit and H correctly concluded no established purchase gap. J showed a helpful empty state with no commerce calls.
- Add-item issues found independently of the new analysis: unstable focus callback cleanup repeatedly saved/cancelled drafts; photo selection deleted the still-active draft; failed uploads retried on form renders; large photo/final-save writes exceeded the Firestore 1,000-expression limit. Fixed focus lifetime, active-draft preservation, explicit retry gating and equivalent compact rule checks (reusing the shared scalar validations). No rules were relaxed for media ownership or retention.
- Regression evidence: focus and active-draft tests failed before their fixes, then passed; failed-upload test verifies edits do not retry, while explicit retry does.
- Latest focused intelligence: 59 scenarios +21 agent checks pass. Initial full final pass: 776 Functions /431 mobile; final rerun after added cases and corrections is underway.
- Security: 12 new preference checks, 8 photo schema/permit checks, 24 existing beta rules/storage/rate-limit/deletion checks and 11 prior mixed-shopping ownership checks passed. Rerunning on final rules.
- All provider transports remain fixture-only: one explicit synthetic Channel3 search, zero live credits and no OpenAI transport requests observed so far.

## Final acceptance

- Final validation: 790 Functions tests /54 suites, 432 mobile tests /71 suites, 61 wardrobe benchmark scenarios, 24 wardrobe-agent checks and the existing 39 stylist-shopping scenarios passed. Typecheck, Functions build, both lints (zero errors), iOS export and whitespace review passed.
- Security totals: 26 repeatable wardrobe/save checks +8 additional staged-photo checks +24 beta checks +11 shopping ownership checks = 69 passing. The new guarded script covers the actual 36-field staging and 49-field final-save schema and owner/dismissal rules.
- Final E run supersedes the initial replay-assisted save: a fresh Photos upload and actual AURA edit/Save Changes succeeded without a database replay, with 4→5 owned pieces, 2→4 combinations, no remaining gap and image retained after relaunch. Metro was restarted to clear a stale bundle. Final B/F/H/I/J were rechecked; F removed the selected fixture ID and H reported exactly five owned pieces/four combinations.
- Final review added persisted catalog identity/selected-size duplicate coverage and routed all thirteen exact requested stylist questions. Color-coordination counts are backed by checked combinations; rediscovery with missing history asks for a selection instead of guessing.
- One synthetic Channel3 search; zero OpenAI/SerpApi/live provider requests, zero live credits. Global reservation stayed 10→10. No provider retention/polishing/deployment/push/billing changes.
- Restored 28 original local items, profile/history and 115 original rate windows; removed 63 task-created rate windows. Stopped app, Metro, image server and Firebase emulators after state export.
- Acceptance report: README.md with thirteen verdicts; FILES.md records 42 implementation/test files relative to the 944-file baseline. Local checks PASS; production readiness PARTIAL with the existing live/freshness/permission/release requirements clearly separated.
