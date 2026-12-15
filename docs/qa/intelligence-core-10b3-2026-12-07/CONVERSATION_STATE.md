> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Chat scope, persistence and cancellation

The wardrobe is persistent. The styling brief belongs to one chat. Scope is reconstructed from the signed-in account, active chat, stored assistant responses and the current user message. An ignored late completion cannot become the visible selection in another chat.

|Observation|Decision and proof|
|---|---|
|H-1 walking → H-2 five-minute taxi transfer|Replace superseded activity. Retain the same trousers and shoes. The stored brief drops walking.|
|I-1 temporary white → I-2 normal palette|Do not treat the verb “work” as an office event. Release the shirt lock and apply the user's ordinary preferences again.|
|D-1 shoe unavailable|Retain a scoped exclusion. No mutation is inferred.|
|J-1 shopping → J-2 own clothes|Carry the uniquely named dark jeans when no look exists. Discard authorization for discovery.|
|Carousel selection|Write selectedCardId inside the source response. Rehydrate the matching card on return, including the page position.|
|Repeated save|The existing save identity maps the same composition to one record. The second response reports an existing save.|
|Old reply during a switch|Delay the fixture by 5.2 seconds, switch to another chat and ask for the missing skirt. The later snapshot preserves that chat’s clarification. Returning recovers the earlier valid set.|

Stored briefs (local evidence), early snapshots (local evidence), readback (local evidence), controls (local evidence) and session rules tests (local evidence) support these checks. No new top-level Firestore collection or new access grant was required. Existing response map storage carries the selection.

Staleness checks protect the visible chat. They do not imply cancellation of a remote request already in flight. A lost write during an offline device switch, simultaneous actions from multiple devices and a forced native network retry remain unverified. A failed selection sync is logged. Do not infer cross-device consistency from a successful online relaunch.
