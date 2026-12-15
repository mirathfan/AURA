> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Wardrobe purchase and usage intelligence — December 5, 2026

## Scope and baseline

Implement the attached purchase-history/recorded-value/cost-per-wear goal. Preserve the six earlier integration phases and existing dirty branch. Baseline: 930 Functions, 446 mobile tests and 107 security checks. Private source snapshots/hashes are in `[local path]`; the original local emulator state was exported to `[local path]` before any QA mutations.

No live provider/model requests, paid credits, deployments, remote pushes, TestFlight, billing changes, recurring production jobs, notifications, bank integrations, permanent provider images or AI photo polishing. Financial calculations must not depend on unresolved provider permissions or merchant freshness. Restore the original local QA inventory after testing.

## Audit findings

- Existing `priceAmount`, `price`, `purchasePrice`, `retailPrice`, `estimatedValue` and `priceSource` have overlapping meanings. Product-link imports can populate these values. None alone proves actual spending. Existing optional price entry has no explicit confirmation status and rejects known zero values.
- Wishlist confirmation already captures actual amount, currency, date and stable import identity. Its purchased state remains separate from a reviewed owned garment and can supply a trusted migration source when associated records match.
- `wearCountSinceWash` is a laundry counter, not lifetime history. Manual item wear and generic outfit wear update this counter without an authoritative event. The agent creates `wearEvents`, `outfitEvents` and item metadata in separate writes; its check-then-write can race. Daily calendar documents overwrite the visible outfit. Calendar undo currently clears the projection without reversing counters.
- Reuse the existing `wearEvents` collection with transactional event/summary updates and explicit undo. Preserve daily calendar projections, learning/consent boundaries and legitimate distinct wear actions. Historical daily/agent records require deduplication, not addition of unrelated counters.
- Existing Wardrobe Intelligence already excludes unowned/draft/deleted records, provides contextual compatibility and labels incomplete wear evidence. Extend its Insights entry and existing item editor/details rather than adding a main tab or changing AuraCard geometry.

## Completed implementation sequence

1. Shared deterministic money, purchase, per-currency aggregates, cost-per-wear, target and hypothetical/outfit calculations.
2. Private canonical purchase records and transactional wear events/summaries, validated callables, bounded legacy backfill, wishlist handoff and rules.
3. Optional purchase editing, purchase history and subtle value/usage sections, monetary privacy setting and deterministic stylist answers.
4. At least 50 independent benchmark cases, full regressions/security/performance/builds and actual iOS A–M.
5. Restore QA state and produce sixteen verdicts plus the consolidated seven-phase inventory and release gates.

All achievable local work is complete. The final evidence, sixteen verdicts and seven-phase inventory are in [README.md](README.md).

## Final implementation and verification

Added canonical purchase records, integer minor-unit money arithmetic, per-currency analytics, event-based wear summaries and transactional undo. Added optional purchase editor, Insights purchase history, garment wear history, hypothetical shopping cost per wear, separate outfit values and deterministic financial stylist answers. Prior dirty work remains preserved.

Focused benchmark: 75 arithmetic/coverage scenarios pass. Financial stylist: 23 checks pass. Client retry/account isolation: 7 pass. Final full regressions: 1,029 Functions tests across 60 suites and 468 mobile tests across 74 suites, all passing.

Local security: 38 financial checks, 38 wishlist, 34 save, 11 ownership and 24 beta checks passed in their latest runs, including the final financial security rerun. The new server-only wear guard required reducing duplicate scalar validation to remain within Firestore’s 1,000-expression limit on large saves. TypeScript, Functions build, root/Functions lint, iOS export and final whitespace checks passed. Existing lint/dependency warnings remain documented.

Native iOS build and iOS JS export passed. All A–M financial flows have actual simulator evidence, with authorized photo-draft assistance for inaccessible native image selection. Verified $120/24=$5, edited $96/24=$4, unknown/advertised exclusion, listed $89 versus confirmed $60 once, separate outfit costs, deterministic value/wear/target replies, account isolation, relaunch, undo and refunds/returns. Twenty-two historical wears were recorded through the authenticated implementation after two UI events; summaries were not seeded.

Simulator testing exposed and corrected legacy financial-query routing, financial conversation-context privacy, named-garment resolution and returned-item wear display. Three initial model retry attempts and one background photo-ingestion attempt were blocked by the local harness. Final financial chat and both legacy route checks added zero provider/model attempts. The phase consumed zero live credits and made zero live provider/model requests.

Original emulator state was restored from `[local path]`. A fresh export matches all 184 Firestore document payloads regardless of order and all eight Storage objects by name, metadata and bytes. Both original accounts retain their identity/credential fields; Firebase normalizes session bookkeeping on import. The original 17 owned items and three wishlist documents remain, with no financial fixtures or new financial collections. The app is left stopped; the original export is retained privately.

Production readiness remains PARTIAL: provider retention rights, fresh live quality/freshness checks, push delivery, production load/deployed configuration and physical-device/accessibility audits remain. No unrelated feature work was started.
