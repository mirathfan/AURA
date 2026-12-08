> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Conversation state — December 7, 2026

The existing `AuraSessionContext` is extended; chat messages remain the source of version history. No parallel conversation database or model-written memory store was added. The client builds a bounded typed brief from user turns, persists it before generation and sends it through the existing callable/graph. The graph now carries the request state between nodes; without that key, the reducer's result was lost.

| Fields | Set / update | Inherit / clear |
|---|---|---|
| objective, currentOccasion, eventDay | Explicit user activity/event/day | Style edits preserve event; new brief clears it. A changed day clears inherited weather. |
| location, weather | Supplied location/temperature/condition | Scoped to chat; new brief clears. No new location collection. Forecast freshness across long reopened histories is not certified. |
| activity, walkingMinutes, environment | Explicit walk/exposure/indoors wording | Retained through aesthetic edits; replaced by explicit updates. |
| vibeForThisSession, formality, preferredFit | Current style/fit/dress-level request | Independent from occasion; current fit survives a palette exception. |
| colorConstraints, rejectedTerms | Explicit constraints/negative clauses | Temporary override color is not promoted to persistent profile preference. |
| selectedItems, lockedItemIds, rejectedItemIds | Existing structured selections/request locks | Bounded; unavailable/deleted/laundry pieces are revalidated. |
| recentItemIds, outfitVersionKeys, activeOutfitKey | Existing message/card compositions | Exact message/version key disambiguates reused generated outfit IDs. |
| oneTurnOverride | Explicit temporary exception | Cleared next turn; stored profile and learned memory are not overwritten. |
| wardrobeScope | Explicit owned-only transition | Does not authorize shopping. |
| shopping permission, currency, budget | Existing `StylistShoppingIntent` | Kept on response/previous-outfit context, including product-only results; explicit cancellation disables catalog use. |

Normalization caps strings, selected/version arrays, recent IDs and numeric ranges. Owner-only Firestore rules whitelist the new session fields, validate weather shape and bound version/recent lists. The 12 new real-rule checks establish cross-account denial, rejected unknown fields, independent new chats and clearing.

Current instructions take priority over inherited session facts; session facts take priority over model prose. Assistant-invented occasions do not update the brief. “Forget that” reconstructs state before the preceding user instruction. Exact outfit undo uses the existing structured history separately.

Native A→H→I switching produced isolated inventories/chats. New shopping chats did not inherit A's snow/dinner state. See native evidence (local evidence) and session rule checks (local evidence).
