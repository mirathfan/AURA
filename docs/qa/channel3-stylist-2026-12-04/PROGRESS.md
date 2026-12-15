> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# AI stylist shopping integration — 2026-12-04

## Scope and baseline

- Goal: integrate existing wardrobe-first stylist, grounded shopping, visual-search handoff, explicit budgets and mixed outfit ideas; preserve AuraCard geometry and all prior dirty work.
- Read AGENTS.md and the primary, shopping and visual acceptance reports. Baseline is 638 Functions tests / 403 mobile tests. Baseline source hashes are preserved locally in `[local path]`.
- **No additional paid Channel3, OpenAI or SerpApi requests are authorized.** All callable, model and provider acceptance tests will use local fixtures. No deployment/push/TestFlight/billing change; permanent provider-image retention stays disabled.

## Architecture audit in progress

- Chat has a legacy streaming route and an existing validated LangGraph/internal-graph stylist. `app/(tabs)/ai.tsx` routes prompts; `auraAgentActions`, `auraConversationContext` and chat persistence carry selected outfit and prior-turn context. Ordinary buying-advice prompts currently bypass the agent into deterministic wardrobe suggestions.
- `agentCallables` → `agentGraph` → intent/style memory/wardrobe retrieval → existing validated outfit generation → structured cards. Shopping should extend this boundary, not add per-product model calls or replace closet reasoning.
- Existing agent outfit items and action/saved-outfit normalizers assume every item has a closet ID. Mixed purchases require explicit source identity, exclusion from all worn/laundry/rotation paths, and lightweight saved references. Existing structured card geometry will be reused.
- Existing Channel3 normalization sets `lastUpdatedAt` to retrieval time. Current unauthenticated OpenAPI confirms `ProductOffer` exposes price and stock but no merchant verification timestamp. Free detail refresh alone cannot establish merchant freshness. Add separate retrieval/evidence states and honest listing-price/availability wording.
- Existing provider search, free details, category/image normalization, cache leases, consent, quota and personalized scoring will be reused. Visual similarity must hand off to the existing review/crop/consent flow; chat will never automatically send a private photo.

## Planned verification

- Shared freshness and integer-currency budgets; explicit intent/context; grounded backend orchestration; mixed source/persistence guards; subtle existing-card controls.
- Repeatable 35+ scenario fixture benchmark, full existing regressions, local iOS flows A–G with all paid transports intercepted and measured.
- Final acceptance report with fourteen separate verdicts and explicit distinction between fixtures and unperformed live model/provider evaluation.

## Implemented and under verification

- Shared provider/merchant offer evidence distinguishes retrieved listing data from merchant verification. Provider prices are labeled last listed; stale/unknown/unavailable prices cannot satisfy deterministic estimated budgets.
- Shared explicit shopping intent and integer minor-unit budgets; owned items cost zero; unknown/foreign-currency prices cannot count as zero.
- Feature-gated stylist boundary reuses the closet graph and existing shopping provider/scorer, with at most three searches and six free detail refreshes per turn. Fixture tests verify selected-look continuity, independent candidate price enforcement, own-only recovery, malicious text isolation and unchanged ordinary generation.
- Client routing/selected outfit context and chat/local-cache redaction are wired. Saved mixed ideas retain provider references and generic placeholders; catalog offers/photos are discarded. Backend wear and planning reject unresolved purchases before any writes; existing saves remain compatible.
- Shopping controls are added around the existing card. Canvas geometry is unchanged; external images use memory-only display. Explicit free refresh reuses the product sheet and existing consent-based Find Similar flow.
- Current narrow backend checks: 29 tests passing across shopping orchestration and action persistence. Full regression, benchmark expansion and actual local simulator flows remain pending.

## Simulator verification and corrections

- Full initial regression checkpoint: 695 Functions tests and 418 mobile tests passed; additional ownership and simulator regressions added afterward.
- A: ordinary closet graph returned three owned outfits; no shopping provider call during the marked flow. Local model transport remained fail-closed.
- B: optional $100 shoe replacement used the selected second look; two unrelated owned IDs stayed unchanged. Corrected a persistence guard that rejected safe image-free Channel3 references, and corrected legacy closet-only display wording.
- C/D: cheaper replacement and brown refinement retained occasion, budget and selected garments. Added a persistent comparison-price ceiling. Corrected Firebase `null` optional budget fields causing a false budget warning. Final brown result: $30 last listed, $100 total budget, $64.99 cheaper-comparison ceiling; cached search reused.
- Save: actual simulator Save Preference created a mixed outfit idea with two owned IDs and a generic unowned shoe placeholder plus provider reference. Provider image/price snapshots are absent. Existing preference memory performed one fixture embedding request; no shopping/model generation request was added.
- Review strengthened explanation/similarity baseline ownership validation and explicit budget precedence over generic shopping preferences. Three failing regressions reproduced these issues, then all 20 focused orchestration tests passed.

## Final verification

- Final Functions: **705 tests / 52 suites**, including **39 shopping benchmark scenarios**. Mobile: **424 tests / 68 suites**. TypeScript, Functions build, iOS export and both lint error checks pass. Root lint retains nine pre-existing warnings; Functions retains non-blocking non-null assertion warnings, mainly fixture tests.
- Actual simulator A–G completed with local Firebase and transport fixtures. H additionally reopened the conversation and retained the selected look/occasion for another shoe replacement; I opened a fresh work conversation with no shopping context or calls.
- F cold relaunch: saved idea shows a generic shoe placeholder, two owned pieces, unknown current price and explicit refresh. No provider request occurred simply reopening it.
- G: unavailable free detail refresh shows recovery guidance; stale offer fixture shows its old retrieval date and last-listed price, while budget eligibility requires refresh. Find Similar returns to image review with sharing unchecked, and sends no image request.
- Extended the older My Looks planner/controls to reject unresolved purchases. Saved detail Wear Today is disabled for ideas. Regression reproduced the old planning bypass before correction.
- Corrected attributed Channel3 offer validation to preserve the provider's supported buy link and merchant identity; spoofed hosts remain rejected. Generic 'Live pick/options' wording was changed to 'Catalog pick/Product options' to avoid implying fresh merchant verification.
- Eleven authenticated emulator security checks passed: own/cross-user access, legacy updates, mixed archive, immutable ownership/reference fields, unauthenticated call denial, mixed wear/plan rejection and forged closet ID rejection.
- Measured provider meter remains **10 → 10**, unchanged. Closet count remains **28 → 28**. Mixed saved idea retains no product price/image snapshots. Zero additional paid/live Channel3, OpenAI or SerpApi requests; all observed transports are fixtures.
- Final acceptance, sanitized evidence, changed-file hashes and screenshots are in this directory. Production release and live model-quality evaluation remain outside this task's authorization; provider-image retention remains disabled.

## Completed

Acceptance report finalized with fourteen separate verdicts: eleven local-scope PASS results; merchant freshness, live verification and production readiness remain PARTIAL. Emulator state exported to `[local path]`; app, Metro, fixture image server and emulators stopped. All 81 original local rate windows were restored with fixture usage added. Report links, source hashes and private-value scans pass. See `evidence/cleanup.json`.
