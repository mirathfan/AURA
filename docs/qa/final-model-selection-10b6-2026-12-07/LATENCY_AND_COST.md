# Latency and measured cost

| Measure | Mini none | Luna low | Luna medium | Sol medium |
| --- | --- | --- | --- | --- |
| Provider failures | 0 | 0 | 0 | 0 |
| Undelivered application turns | 1 | 0 | 1 | 1 |
| Median generation, seconds | 3.361 | 2.942 | 5.730 | 7.152 |
| Maximum generation, seconds | 4.898 | 5.311 | 12.942 | 21.399 |
| Median validation and formatting, ms | 72.04 | 57.47 | 57.79 | 71.85 |
| Median final response availability, s | 3.760 | 3.603 | 6.020 | 7.462 |
| Mean input / output / reasoning tokens | 4016.8 / 404.5 / 0.0 | 4016.8 / 413.5 / 44.8 | 4016.8 / 855.6 / 489.6 | 4116.8 / 527.6 / 38.7 |
| USD per completed API call | $0.004832875 | $0.000576270 | $0.000797312 | $0.012852417 |
| USD per delivered card turn | $0.005272227 | $0.000576270 | $0.000869795 | $0.014020818 |
| USD per 1,000 API calls | 4.833 | 0.576 | 0.797 | 12.852 |
| Total estimated USD | $0.057994500 | $0.006915245 | $0.009567745 | $0.154229000 |
| Conservative settled USD | $0.057994500 | $0.008506250 | $0.011158750 | $0.186815000 |

Generation is wall time from direct HTTPS dispatch through completion of the response body. AURA used nonstreaming Responses. Time to first token was unobservable. Final availability adds measured prompt preparation and local validation/formatting. It excludes simulator rendering, process startup and production retrieval. Calls ran sequentially with balanced ordering. A single run cannot characterize peak-load or regional tail latency. See [all 48 requests](evidence/requests.json) for exact input, cache reads and writes, reasoning, output, durations, price, reservation and cumulative totals.
