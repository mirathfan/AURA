> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# API and operating costs — 2026-12-06

**Live audit spend: $0. Live OpenAI requests: 0. Live Channel3 requests/credits: 0.** Fixtures replace provider boundaries and refuse unrecognized external traffic. A fixture ledger is not a provider invoice. No credits were bought, paid overages enabled or production configuration changed.

## Configurable planning model

Run `node scripts/engineering-cost-model.cjs [input.json] [output.json]` from the repository root. [Inputs](evidence/cost-inputs.json) expose token counts, action frequency, cache-hit assumptions, Firestore operations, CPU/RAM duration, storage/egress and prices. Outputs (local evidence) include every scenario's monthly, daily, per-active-user and component cost.

| Active users | Light / month | Average / month | Heavy / month |
|---:|---:|---:|---:|
| 20 | $15.91 | $35.39 | $123.09 |
| 100 | $39.70 | $146.59 | $635.55 |
| 1000 | $349.54 | $1,522.02 | $6,424.86 |
| 10000 | $3,561.41 | $15,293.54 | $64,331.55 |
| 100000 | $35,692.55 | $153,031.85 | $643,419.45 |

These are projections over30 days, not measured invoices or capacity guarantees. At20 users the average is$35.39/month (~$1.18/day; $1.77/user/month); at 100 average$146.59/month (~$4.89/day; $1.47/user/month). The model uses shared free allowances, us-central1-style rates and a legacy appspot Storage assumption. It includes a clearly labelled $10/month ancillary placeholder, not a measured hosting bill. Identity Platform charges above50,000 MAU, taxes, support, logs/artifact growth, regional/network tiers, SMS/MFA and volume agreements are not fully modeled. Recompute for the actual bucket/region/tier before budgeting100,000 users.

## Expected provider cost per action

| Action | Projected USD | Assumptions / source |
|---|---:|---|
|Owned styling |0.013864|Explicit mini-model tokens, mean generation calls and embedding tokens |
|Photo metadata |0.005465|Vision/text token allowance and embeddings; actual image tokenization varies |
|Text chat |0.022000|Flagship-model token allowance |
|Catalog search |0.004200|One$0.007 credit,40% assumed cache hits |
|Visual search |0.005600|One credit,20% assumed hits |
|Product-link import |0.005280|Catalog cache plus assumed fraction reaching retailer AI fallback |
|Voice |0.002250|Assumed audio/text token usage |
|Saved outfit embedding |0.000065|500 embedding tokens; save itself need not generate |
|Financial / wardrobe arithmetic / manual entry |0 provider dollars|Firestore/Functions/Storage still cost resources |
|AI photo polishing |0|Disabled; enabling would add image-generation charges |

## Billable operation inventory and controls

The exported Functions inventory (local evidence) lists callable/HTTP/trigger/scheduled source exports. The source inventory lists query/write/network call sites. Every category below remains potentially billable even when a particular local test used a fixture.

