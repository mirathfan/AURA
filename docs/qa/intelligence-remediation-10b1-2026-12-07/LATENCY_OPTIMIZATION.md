> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Latency and context efficiency — December 7, 2026

**Context efficiency PASS; local processing performance PARTIAL.** Original live latency remains median 7.224 seconds and maximum 16.149 seconds across 17 turns. Model completion median was 3.669 seconds. The original capture does not independently time client preparation, authentication, each Firestore read, persistence or first rendered card, so no invented per-stage decomposition is supplied.

| Stage | Evidence and change |
|---|---|
| Client preparation / persistence | Bounded typed context; persist the already-resolved session without an extra pre-read. Native total includes the handler and a fixed 300 ms capture settle. |
| Retrieval / candidates / memory | Existing graph node timings are recorded. Same candidate lists retained for the prompt comparison. Existing empty-memory embedding avoidance preserved. |
| Context construction | Compact JSON and removed repeated retrieval-plan/instruction material. Exact candidate names, roles, IDs, colors, fit, material and warmth compared. |
| Model transport / generation | Exact selections, restoration and saves avoid generation. Product discovery budget follow-ups no longer fall into generation. No new live latency measurement. |
| Validation / repair | Ground final prose locally; no extra paid text-repair call. Native graph timing records these stages only where exposed. |
| Rendering / native UI | Screens and state inspected; no new first-pixel, animation frame-time, physical-device or long-session memory certification. |

Same-candidate prompt reconstruction (local evidence) uses 13 preserved structured requests, 200 production-builder iterations per row, with network forbidden. Four legacy requests are excluded rather than treated as comparable structured prompts.

| Measurement | Before | Current reconstruction |
|---|---:|---:|
| Complete serialized request bytes, sum | 491,310 | 336,571 (**31.50% smaller**) |
| Rough input tokens, UTF-8 input bytes / 4 | 107,161 | 72,284 (**32.55% smaller**) |
| Candidate counts for A / H / I | 29 / 15 / 30 | 29 / 15 / 30 |
| Candidate facts and exact IDs | Original | Independently asserted unchanged |

Current prompt build median is 0.0618 ms per row-average, maximum 0.1206 ms on this machine. These are microbenchmarks, not model timing, tokenizer counts or billable usage. Reconstruction holds the candidate/factual inputs fixed; it is not exact replay of every original conversation, and future typed context can increase a real request's size.

The 16 successful observations in the original native measurement subset (local evidence) have median 4,166 ms and maximum 6,883 ms. Later I observations are separate: the corrected occasion flow took 6,911 ms and the final fixture-corrected palette follow-up 1,565 ms. Deliberate faults, stale bundles and bootstrap timeouts are retained in all observations (local evidence), not hidden inside a favorable aggregate. No comparison to paid-model latency is justified.

Later I runtime instrumentation recorded, for example, 88 `Transaction.get`, 12 `Firestore.getAll` and one `Query.get` invocation during the occasion-fix scenario label. This includes runtime/background work and transaction repetition within that label window, excludes native client reads, and is **not a billable document-read count or an isolated request trace**. No read-cost reduction is claimed. Operation counts (local evidence) retain every measured label.

Structured legacy streaming previously generated a separate draft before the final structured response. It now emits progress and the single validated final response; ordinary text streaming retains its existing route. This reduces work in that code path, not a claimed second call on the original 17 non-streaming paid requests. No new live upstream token-stream/TTFT measurement exists, and UI text animation is not called real model streaming.

Reproduce the offline comparison after `npm run build` in `functions/`:

```sh
node scripts/measure-aura-remediation.cjs [local path]
```
