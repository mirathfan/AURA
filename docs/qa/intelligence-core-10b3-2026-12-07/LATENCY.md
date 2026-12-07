> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Latency and execution efficiency

The previous live median was 7.043 seconds and maximum 16.463 seconds. In A-1 the measured provider interval alone was 12.197 seconds, leaving 4.266 seconds elsewhere. The prior 36.8% reduction in matched token volume does not predict proportional latency. Fixed work, input processing, output length, scheduling and round trips contribute differently. The historical sample cannot identify their separate causal effects.

|Stage|Observation|
|---|---|
|Client, authentication and persistence|End-to-end controlled timings include bridge scheduling, message writes and snapshot settling. Individual network and React costs are not separable.|
|Memory and wardrobe|A-1 measured 64 and 46 ms. A-2 measured 36 and 23 ms. These include orchestration around reads.|
|Classification, generation node and response|A-1 measured 5, 42 and 1 ms. A-2 measured 2, 14 and 1 ms. Generation contains local fixture transport and validation. No live decoding occurred.|
|Shopping|Four logical completions reported 284, 137, 56 and 55 ms. Two intercepted search requests, no details or extra model requests.|
|Rendering|Screenshots follow the response. The driver includes a short settle interval in the observation and excludes screenshot capture. No GPU or frame trace was collected.|

Graph and native observations (local evidence) show 158 ms of graph nodes within 3,648 ms on A-1, 76 ms within 1,167 ms on A-2. Across all 28 controlled turns median was 3,135.5 ms and maximum 4,560 ms. A locally redisplayed card may retain prior diagnostics. Count actual attempts from the transport log. The local sample mixes deterministic, fixture and repair work and cannot measure live improvement.

Selection, exact shoe undo, keep, duplicate save, simple withdrawal, ambiguous reference, role recombination and unavailable inventory can avoid generation. Existing financial calculations and inventory tools retain deterministic paths. A multi-role merge avoids a second prompt. In the captured native roster E-2 and old-A4 needed one additional fixture attempt each.

The legacy stream has chunk handling, cancellation and final reconciliation. The graph uses a callable with stage labels for checking weather, building a look, a longer wait and final layout. These labels provide coarse progress without exposing unvalidated text. No artificial token stream was introduced. Future tracing should timestamp auth, first read, model send and first byte, final validation, commit and native paint separately. Measure generation against identical live inputs and local UI work independently.