| Family / trigger | Fan-out, retry and bounds | Cache / failure / cost implications |
|---|---|---|
|`askAura`, streaming/chat/intent routes |Per-user6/min40/day for auraChat; outfitChat10/min100/day; intent20/min200/day; shared SDK retry0,60 s transport,≤8192 output tokens |Model input/context still varies; cache alone does not globally cap spend |
|Styling agent, `generateOutfitsV1`, swipe batch, intelligence generation |Multiple candidate/refinement calls; planning worst case4 calls; owned retrieval500 cap; per-endpoint quotas |Empty/unindexed inventories now skip query embeddings; structured fallback never invents ownership |
|Wardrobe embeddings / style-memory retrieval |Indexing10/min50/day,4 global slots,40/sweep,8 non-quota attempts; explicit recovery limited |Hash/version reuse; quotas defer; durable jobs can accumulate backlog |
|Photo ingest / metadata vision |Image ingress3/min25/day; bounded upload/content validation and deduping ingestion lease |Ordinary upload survives absent consent; AI resumes only with consent; multiple backend lifecycle writes |
|Outfit photo extraction/layout |2/min15/day each, bounded number of extracted garments and response validation |Image/vision and per-item indexing can multiply; stale/deleted input rejected |
|Product-link lookup/import/preview |5/min30/day; cache→Channel3→retailer fallback; selected URL/variant evidence required |Catalog path avoids OpenAI; fallback may use model/vision; preview and permanent storage separate |
|Channel3 search / Find Similar / refresh |Search3/min20/day; refresh10/min100/day; one search/image/lookup/similar credit; detail lookup free under reviewed pricing |Lease/cache dedupes search, details can refresh per consumer; request ledger/feature flags guard credits |
|SerpApi / retailer scraping fallback |Explicit legacy provider configuration, bounded safe-fetch sizes/redirects |Legacy subscription pricing not configured in this model; keep disabled/unconfigured without budget review |
|Image polish/accessory refinement |3/min20/day each; disabled in this audit and release recommendation |Potential image model cost and Storage variants; no live quality/price assertion |
|Audio transcription |6/min60/day; upload/format/size checks |Audio tokens, temporary storage and Function duration |
|Wishlist user actions and monitoring |Actions90/min2000/day, device10/min100/day; recurring monitoring off |Refresh can spend credits; schedules/webhooks require dedupe/ownership; no alert delivery tested live |
|Affiliate wrapping |30/min300/day |Provider/network/Functions use; no purchase or affiliate agreement created |
|Firestore reads/writes/listeners/vector indexes |Query limits and transactions; listener reconnect, leases and rule dependent reads add work |Long chat history remains unbounded; scalar batch fix removes unused permit lookups |
|Storage uploads/downloads/derivatives |Immutable owned objects, reference-aware cleanup, bounded bytes |Storage size, operation count and egress; authorized fixture persistence verified |
|Function CPU/RAM/invocations and retry delivery |HTTP/callable and event jobs, scheduling, cleanup/recovery |No min-instance/invoice claims; killed workers retain durable state; retry budget does not eliminate all cost |
|Scheduled deletion/indexing/media/preview cleanup |Bounded per-pass jobs; deletion recovery every 5 min, settling 10 min |Scheduler, Firestore scans, delete ops, Storage listing; production delivery unverified |

The four-generation load changed24 unnecessary embeddings to 0 while retaining4 generation calls. Four simultaneous catalog consumers shared1 search but made4 detail refreshes. SDK 503 repro changed3 transmissions to 1. These measured operation reductions are stronger evidence than projected dollar savings.

## Worst case and next controls

The model's intentionally explicit styling scenario is$0.238548/request, $9.54192/user/day at 40 requests and$286.2576/user/30 days. This is **not a global maximum**: it assumes bounded input tokens and one endpoint, and excludes abuse across accounts/endpoints, infrastructure, retries and other features. Output caps and per-user quotas exist; a global OpenAI hard dollar cutoff is still missing. Before beta: set an approved project budget, per-provider hard request reservation, conservative generation limits, queue-age/error alerts and a tested kill switch. Do not rely on billing alerts as automatic shutdown.

## Price verification

Official pages reviewed December 6,2026:

- [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini): $0.75 input/$4.50 output per million tokens; cached input$0.075 not credited in the base model.
- [GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4): $2.50/$15 standard. Lower batch prices were not substituted for interactive calls.
- [text-embedding-3-large](https://developers.openai.com/api/docs/models/text-embedding-3-large): $0.13/million tokens.
- [gpt-4 o-mini-transcribe](https://developers.openai.com/api/docs/models/gpt-4o-mini-transcribe): reviewed audio input$1.25/output$5 per million; model lifecycle/deprecation requires release recheck.
- [Channel3 pricing](https://channel3.ai/docs/pricing):1,000 free monthly credits; additional$0.007; product details free. No free credits were consumed here.
- [Firestore](https://cloud.google.com/firestore/pricing): modeled$0.03 reads/$0.09 writes/$0.01 deletes per 100 k and$0.15/GiB-month, daily 50 k/20 k/20 k allowances; vector index reads separate.
- [Cloud Run](https://cloud.google.com/run/pricing): modeledCPU$0.000024/s, RAM$0.0000025/GiB-s and$0.40/million requests, applicable free allowances.
- [Firebase Storage](https://firebase.google.com/pricing): legacy-bucket assumptions$0.026/GB-month,$0.12/GB downloaded and operation allowances/rates. New bucket/region pricing may differ.
