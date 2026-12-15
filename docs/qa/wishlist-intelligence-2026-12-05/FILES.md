> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Files changed by the wishlist goal

This inventory contains **63 source, test, dependency and configuration files** changed relative to the private hash snapshot taken at the start of this goal. It excludes unrelated earlier dirty work and earlier QA reports. Branch: `fix/toast-date-format`. No commit or push was made.

The evidence manifest records current SHA-256 values: file-hashes.json (local evidence). New acceptance documents and 18 fixture screenshots are listed separately below.

## Wishlist domain and client state

- shared/wishlist.ts (local evidence)
- shared/wishlistIntent.ts (local evidence)
- shared/wishlistMonitoring.ts (local evidence)
- [src/lib/productRecommendations.ts](../../../src/lib/productRecommendations.ts)
- src/lib/shoppingDiscovery.ts (local evidence)
- [src/lib/shoppingRecommendationFeedback.ts](../../../src/lib/shoppingRecommendationFeedback.ts)
- [src/lib/userProfile.ts](../../../src/lib/userProfile.ts)
- src/lib/wishlist.test.tsx (local evidence)
- src/lib/wishlist.ts (local evidence)
- src/lib/wishlistPurchase.ts (local evidence)
- src/lib/wishlistPush.test.ts (local evidence)
- src/lib/wishlistPush.ts (local evidence)
- src/lib/wishlistRefresh.ts (local evidence)
- [src/types/UserProfilePreferences.ts](../../../src/types/UserProfilePreferences.ts)
- [src/types/shoppingRecommendations.ts](../../../src/types/shoppingRecommendations.ts)

## Backend, provider and monitoring

- functions/src/channel3Quota.test.ts (local evidence)
- [functions/src/index.ts](../../../functions/src/index.ts)
- functions/src/products/channel3Provider.ts (local evidence)
- [functions/src/products/searchLiveProducts.ts](../../../functions/src/products/searchLiveProducts.ts)
- functions/src/products/wishlist.ts (local evidence)
- functions/src/products/wishlistDomain.test.ts (local evidence)
- functions/src/products/wishlistMonitoring.test.ts (local evidence)
- functions/src/products/wishlistMonitoring.ts (local evidence)
- functions/src/products/wishlistNotifications.ts (local evidence)
- [functions/src/shared/accountDeletionJob.ts](../../../functions/src/shared/accountDeletionJob.ts)
- [functions/src/shared/accountWriteBoundary.test.ts](../../../functions/src/shared/accountWriteBoundary.test.ts)
- functions/src/shared/channel3Usage.ts (local evidence)
- [functions/src/shared/rateLimit.ts](../../../functions/src/shared/rateLimit.ts)
- functions/src/shared/sharedWishlistTransaction.ts (local evidence)

## Stylist and ownership integration

- functions/src/ai/wardrobeIntelligence/__tests__/agentWishlist.test.ts (local evidence)
- [functions/src/ai/wardrobeIntelligence/agentGraph.ts](../../../functions/src/ai/wardrobeIntelligence/agentGraph.ts)
- [functions/src/ai/wardrobeIntelligence/agentNodes.ts](../../../functions/src/ai/wardrobeIntelligence/agentNodes.ts)
- [functions/src/ai/wardrobeIntelligence/agentTypes.ts](../../../functions/src/ai/wardrobeIntelligence/agentTypes.ts)
- functions/src/ai/wardrobeIntelligence/agentWishlist.ts (local evidence)
- shared/stylistShopping.ts (local evidence)
- src/components/aura/AuraStylistShopping.tsx (local evidence)
- [src/lib/auraAgentActions.ts](../../../src/lib/auraAgentActions.ts)
- src/lib/stylistShopping.test.ts (local evidence)
- [src/types/auraAgent.ts](../../../src/types/auraAgent.ts)

## UI, navigation and account lifecycle

- app/(tabs)/ai.tsx (local evidence)/ai.tsx>)
- app/(tabs)/closet.tsx (local evidence)/closet.tsx>)
- app/(tabs)/index.tsx (local evidence)/index.tsx>)
- [app/_layout.tsx](../../../app/_layout.tsx)
- app/visual-search.tsx (local evidence)
- app/wishlist.tsx (local evidence)
- [src/addItem/hooks/useItemDraft.retry.test.tsx](../../../src/addItem/hooks/useItemDraft.retry.test.tsx)
- [src/addItem/hooks/useItemDraft.ts](../../../src/addItem/hooks/useItemDraft.ts)
- [src/auth/useAuthRouting.test.tsx](../../../src/auth/useAuthRouting.test.tsx)
- [src/components/shop/ShopOptionsSheet.tsx](../../../src/components/shop/ShopOptionsSheet.tsx)
- src/components/shop/WishlistProductLinkButton.tsx (local evidence)
- [src/contexts/AuthContext.test.tsx](../../../src/contexts/AuthContext.test.tsx)
- [src/contexts/AuthContext.tsx](../../../src/contexts/AuthContext.tsx)
- [src/navigation/incomingLinks.ts](../../../src/navigation/incomingLinks.ts)
- [src/navigation/routerIntegration.test.tsx](../../../src/navigation/routerIntegration.test.tsx)
- [src/profile/screens.tsx](../../../src/profile/screens.tsx)

## Security harnesses and configuration

- [.env.example](../../../.env.example)
- [firestore.indexes.json](../../../firestore.indexes.json)
- [firestore.rules](../../../firestore.rules)
- [package-lock.json](../../../package-lock.json)
- [package.json](../../../package.json)
- scripts/test-shopping-ownership-security.cjs (local evidence)
- scripts/test-wardrobe-save-security.cjs (local evidence)
- scripts/test-wishlist-security.cjs (local evidence)

## Acceptance documentation and evidence

- [README.md](README.md): sixteen verdicts, architecture, data model, observation methodology, notifications, integration, tests, iOS flows and release gates.
- [COSTS.md](COSTS.md): current pricing, request-versus-credit distinction, 36 forecast scenarios and default controls.
- [PROGRESS.md](PROGRESS.md): completed work and external release gates.
- evidence/validation.json (local evidence): command results and final totals.
- evidence/simulator-observations.json (local evidence): sanitized assertions from actual local UI flows.
- evidence/usage.json (local evidence): zero live requests/credits, fixture counts and blocked model attempts.
- evidence/cost-forecasts.json (local evidence): forecasts computed by the implemented helper.
- evidence/wardrobe-performance.json (local evidence): local engine benchmark.
- Security result files: wishlist (local evidence), save (local evidence), ownership (local evidence), beta (local evidence).
- Screenshot hashes (local evidence) and the 18 screenshots linked from the acceptance flow table.

## Review notes

The existing-file diff was reviewed against the pre-goal snapshot, and new wishlist modules/tests were reviewed separately. Final corrections include metadata preservation during photo replacement, exact-variant saved state, strict identity validation, account-switch listener isolation, token cleanup, durable fanout continuation, separate lookup rate limits, stable webhook-event deduplication and explicit transient bookmark styling.

No AuraCard canvas or outfit geometry file was changed. The only new runtime dependency is the Expo-compatible `expo-notifications` package plus its lockfile dependencies. Native production push configuration is deliberately not enabled.
