# Generation charges and tokens

| Measure | Mini | Luna | Sol | Astra |
| --- | --- | --- | --- | --- |
| Attempts | 19 | 19 | 19 | 19 |
| HTTP completed | 19 | 19 | 19 | 19 |
| With final cards | 17 | 18 | 18 | 18 |
| Input | 84399 | 84482 | 86241 | 86308 |
| Cached reads | 0 | 22626 | 23069 | 23069 |
| Short writes | 0 | 61799 | 63115 | 63182 |
| Output | 7476 | 17103 | 10609 | 9139 |
| Of which reasoning | 0 | 9839 | 865 | 19 |
| Mean input + output | 4835.5 | 5346.6 | 5097.4 | 5023.5 |
| Estimated USD | 0.09694125 | 0.016508335 | 0.2662984 | 1.0070636 |
| Upper USD | 0.09694125 | 0.01911175 | 0.3216925 | 1.22864 |

| Measure | Mini | Luna | Sol | Astra |
| --- | --- | --- | --- | --- |
| USD per completed generation | 0.00510217 | 0.00086886 | 0.01401571 | 0.05300335 |
| USD per delivered card turn | 0.00570243 | 0.00091713 | 0.01479436 | 0.05594798 |
| USD per fulfilled primary request | 0.00707123 | 0.00104467 | 0.01489231 | 0.05644393 |

Each model had 19 completed generations and zero HTTP failures. Five outputs across the run needed another semantic validation pass and yielded no delivered card. The cost of these is included. The final line uses all 18 primary generation costs divided by compliant primary turns. Local actions are excluded. A typical live app may retry and cost more. [Per-call counts](evidence/measurements.json).
