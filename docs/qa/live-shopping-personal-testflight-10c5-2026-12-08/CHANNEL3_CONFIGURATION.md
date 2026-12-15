# Staging configuration

The isolated runtime reads its Channel3 secret from Secret Manager. The staged package enables authenticated REST lookup, text and visual search, and stylist shopping. It selects Channel3 first for product links. Realtime fetch, legacy provider fallback, SerpAPI fallback, paid link enrichment, permanent image retention and automatic monitoring remain off.

For exact Zara verification the server validates a narrow anonymous UCP request shape and omits credentials. [Channel3 documents the anonymous catalog tier](https://channel3.ai/docs/ucp/auth-and-rate-limiting). The internal allowance still counts these calls. All other RPC methods are blocked. The request path also checks the current app user and AI consent.
