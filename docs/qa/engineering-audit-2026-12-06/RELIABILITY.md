> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Reliability and recovery — 2026-12-06

## Actual bounded failures

Failure evidence (local evidence) records seven authenticated/negative requests. Provider responses were controlled fixtures; live requests and spend were zero.

| Failure | Observed result |
|---|---|
| Provider429 | Bounded callable error,1 intercepted request,0 outfits;~1,646 ms |
| Provider500 | Bounded callable error,1 request,0 outfits;~107 ms |
| Provider503 | Bounded callable error,1 request,0 outfits;~115 ms |
| Invalid model JSON | Error,0 fabricated outfits;~64 ms |
| Consent revoked during request | Request aborted/discarded;0 outfits;~138 ms |
| Provider body/request deadline | Error at ~60,126 ms;1 request; no unbounded SDK retry |
| Expired JWT in emulator | Emulator accepted modified expiry with 200; **FAIL as an expiry assertion**, production rejection UNVERIFIED |

The first six failures retained safe state. Generic `INTERNAL` messages for provider status are recoverable but could communicate retry expectations more clearly. The expired-token case is an emulator limitation, not proof that production authentication accepts expired tokens.

## Coverage by evidence type

| Scenario | Evidence and limitation |
|---|---|
| Empty catalog / disabled visual service | Actual iOS error/retry to controlled result; no invented product |
| Storage partial failure | Integration handler tests preserve retirement and retry; ordinary authorized photo persisted independently |
| Concurrent save / deletion / upload | Actual Firestore/Storage barriers in photo-ingestion-race and media safety scripts; ownership/fences enforced |
| App termination/relaunch | Native session restored; Debug bulk update stall recovered to correct empty Closet |
| Consent withdrawal | Native Privacy screen and blocked AURA screen plus emulator record and no new generation ledger events |
| Duplicate wear / search | Actual8/4 concurrent callable requests, exactly-once wear and one search lease |
| Stale cache / unmount / account switch | Failing-before subscription and profile hook tests; real logout/sign-in checked |
| Profile save races | Actual concurrent protected writes403/200; sequential200/200; native saved 172 cm persisted |
| Slow network | Controlled65 s provider delay terminated at 60 s; this is backend transport evidence, not physical radio conditioning |
| Interrupted photo processing | Native fixture503 path preserved original/manual recovery; 23 integration race checks cover cancellation/termination boundaries |
| Whole-device airplane mode / intermittent radio | Not equivalent to fixture failures; native radio-level behavior remains unverified |
| App backgrounded during generation / killed mid-upload | Unit/integration guards checked; exact native interruption windows remain unverified |

## Development startup and deep links

Metro stale bundles required a full local cache restart before verifying changed code. iOS automation sometimes lagged or lost its connection; an unreachable automation transport alone was not called an app hang. The confirmed bulk-update stall was separately sampled in Hermes. Incoming URL handling bounds input length to 8,192 bytes and rejects/normalizes unknown paths; malformed/second-encoded URL tests remain in the full suite. Expo Router's installed query parsing uses URLSearchParams on the traced native path. A vulnerable transitive decoder reproduction does not demonstrate exposure through that path.

Recovery jobs persist due times and bounded attempts. Indexing has4 global slots,40 jobs per sweep and 8 non-quota attempts. Quota deferral does not consume another provider attempt. Account deletion locks access immediately and waits 10 minutes before final verification. Cloud scheduler/event delivery and repeated native interruption tests still need an isolated deployed rehearsal.
