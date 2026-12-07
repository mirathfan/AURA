# Profile switching and recovery

**AURA can change accounts without restarting.** On the published baseline, switching from A’s 31 items to G’s 320 stalled while the emulator logged a WebChannel Listen transport error. Inspecting only the authenticated UID was insufficient. The verification now checks the mounted user, visible inventory and persisted data separately.

Local Firestore sessions now use long polling. Production still calls the same `getFirestore(app)` initialization as before. The emulator can occasionally leave a privacy listener without a server-confirmed snapshot after an identity change. This was observed even though the emulator document contained current acceptance. AI stayed disabled. Reconnecting restored a server-confirmed read with no change to the consent document. The privacy gate now exposes Retry for that pending state. It restarts the local connection on explicit retry and resubscribes. In production, Retry resubscribes without resetting the transport. A cached setting, an error, a previous owner’s choice and a pending write cannot authorize AI.

## Subscription counts

The same inventory query was registered seven times on A and three times on G and B, depending on which screens were mounted. The same owner/date daily outfit also had two active registrations. These were SDK callback registrations. Firestore can multiplex them onto an underlying target, so the counts do not establish a corresponding number of billed reads.

The two read paths now share an SDK subscription for the same owner and exact query. Inventory keys include the filter, sort and limit. Daily-outfit keys include the owner and normalized date. A new consumer gets the latest snapshot while the source is active. The last consumer releases it. Errors release the entry so a later subscription can retry. The independent account, query-limit, date, teardown, replay, empty-result and error cases exercise these boundaries.

| Matched account sequence | Active SDK callbacks before | After | Largest identical group before | After |
| --- | ---: | ---: | ---: | ---: |
| A, 31 items | 17 | 10 | 7 | 1 |
| G, 320 items | 10 | 7 | 3 | 1 |
| B, 10 items | 10 | 7 | 3 | 1 |
| A → G → A repeat | 17 → 10 → 17 | 10 → 7 → 10 | 7 → 3 → 7 | 1 → 1 → 1 |

On the final six-switch matrix every registered user-scoped callback belonged to the active account. Counts balanced against attaches minus unsubscribes at each sample. In one switch to G the instrumented device needed a read-only privacy Retry. All 320 items then loaded in the same app process. No consent was granted by the test. In a separate deliberate interruption, the same button restored the 31-item account, made zero generation or catalog attempts, and left the original accepted revision and document update time unchanged. [Privacy retry receipt](evidence/consent-retry.json) · [Pending screen](evidence/consent-pending.jpg)

## Ownership and interrupted work

- A → G → C → H → A and G → B → A → B exercised small and large closets. B showed zero prior messages and no selected outfit when revisited. G and A showed their own hydrated histories.
- An in-flight fixture request crossed an auth change. G hydrated 320 items, with no previous-account garment IDs observed on G. Logging out during an offline read and immediately signing into B recovered its 10 items.
- With Firestore offline, a previously uncached account produced a profile error. After connectivity returned, tapping the visible Retry button loaded I’s 32 items. A simulated tap that did not change the screen was recorded as unsuccessful before Maestro activated the actual control.
- Two synthetic users were seeded with different purchase totals. Screen-reader output from Purchase history showed A’s marker, then B’s, then A’s again. The other account’s marker was absent from every captured view. The [receipt](evidence/financial-isolation.json) omits amounts.

[Native turns and transitions](evidence/native.json) · [Subscription measurements](evidence/subscriptions.json) · [Network failure](evidence/network-error.jpg) · [Recovered screen](evidence/network-recovered.jpg)

These checks concern one debug client and synthetic emulator accounts. They do not establish production-network behavior or the absence of all transient frames on every device.

## Sustained session

The same app process stayed active for 917.64 seconds. Sixteen navigation samples alternated Purchase history and Closet with returns to AURA chat. At the end, A → G → B → A hydrated 320, 10 and 31 items without a restart or provider request. Each sampled watch belonged to the active account. No identical watch accumulated.

An independent observer collected 1,266 snapshots, including 1,242 with a mounted chat. It found zero mismatches between the authenticated and mounted users and zero foreign wardrobe references in visible chat or selection. The observed nonempty thread was found under its owner. A final database audit across all ten synthetic profiles inspected 46 assistant messages in 21 chats, 172 owned garment references and 9 purchase records. None referenced another owner's garment or purchase. These are sampled and persisted-state checks. A frame-by-frame display audit and a multi-hour soak were not performed. [Session and ownership receipt](evidence/session.json).
