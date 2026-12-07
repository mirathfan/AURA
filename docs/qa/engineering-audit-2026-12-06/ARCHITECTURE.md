> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Architecture — 2026-12-06

## Scope and method

The initial checkout had **214 dirty paths** at `fix/toast-date-format`, HEAD `6511a286722cab4ef567b4b490889ff73997a1de`. A private archive of 1,347 files was read back against its SHA-256 manifest before edits. Existing work was retained. This is an engineering audit under feature freeze, not a redesign.

All eight previous acceptance reports were read. The executable inventory covers 522 production modules, 153,921 lines and 2,078 selected call sites. Its 227 heuristic leads are **not 227 defects** and do not imply a manual review of every line. Boundary tracing, failing reproductions, real emulator execution and native observations determined the findings. See source inventory (local evidence) and [defects](DEFECTS.md).

## Installed stack

| Layer | Installed version / implementation |
|---|---|
| Client | React 19.1.0, React Native 0.81.5, Expo 54.0.38, Expo Router 6.0.24, TypeScript 5.9.3 |
| Native rendering | Hermes/new architecture, Reanimated 4.1.6, Skia 2.2.12, expo-image 3.0.11 |
| Persistence | Firebase JS 12.9.0, MMKV 4.3.1, AsyncStorage 2.2.0 |
| Backend | Node 22, firebase-admin 13.10.0, firebase-functions 7.3.2 |
| Providers | OpenAI SDK 6.49.0; Channel3 behind normalized catalog adapters; SerpApi legacy fallback |
| Processing | sharp 0.35.6, ONNX 1.31.1, local expo-vision-bg; optional image polishing disabled |
| Monitoring | @sentry/react-native 7.2.0; sanitized structured Functions logger |

The full declared-versus-installed versions are in the source inventory. Channel3 remains the configured primary catalog provider after cache lookup. The audit added an explicit pinned `undici` dependency for the existing safe-fetch transport.

## Execution and ownership

```mermaid
flowchart LR
  UI[Expo routes and Aura cards] --> AUTH[AuthContext and consent]
  UI --> DOMAIN[Typed shared wardrobe / financial helpers]
  UI --> CLIENT[User-scoped clients and local caches]
  CLIENT --> RULES[Firestore / Storage rules]
  CLIENT --> CALL[Authenticated callable Functions]
  CALL --> GUARDS[Ownership / input / quota / deletion guards]
  GUARDS --> DB[Firestore transactions and durable jobs]
  GUARDS --> AI[Consent-scoped model transport]
  GUARDS --> CAT[Cache then Channel3 / retailer fallback]
  DB --> WORK[Ingestion / indexing / cleanup workers]
  WORK --> AI
```

Auth routing now waits for protected profile initialization; parallel account/preferences writes formerly raced through a shared media permit. Logout invalidates user-scoped state; source/cache subscriptions have explicit lifetimes. Consent uses a revision and policy version and is rechecked while provider responses are in flight. Deletion places a fence before asynchronous cleanup and keeps a minimal completed tombstone.

Closet items are owned resources. Shopping/wishlist references remain provider resources and cannot authorize owned-item saves. Financial totals derive from recorded purchases and wear summaries, not model guesses. Shared deterministic wardrobe/financial analysis precedes AI generation for supported questions. AURA structured responses use owned IDs plus validated role/constraint checks; external product text cannot authorize tools or spending.

## Lifecycle trace

| Resource | Entry → durable state → cleanup |
|---|---|
| Account | Auth registration → serialized profile/preferences → authenticated deletion fence, Firestore/Storage/rate-counter cleanup, settling period, Auth deletion |
| Photo/item | Picker/manual form → authorized immutable upload and draft → ingestion/ready metadata → item deletion fence and reference-aware image retirement |
| Intelligence | Eligible item change → hash/version-index job → consent/quota/lease guarded embedding → stale/deleted input discarded; durable recovery |
| Outfit | Owned candidates → constrained structured generation → exact selected-card save; card geometry unchanged |
| Calendar/wear | Planned snapshot → reopen → idempotent day wear event and counters; server-owned financial wear history |
| Conversation | User-scoped chats/messages → local cache and selected-outfit context → account cleanup; remote message pagination remains a gap |
| Style memory | User-scoped preferences/feedback → bounded summarization/indexing → consent/deletion gates |
| Shopping/wishlist | Explicit shopping intent → provider-neutral ranking and verified references → user-scoped save/refresh; provider-image retention remains off |
| Money | Confirmed purchase observations and recorded wear → deterministic currency-separated analysis → privacy exclusions and account deletion |

## Structural risks

`ai.tsx`, ingestion and intelligence orchestration remain large, coupled modules. The static accountLifecycle/mediaSafety import cycle uses runtime functions; no initialization failure was reproduced. It is a maintainability lead, not a proven crash. Broad state-management rewrites, dependency-major upgrades and card redesigns were excluded. The remaining capacity/pagination and measurement-unit issues are listed in [blockers](REMAINING_BLOCKERS.md).
