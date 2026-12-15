> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Sustained local stability

**PASS for completed duration and exercised workload; memory remains PARTIAL.** The principal Release run used one PID13946. Wall duration 35.6688 minutes;316.574 seconds of blocked automation/Mac-lock interruption excluded, leaving **30.3926 instrumented minutes**. No app crash was observed. This is one sustained run, not hours of stress testing.

The interaction ledger contains 8 cycle entries, of which the first 2 belong to preliminary builds and are excluded from the principal duration. The principal run repeatedly exercised Home, 1,000-item Closet, search/filter/details/images, paged 1,000-message history, fixture outfit generation, editing, saving, Calendar, Wishlist, shopping and financial values. Two warm background/foreground cycles preserved PID. A shoes edit replaced the targeted garment while keeping the other three references. Rapid Save taps produced exactly 1 new saved outfit. A plan for tomorrow appeared in Calendar. Shopping 119-dollar fixture metadata and later authorized local product photograph were independently inspected.

Foreground heartbeat maximum 1.564 s persisted through the main run; no progressive new maximum was observed. Twenty additional tab transitions plateaued at 28 subscriptions after visiting screens. Later targeted testing exposed duplicated Home stacks in the empty-Wishlist return path; that correction was repeated five times with 9 stable listeners. Offline cold launch separately exposed the cache race; corrected native launch and reconnection retain all 1,000 garments. Upload socket retention was separately reproduced and fixed with a native cancellation probe.

The main long run predates the last three targeted corrections. The relevant failed workloads were repeated after each fix; a second full 30-minute run of the final binary was not performed. Physical footprint grew 151.3→495.2 MiB (peak 630.0); no stable plateau or absence of native leaks is claimed. Earlier missing fixture product thumbnails were a provider-fixture mapping defect; corrected mapping renders an authorized loopback image. This was not live catalog imagery.

Evidence: start (local evidence), end (local evidence), memory trend (local evidence), listener repeats (local evidence), fixture photograph (local evidence). Raw 100 ms heartbeat events, 2 s process samples and native profiles remain private.
