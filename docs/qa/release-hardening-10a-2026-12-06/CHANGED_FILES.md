> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Changed files and preservation

The Phase 10A delta is relative to the private checkpoint, not Git HEAD: the repository already contained extensive dirty work. No reset, clean, commit, push, deployment or production config change was performed. The private checkpoint has original index/worktree diffs, archive and 1,444 hashes. The original QA clone's1,071 archived files independently compare identical.

## Changes by purpose

- Inventory: pinned Firestore RN patch and differential performance test; shared 1,000 capacity; coalesced/cancellable item publication; durable offline cache protection; focus/completeness gating; bounded similarity result collection.
- Conversations: legacy-compatible cursor paging, visible/context windows, bounded in-flight dedupe and account/route guards; exact historical outfit mutations/saves.
- Profile: complete-versus-loaded statistics and consistent measurement conversion/mirrors.
- Network: shared safe-fetch deadline and native Storage upload/read deadlines wired into existing upload paths.
- Navigation: Wishlist Explore returns to existing tabs; real-router regression preserves state and stack depth.
- QA: fixture image mapping, seed schema correction and bounded authenticated emulator/transport/history scripts. No test-only command server or Release emulator override enters shipping source.

The machine-readable file list and hashes are in changed-files.json (local evidence). Full path list:

- `app/(tabs)/ai.tsx`
- `app/(tabs)/closet.tsx`
- `app/(tabs)/index.tsx`
- `app/(tabs)/profile.tsx`
- `app/wishlist.tsx`
- `functions/src/ai/wardrobeIntelligence/__tests__/wardrobeAnalysisPerformance.test.ts`
- `functions/src/ai/wardrobeIntelligence/__tests__/wardrobeCapacity.test.ts`
- `functions/src/ai/wardrobeIntelligence/hybridRetrieval.ts`
- `functions/src/shared/safeFetch.test.ts`
- `functions/src/shared/safeFetch.ts`
- `package.json`
- `patches/@firebase+firestore+4.11.0.patch`
- `scripts/firestore-limbo.test.cjs`
- `scripts/fixtures/engineering-audit/provider-fixture.cjs`
- `scripts/seed-engineering-emulator.cjs`
- `scripts/test-chat-pagination-emulator.cjs`
- `scripts/test-engineering-failures.cjs`
- `scripts/test-release-transport.cjs`
- `shared/wardrobeAnalysis.ts`
- `shared/wardrobeLimits.ts`
- `src/components/ai/ChatList.tsx`
- `src/hooks/aura/useAuraChatHydration.test.tsx`
- `src/hooks/aura/useAuraChatHydration.ts`
- `src/hooks/aura/useChatHistoryPage.test.tsx`
- `src/hooks/aura/useChatHistoryPage.ts`
- `src/lib/aiChats.pagination.test.ts`
- `src/lib/aiChats.ts`
- `src/lib/auraAttachments.ts`
- `src/lib/auraOutfitSave.test.ts`
- `src/lib/auraOutfitSave.ts`
- `src/lib/chatHistoryWindow.ts`
- `src/lib/firebase.ts`
- `src/lib/items.subscription.test.ts`
- `src/lib/items.ts`
- `src/lib/outfitExtraction.ts`
- `src/lib/productPolish.ts`
- `src/lib/productRecommendations.ts`
- `src/lib/storageRetryBounds.test.ts`
- `src/lib/storageRetryBounds.ts`
- `src/lib/uploadImage.ts`
- `src/navigation/returnToShopping.ts`
- `src/navigation/routerIntegration.test.tsx`
- `src/profile/profileMeasurements.test.ts`
- `src/profile/profileMeasurements.ts`
- `src/profile/screens.tsx`

The 13 reports and sanitized evidence are additional documentation. `AuraCard` components/layout files are unchanged against checkpoint hashes. Optional AI polishing and provider-image retention remain disabled; ordinary upload/background removal routes remain available. The SDK patch is pinned to 4.11.0 and clean-application verified; dependency upgrades require revisiting that patch and its oracle.

Private checkpoint/archive, emulator exports, simulator container backup and original installed binary are retained under `[local path]`. Do not publish those raw archives or credentials. Restoration is independently recorded in `evidence/restoration.json`.
