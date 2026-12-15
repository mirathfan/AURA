> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Network and application recovery

**PARTIAL overall; exercised local transport scenarios pass.** Tests use real Firebase SDK/AURA client modules and loopback TCP proxies in addition to mocked provider responses. The native bridge only invokes shipping APIs with synthetic accounts; it is excluded from shipping source.

|Scenario|Observed result|
|---|---|
|Cold launch with all Firebase services stopped|Initially reproduced empty SDK cache replacing disk inventory. Corrected Release retains 1,000 loaded garments; no blank/crashed app|
|Emulator restart|Same running Release process returns to confirmed 1,000-piece inventory;10 active subscriptions|
|Upload socket held open|Native XHR caller fails at 60.419 s; proxy observes socket close at~60.391 s, including backgrounded app|
|Upload connection reset / recovery|Bounded failure 30.096 s; subsequent authorized 22,101-byte PNG upload 220 ms|
|Metadata read held / recovery|Caller deadline 20.015 s; next read 46 ms. Firebase exposes no read cancellation handle|
|Generation connection reset|Native error message and Retry observed; retry yields structured four-owned-item fixture outfit|
|Lost save acknowledgement|Server writes once, client sees error; retry returns alreadySaved and adds 0 records|
|Rapid Save taps|One new saved-outfit record from two taps; original saved data retained|
|Shopping request during account switch|Pending request followed by n0 Home/empty chat; old account content does not overwrite it|
|Item creation connection loss|Real native write adapter rejects in 34 ms before commit; no item created|
|Termination while preparing item write|Held native request socket closes on termination; no unconfirmed item exists after reopening|
|Successful item retry / reopen|Valid shipping-adapter write confirms in 74 ms; after app termination/relaunch native count 1 and independent Admin read confirm exactly 1 record|
|Background/foreground|Two observed warm cycles preserve PID and recover active UI; upload deadline also expires safely in background|
|Provider 429/500/503, invalid JSON, consent revocation, 60 s timeout|Controlled failures return safely; no live provider transmission|
|Expired Auth token|Emulator accepts modified expired JWT with HTTP 200; production expiry rejection remains UNVERIFIED. Normal authenticated recovery HTTP 200|

The malformed first item fixture omitted `wearCountSinceWash`; rules rejected it. The private fixture was corrected, with no rule change. One relaunch automatically selected the QA default account; recovery was repeated under the explicit original synthetic account. This was harness behavior, not a confirmed cross-account app defect.

Uploads use resumable-task cancellation plus a 60 s deadline, SDK retry windows 30 s upload/15 s operation, URL read deadline 20 s. Node SDK `FetchConnection.abort` is unsupported; only actual native XHR proved socket cancellation. Read-only metadata requests and some callable transport sockets can outlive caller deadlines. No automatic duplicate save is introduced; user retries reuse idempotency keys. True radio loss, signed identity-provider reauthentication, OS termination timing and deployed token verification remain physical/cloud gates.

Evidence: transport (local evidence), native probes (local evidence), provider faults (local evidence), offline after (local evidence), reconnection (local evidence). The private transport harness uses Functions 15812→15811 and Storage 19710→19709, modes pass/cut-before/cut-after/hold. Do not run the Node harness while the native proxy owns these ports.
