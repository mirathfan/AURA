> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Local Release performance

The isolated iOS 27.2 simulator uses scheme AURA, workspace `[local path]`, demo project`demo-aura-local`, local Auth/Firestore/Storage/Functions and synthetic credentials. The QA-only Release emulator override and command/metrics bridge are excluded from shipping source. The shipping Release guard is preserved. No signed/distributed build or production data connection was made.

Final native Release build after the offline correction:51.207 s, 0 errors, 124 warnings. Final Debug after the same correction is recorded in native-debug-offline-final (local evidence). All iOS/Android/web exports pass; the final export took 110.48 s using public demo Firebase values only. The first earlier export without public Firebase configuration failed initialization and was corrected by supplying demo values, not production secrets.

|Behavior|Evidence|
|---|---|
|Cold/auth restoration|Online synthetic account restores; offline Release restores 1,000 cached garments and subsequently confirms all 1,000 after reconnect|
|Warm foreground|Two same-PID background/foreground cycles recover UI|
|Home readiness|Candidate JS start→server inventory 3.116 s; Home observed≤10.339 s, an automation upper bound|
|Closet sizes|0/10/50/100/250/500/1,000 native counts verified separately in Debug and Release|
|Search/filter|Item 63 found below old 300 cutoff; Shoes 250; details and authorized images open|
|History reopen|1,000-message history opens latest 100, pages earlier and returns latest without accumulating full history|
|Navigation|Five fixed Wishlist/Explore cycles preserve Home and listener count|
|Recovery|Socket errors show recovery text; upload/read deadlines bound callers; offline cache survives cold restart|

Release has no observed startup crash, blank-screen loop or debug overlay in the exercised flows. Incorrect `exp+aura` automation URL was rejected because the app registers`aura`; normal launch already loaded the correct Metro endpoint. This was a harness attempt, not a supported deep-link regression. Real universal links, federated redirects, physical frame times, native photo processing and OS memory pressure remain unverified.

Simulator Debug memory is substantially larger than Release. Do not treat export/build success or the simulator heartbeat as physical-device performance certification. AuraCard source/geometry hashes are checked against the private checkpoint.
