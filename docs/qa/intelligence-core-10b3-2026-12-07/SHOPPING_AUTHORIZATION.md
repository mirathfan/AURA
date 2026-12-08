> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Catalog dispatch and refusal

D-2 said “Keep shopping out of it” and J-2 said “Skip buying for now” with an explicit closet-only request. The historical transport intercepted four searches. The parser missed both instructions and could treat an owned complement as a product or brand. Failing orchestration (local evidence) and [historical transcript](../live-intelligence-10b2-2026-12-07/FULL_CONVERSATIONS.md) show the failure.

## Enforcement

1. shared/stylistShopping parses refusal, positive clauses, refinements and the role being requested. A previous budget alone cannot authorize discovery. Declining shoes while requesting jackets authorizes jackets. Asking to see similar products without buying permits discovery only. A general withdrawal or closet-only instruction vetoes shopping.
2. agentCallables installs a request-scoped AsyncLocalStorage check. currentCatalogTurn requires the authenticated owner’s chat, latest persisted user message, matching ID and text, and server creation within 240 seconds. A refinement needs the immediately preceding assistant shopping context. The graph and wishlist path respect the same directive. Model text cannot set this permission.
3. catalogAuthority and aiConsent recheck scoped work at the provider boundary. Stale or foreign work fails closed. Late results cannot justify another dispatch. A request already sent cannot be recalled. This is a per-turn guard with a small read-to-dispatch race, not a distributed cancellation guarantee.

|Route|Scope|
|---|---|
|Stylist search, related product detail, retries and graph shopping tools|Server turn, category, budget and consent apply on the interactive path|
|Legacy askAura and stream|Negated link and shopping directives checked before shortcuts. These paths are distinct from graph scope.|
|Intentional product-link import, standalone similar or image search|Existing explicit action, ownership and relevant consent gates. A chat refusal does not delete or disable standalone features.|
|Saved product refresh, recommendations and background work|Existing service-specific enrollment and consent. No grant can be inferred from a chat budget. No full background interleaving test in this phase.|

## Measured attempts

Operations (local evidence) records two intercepted POST searches across all rounds. Controls (local evidence) attributes one each to after-J-1 and reauth. J-1 selected outerwear with a strict USD 74.99 maximum. “Actually, show me jackets under $100” restored outerwear search at USD 99.99. The fixture jacket was too expensive. No qualifying result or product detail was claimed. Repeated logical searches reported zero cache hits and no additional adapter events. Their suppression mechanism is unproven.

Final D-2 and J-2 had zero catalog attempts. J-2 used j-dark-denim. The isolated veto also used zero generation calls. The stale-scope test denies before dispatch, invalidates during an allowed operation and rejects the retry. See [native B and K](NATIVE_ACCEPTANCE.md). These measurements establish the tested conversational boundary. A process-wide ban across unrelated scheduled tasks was neither implemented nor verified.
