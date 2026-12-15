# Spending controls

Authorization covers **USD 2.00 cumulatively** across automated QA and subsequent personal iPhone use. One dollar equals 1,000,000 ledger units. Synthetic QA shares a smaller **USD 0.25** ceiling. Each authorized user is also limited to 12 provider reservations per minute. No earlier evaluation ledger was changed.

A Firestore transaction reads the ledger, membership, account-deletion fence, consent revision, maintenance flag and rate counter before it creates an entry and reserves the worst-case permitted cost. Missing controls deny service. Requests with unpriced tools, hosted prompts, unsupported transports or excessive sizes cannot dispatch. An interrupted or unrecognized response keeps its whole reservation. A complete matching model/usage response can release unused capacity once. Repeated reconciliation cannot return the same amount twice.

For the Luna standard text route the provider lists USD 0.10 per million input tokens and USD 0.50 per million output tokens, including reasoning. There are distinct cache-read and cache-write prices. The ledger conservatively prices reported input at the upper applicable rate when the response does not distinguish every cache class. It is an authorization control, not an invoice. See [provider pricing](https://developers.openai.com/api/docs/pricing).

The administrator can inspect `releaseControl/openAi10c4` in the verified staging project's Firestore console. Remaining authorization equals `(2000000 - committedMicros) / 1000000`. Entries in its `requests` subcollection distinguish `reserved` and `accounted` and record model and token counts where available. The client has no write access. Never reset the balance. [Rollback](ROLLBACK.md) explains the immediate AI switch, including in-flight reservations.

The transaction test used a fresh Firestore emulator and replaced only the unavailable Cloud Run metadata lookup. It exercised concurrent QA reservations, the shared ceiling, duplicate settlement, mismatched model responses, revoked membership, stale consent and the deletion fence without provider traffic. Current phase figures are in [live results](LIVE_LUNA_RESULTS.md). Firebase infrastructure charges are separate from OpenAI.


## Ordinary garment photographs

Staging ingestion keeps GPT-5.4 Mini as the specialist, limits its response to 3,072 tokens and requests default-tier, non-stored processing. For the narrowly validated Chat Completions shape, up to three high-detail images reserve 5,000 input tokens each in addition to a conservative text and framing bound. OpenAI documents a 2,500-patch maximum and 1.2 multiplier for this detail/model combination. Other image payloads keep the full-context reservation or are refused. See the [vision guide](https://developers.openai.com/api/docs/guides/images-vision) and [Mini specification](https://developers.openai.com/api/docs/models/gpt-5.4-mini). The global and automated limits apply unchanged.
