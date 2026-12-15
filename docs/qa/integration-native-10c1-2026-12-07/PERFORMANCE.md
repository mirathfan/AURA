# Stability and memory

## Original run · FAIL

The first run completed 443 stages over 40 cycles in 1,961.8 active seconds. In cycle 40, switching to the large wardrobe triggered a native unmount assertion for the partial-count paragraph. Two navigation stages failed. The application restarted. The final memory sample therefore belongs to a different process. [Crash summary](evidence/first-crash.json) and [first-run samples](evidence/stability-samples.json).

## Corrected run

The same corrected native process ran for **1,841.9 active seconds** (30.7 minutes), across 46 cycles. The timer counted active process time and excluded the automation handoff. The run switched accounts, mounted closets, reopened conversations, edited footwear, undid changes and declined shopping. The largest wardrobe in the timed session had 320 items.

The existing 40-request daily limit rejected new generations on two cycles. The app displayed a recoverable error, and no request passed through to a provider for those rejected turns. After confirming the limit, the run completed 33 additional cycles using existing conversations. These exercises made 0 generation requests. The quota was never raised. [All cycle results](evidence/repeat-cycles.json) include the two unsuccessful cycles.

Of 282 mounted-screen observations, 141 were closet observations. No foreign-account watches appeared and the maximum was 1 copy per listener key. The Firestore comparison checked 138 observed turns and found 0 mismatches. [Corrected session](evidence/repeat-stability.json), [samples](evidence/repeat-samples.json), [turn-by-turn persistence comparisons](evidence/repeat-history.json).

The 320-item wardrobe normally finishes loading before it reaches the display cap. A separate 1,001-item fixture exercised the exact truncation condition. It alternated with a ten-item wardrobe for 20 mounted-header checks, in the same process. The closet displayed 1,000 items and the partial warning for the large account and ten items without the warning for the small one. [Boundary checks](evidence/closet-boundary.json).

## Memory and latency · PARTIAL

| Simulator Debug measurement | First run | Corrected run |
| --- | --- | --- |
| RSS at first and last sample | 455.6 / 479.0 MiB, across two processes | 204.3 / 793.9 MiB, one process |
| Peak sampled RSS | 648.9 MiB | 820.5 MiB |
| Median RSS in first and last five minutes | 433.7 / 300.1 MiB | 580.8 / 735.9 MiB |
| Physical footprint at snapshot and process peak, as reported by vmmap | 846.8M / 882.0M | 1.0G / 1.1G |

![Corrected Debug simulator RSS over active minutes](evidence/repeat-memory.svg)

After the separate 1,001-item boundary test, RSS measured 77.7 MiB back on the ten-item closet. This measurement is outside the timed run. macOS can compress or page out resident memory. This observation cannot establish how much memory the app released.

[Memory measurements](evidence/memory-footprint.json). A single Debug simulator session cannot distinguish a leak from retained caches or establish a safe physical-device memory budget. The corrected process's high footprint warrants a Release-device run with Instruments before external distribution.

The first run’s mounted-turn median was 1.80 s. The wall-clock p95 of 55.27 s includes host suspension, with six observations above one minute. All provider responses were replayed locally. These timings do not establish live provider latency or a release-device service level.
