> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Wardrobe changes require an explicit choice

D-1 said “An evening gallery opening: I want the burgundy graphic tee to lead, with generous proportions. My sneakers are still in the wash.” No active outfit supplied a target. The old handler scored the whole request, treated a status report as permission and persisted in_laundry on d-graphic-tee. Sneakers were already unavailable. This was an actual item change in the synthetic account, independent of outfit generation. See [original incident](../live-intelligence-10b2-2026-12-07/FAILURE_ANALYSIS.md) and failing assertions (local evidence).

## Decision rules

- Information about washing or availability can exclude a garment in this chat. A preference or “don’t use” constrains selection. An outfit edit changes a look. None grants a persistent write.
- A question, correction, pause, unbound pronoun or “I just washed them” cannot mark an inferred favorite or recent item. A deletion request cannot use this path. A fresh explicit command is needed for a status change.
- Both legacy handlers use laundryIntent. An imperative yields matching choices only. Match every target token, reject foreign, deleted or malformed IDs, distinguish duplicate labels, clarify zero or excessive matches. Even one match requires a tap. No silent best-match selection.
- The current chat, user, latest offer, chosen ID, proposed action and revision must still agree. confirmChatLaundry checks auth and reads the exact user item again inside a transaction. It compares identity, timestamps and status on each retry. It skips a no-op. An owner can still edit their own item through ordinary closet controls.

## Evidence

Native remark (local evidence) and follow-up (local evidence) left the tee clean in the emulator snapshot (local evidence). Neither invented available shoes. An explicit request for Dark Indigo Straight Jeans produced this offer (local evidence). The pre-tap record (local evidence) was clean. The actual tap (local evidence) changed only a-dark-denim in the post-tap inventory (local evidence). The later cold control (local evidence) excludes the jeans even when the replay proposes them.

The synthetic legacy laundryState field remained clean. Both normalizeLaundryStatus and laundryStateForItem prefer canonical laundryStatus. Existing status and audit fields were updated. No migration or alternate truth was added. The revision is a concurrency check, not a credential. The offer check is local to the current client. Cross-device revocation during an already committing transaction remains unverified.
