# Security and privacy · PASS for exercised checks

The synthetic user received HTTP 403 when reading either private ledger. An unauthenticated shopping request returned HTTP 401. Invalid price and missing sharing confirmation returned HTTP 400. A separate Firestore emulator rejected a missing ledger, wrong key, revoked membership, stale consent and a deletion fence. Independent modules contending for the last credit produced one successful transaction and one request entry. The emulator used a synthetic principal check. The deployed functions used their dedicated staging identity.

The archive scan compared local secrets against the signed payload. Only sanitized counts and findings are published. No personal staging photographs, chat history or production users were used for QA. Staging remains separate and the open draft PR was not merged.
