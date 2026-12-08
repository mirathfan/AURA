> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Firebase performance and integrity

Home/Closet/Profile now share the supported 1,000-item query bound, reducing distinct SDK views while preserving a 1,001st sentinel. Default model retrieval candidate bounds remain unchanged. Cached snapshots are incomplete; only confirmed server data supports totals. SDK callback/document-visit counts measure local work, not cloud invoices.

|Lifecycle|Measured subscriptions|
|---|---|
|Signed-in Home|9|
|Closet after Home|10|
|Previously accumulated tab/history/detail screens|Up to 28 during the sustained run;20 extra tab transitions stayed 28|
|Empty Wishlist→Explore, before fix|9→11→13|
|Same route, after fix|9 across five consecutive cycles|
|Logout|1 global non-user subscription|
|Account switching|Old user subscriptions released; new scoped set attached|
|Cold offline/reconnect|9 Home /10 Closet; no duplicate stack created|

Tabs intentionally remain mounted, so a higher first-visit plateau is not by itself a leak. The demonstrated stack-growth path was corrected and independently retested. Listener callbacks and queued inventory flushes discard obsolete account data. Native sign-out shows Welcome with user listeners removed.

The 242 authenticated security/lifecycle checks include 24 general, 11 shopping ownership, 34 wardrobe save, 38 wishlist, 38 financial, 12 consent, 22 media, 18 account deletion, 23 ingestion races and 22 indexing recovery. The final indexing run passed in 170.86 s, including bounded retry/concurrency/recovery tests. Four global indexing slots, 40 per sweep and 8 non-quota attempts are preserved. Duplicate jobs, deleted/changed items, consent, leases and account boundaries remain enforced; no production scheduler throughput claim follows from these tests.

Financial 75-case benchmarks, duplicate wear/save requests and historical owned-reference tests preserve arithmetic and garment identity. Local 1,000-item styling now succeeds instead of rejecting at 500. Unindexed inventories continue to skip unnecessary embeddings. Exact index coverage and concurrent cloud worker throughput still require an authorized deployed rehearsal.

See security results (local evidence), backend size results (local evidence), native listener cycles (local evidence) and [cost controls](COST_PROTECTION.md).

Independent final Admin reads compare all 1,000 expected unique garment IDs and 7,000 identity fields against the native scale template. The saved body values are 70.866142 inches, 176.369810 pounds and 39.370079 inches chest/bust. The confirmed interrupted-write retry remains exactly one stable-ID record after reopening. See data integrity (local evidence).
