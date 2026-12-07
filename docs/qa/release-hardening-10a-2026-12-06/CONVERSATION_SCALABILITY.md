> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Conversation scalability

**PASS for supported stored messages and local verification.** History is retained in Firestore. Latest/older pages return 100 messages; each numeric/Timestamp query reads at most 101, so mixed legacy storage costs≤202 documents per page (plus one boundary-document read for a legacy cursor). Historical pages are explicit. Visible active state≤200, historical page≤100, retained selected context≤100, combined model context≤400. The in-flight dedupe Map is bounded 16 with 15-second caller timeouts. Late responses cannot overwrite another account or route; obsolete results do not populate accepted-page caches.

|History size|Verification|
|---:|---|
|10/50/100|Full history fits first page; IDs, ordering and references preserved|
|250/500/1,000|Paged traversal retains every unique ID without duplicates or deletion|
|Mixed legacy 250|Original numeric/Timestamp query misordered chronology; corrected two-query merge passes|

At 1,000, warm Node/client first load changed 163.08 ms/1,000 returned →65.135 ms/100 returned. This includes emulator access and stubbed local cache writes, not native display latency. Native Release opened the 1,000-message thread at 900–999, paged backward through 800/700/600/500/400, returned to latest, and opened a clean new chat. Active-page memory remained bounded.

Regression coverage preserves owned garment IDs, selected historical outfit save targets, previous instructions, negative feedback, one-turn behavior, pagination retries, scope cancellation and saved-outfit mutation targets. Stored messages without `createdAt` were already excluded by ordered queries; malformed timestamps and arbitrary legacy formats are not newly certified. Nanosecond mixed-type edge cases beyond the tested fixtures remain a migration review concern.

Run `node scripts/test-chat-pagination-emulator.cjs` with the documented demo hosts and private `AURA_AUDIT_ROOT`; mobile suites include `aiChats.pagination`, `useChatHistoryPage`, `useAuraChatHydration` and `auraOutfitSave`. Real emulator results (local evidence) are separate from the 36 unverified live-model quality turns.
