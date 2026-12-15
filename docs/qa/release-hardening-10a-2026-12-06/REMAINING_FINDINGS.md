> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Remaining findings

The exact six identities come from Phase 9 `DEFECTS.md` R01–R06, not its executive summary.

|Finding|Independent reproduction / root cause|Correction and validation|Verdict|
|---|---|---|---|
|R01 · Debug bulk inventory stall|1,000→0 admin replacement reproduced in Debug and Release; database commits ~0.25 s while JS stalls. 413/418 Hermes samples in SDK document changes.|Pinned SDK incremental limbo checks/equal-string shortcut, coalesced publication, consistent query capacity, focus/completeness gating and bounded similarity matching. Native matrices and differential SDK oracle pass. Seconds-long hitches remain.|PARTIAL|
|R02 · Unbounded remote conversation history|Original real client reads all 1,000 messages; mixed number/Timestamp ordering independently fails.|Two type-scoped bounded queries, cursor pages, bounded visible/context windows, scoped hydration token and stale-account guards. All six history sizes plus mixed 250-message chronology pass.|PASS|
|R03 · Inconsistent wardrobe capacity|Authenticated 1,000-item styling rejected at 500 cap; Home/Profile used 300.|Shared supported bound 1,000 with sentinel 1,001; model candidate bound remains 8/default, max 20. Real callable now HTTP 200, correct totalOwned1,000.|PASS|
|R04 · Profile partial counts labelled totals|Native Profile showed 300 Closet items/Unworn for 1,000.|Only complete server snapshots support totals; cached/truncated states are explicit. Native corrected Profile 1,000/1,000; offline counts remain loaded data.|PASS|
|R05 · Measurement units relabel values|Two red tests reproduce relabel-only and stale advanced-fit mirrors.|Numeric cm↔in/kg↔lb conversion, six-decimal storage and two-decimal display; numeric fit fields synchronized, apparel sizes/nulls preserved, ambiguous text retains old unit. Ten tests plus native save/reopen pass.|PASS|
|R06 · Safe-fetch DNS/redirect deadline gap|Three red tests expose DNS and body/redirect extensions beyond requested timeout.|One overall deadline, late-DNS guard, transport cancellation and body cleanup. Thirteen tests pass; SSRF DNS pinning preserved.|PASS|

## Additional confirmed corrections

**R07 — upload deadline.** Firebase retry clocks alone do not abort a socket awaiting its first response. Uploads now have a 60-second deadline with task cancellation; URL reads have 20 seconds; SDK retry budgets 30/15 seconds. Four tests and actual native XHR interruption pass. Node Firebase FetchConnection cannot abort; metadata reads expose no cancellation handle, so callers are bounded but read-only sockets can outlive them.

**R08 — retained Home screens.** Empty Wishlist→Explore used replacement navigation, retaining previous tab stacks and adding two subscriptions per cycle. `dismissTo` returns to the existing Home. A real Expo Router red/green regression preserves Home state and one stack entry; five native repeats stay at 9 subscriptions.

**R09 — offline cache replacement.** A cold offline SDK empty snapshot overwrote MMKV and suppressed later disk hydration. Non-authoritative empty snapshots no longer erase inventory; limited/filtered queries cannot replace the whole-closet cache. Confirmed empty server snapshots and optimistic deletions still work. Three red/green tests and native cold offline 1,000-item launch/reconnection pass. Incomplete Closet data no longer produces a starter-closet assessment.

## Remaining release findings

- **P2 R01:** 2–3-second observed JS hitches remain. The 1,000-item bulk path is much better, but is not a frame-budget pass. Further SDK/view profiling and representative physical Release measurements are required before treating responsiveness as closed.
- **P2 M01:**  native long-session physical footprint grows 151.3→495.2 MiB. Small unattributed leak entries are not enough to explain this. The confirmed navigation retention fix passes its repeated workload; a full post-fix plateau and physical-device budgets remain unverified.

No new P0/P1 remains confirmed in this local scope. Deployed Auth expiry, IAM/indexes/schedulers, provider budgets, legal approval and 36 live-quality turns are external release gates rather than re-labelled local defects. Do not silently close them.
