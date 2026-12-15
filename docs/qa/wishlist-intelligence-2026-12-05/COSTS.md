> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Monitoring cost forecast — December 5, 2026

Actual monitoring in this goal made **zero live provider requests and used zero credits**. Recurring monitoring remains disabled. The following is a capacity forecast, not measured usage or permission to activate monitoring.

## Verified pricing and request limits

Channel3 currently lists product-by-ID retrieval and product subscriptions as zero-credit operations. Lookup, search, visual and similar operations cost one credit; the published free allowance is 1,000 credits per month, with paid overage listed at $0.007 per credit. No overage or billing change was enabled. This monitor uses only product-by-ID retrieval. [Official pricing](https://channel3.ai/docs/pricing)

Default limits are 10 requests/second, five lookup requests/second and 10,000 requests/day per API key, including free calls. All AURA features share that key budget. Higher published tiers are not assumed or activated. [Official request limits](https://channel3.ai/docs/faq/rate-limits)

## Assumptions

- One detail request per unique exact product/listing/merchant/region/currency/selected-option identity per interval.
- Overlap of 0%, 25% and 50% is a sensitivity range, not measured user behavior. Exact-size/offer overlap may be lower than title-level overlap.
- Frequencies are daily, every six hours and weekly. Weekly daily averages are rounded up; real scheduler bursts can be higher.
- Monthly requests are the rounded daily figure multiplied by 30. Retries, webhook-driven refreshes, interactive requests and initial search are additional.
- Each projected detail request consumes zero provider credits at the reviewed pricing. Provider charges for this modeled path are $0, subject to future pricing and quota changes.
- Historical API costs are unresolved and excluded. No historical query or deprecated daily tracking subscription was used.
- Firestore reads/writes, Functions compute, storage, network and future notification delivery costs are excluded; $0 provider credits does not mean $0 system operating cost.

Formula: `unique = ceil(users × items × (1 − overlap))`; `requests/day = ceil(unique × checks/day)`; `requests/month = requests/day × 30`.

## Forecast by scale and overlap

Every cell below is **requests per day**, not credits. Bold values exceed the default 10,000/day provider quota before other app traffic. Monthly totals for all 36 combinations are in cost-forecasts.json (local evidence).

| Users × items | Exact identity overlap | Unique identities | Daily refresh | Every 6 hours | Weekly daily average |
| --- | ---: | ---: | ---: | ---: | ---: |
| 20 × 10 | 0% | 200 | 200 | 800 | 29 |
| 20 × 10 | 25% | 150 | 150 | 600 | 22 |
| 20 × 10 | 50% | 100 | 100 | 400 | 15 |
| 100 × 20 | 0% | 2,000 | 2,000 | 8,000 | 286 |
| 100 × 20 | 25% | 1,500 | 1,500 | 6,000 | 215 |
| 100 × 20 | 50% | 1,000 | 1,000 | 4,000 | 143 |
| 1,000 × 20 | 0% | 20,000 | **20,000** | **80,000** | 2,858 |
| 1,000 × 20 | 25% | 15,000 | **15,000** | **60,000** | 2,143 |
| 1,000 × 20 | 50% | 10,000 | 10,000 | **40,000** | 1,429 |
| 10,000 × 25 | 0% | 250,000 | **250,000** | **1,000,000** | **35,715** |
| 10,000 × 25 | 25% | 187,500 | **187,500** | **750,000** | **26,786** |
| 10,000 × 25 | 50% | 125,000 | **125,000** | **500,000** | **17,858** |

At 1,000 users with 20 items and 50% overlap, daily monitoring alone reaches the 10,000/day ceiling and leaves no headroom. At 10,000 users with 25 items, even weekly monitoring exceeds that ceiling at all three overlap assumptions. Shared checks reduce duplication but do not make those schedules feasible under the default quota.

## Implemented controls and current defaults

| Control | Default / bound |
| --- | --- |
| Monitoring, schedule, webhook | Disabled; no recurring resource activated |
| `WISHLIST_DAILY_REQUEST_LIMIT` | 100, capped at 10,000 and the lower global Channel3 limit |
| `WISHLIST_REQUESTS_PER_MINUTE` | 20, capped at 100 and the lower global Channel3 limit |
| Global second limit | 10 across interactive and monitoring calls; lookup additionally capped at five |
| `WISHLIST_DAILY_CREDIT_LIMIT` | 0 |
| `WISHLIST_MONTHLY_CREDIT_LIMIT` | 0 |
| `WISHLIST_BATCH_SIZE` | 20, bounded 1–50 |
| `WISHLIST_CONCURRENCY` | 2, bounded 1–4 |
| `WISHLIST_ACTIVE_REFRESH_HOURS` | 24, bounded 6–168 |
| `WISHLIST_INACTIVE_REFRESH_HOURS` | 168, bounded 24–720 |
| Lease / retry | 90 seconds; exponential backoff; circuit after bounded failures/quota/auth failure |
| Shared fanout | 200 subscribers per durable page; continuation reuses the observation |
| `WISHLIST_EMERGENCY_STOP` | Overrides monitoring eligibility |

The default application limit is intentionally more conservative than the provider quota. For example, 20 users with 10 unique items each need 200 daily requests, exceeding the application default of 100. Limits cause deferral/circuit behavior rather than paid fallback or automatic limit increases. Nothing was configured to purchase capacity.

A shared lease reserves quota transactionally before transport. A reservation can remain counted if work becomes ineligible before a request; this conservatively underuses capacity. Provider request counters, estimated credit reservations and actual fixture transport events are reported separately.

The large-group emulator test passed with more than 200 subscribers and no repeated provider request on continuation. Production load, backlog age, fanout latency and eventual freshness still require measurement. A daily verified observation becomes stale after the 15-minute display window; the UI does not promise continuous real-time prices.

## Measured acceptance usage

| Measurement | Result |
| --- | ---: |
| Live Channel3 requests | 0 |
| Live Channel3 credits | 0 |
| Channel3 fixture transport responses | 3 |
| Fixture quota reservations | 3 |
| Live model requests | 0 |
| Model transport attempts blocked before network | 7 |
| External push/email deliveries | 0 |
| Activated recurring jobs | 0 |
| Permanent provider images stored | 0 |

The blocked model attempts occurred during QA setup and existing Home/stylist background paths. They must not be described as successful paid calls or as zero attempted calls across the whole session. Sanitized usage evidence (local evidence)
