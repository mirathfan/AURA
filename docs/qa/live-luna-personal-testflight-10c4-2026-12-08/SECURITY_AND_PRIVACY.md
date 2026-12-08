# Security and privacy · PASS for tested staging boundaries

Actual cloud assertions used signed Firebase user tokens and independent administrator reads to verify the result.

| Boundary | Observed result |
|---|---|
| Authenticated own profile / private fixture | HTTP 200 for the authorized disposable account |
| Unauthenticated and cross-account operations | Callable without authentication returned 401. Other-account reads, writes and deletion were denied. Rules denied unlisted identities and unauthenticated reads. |
| Allowlist and spending ledger | A client could neither enroll a tester nor alter or read private spending controls. The server-only ledger and per-minute counters persist across builds. |
| Consent and maintenance | Revocation prevented paid dispatch with AI_CONSENT_REQUIRED. The kill switch returned HTTP 503 AI_MAINTENANCE. Restoring the authorized switch enabled a new verified call. No guard was bypassed. |
| Media | The QA user could fetch its own authorized fixture. Other-account and unlisted authenticated access were denied. A tokenized download URL is a bearer capability and must stay private. |
| Duplicate, malformed and interrupted operations | Wishlist duplicate save returned one item, malformed input was rejected, and an interrupted deletion continued under the same durable job. |
| Provider limits | The staging transaction enforces independent QA and global limits and a per-account rate counter. Exhaustion and concurrent settlement were exercised on a fresh emulator to preserve the owner's authorization. The live balance was never driven to exhaustion. |
| Runtime isolation | Calls require the staged project and dedicated principal. The signed build lacks production fallback. No production penetration test, data read or mutation was performed. |

A scan of 791 application log entries across 16 staging services found 0 matches for known test emails, UIDs, private media URL patterns, bearer credentials, secrets or the sampled full prompts. This was a bounded scan of application stdout/stderr. Cloud audit logs, platform-controlled identity fields and unknown data patterns are outside that assurance.

The public report contains no raw provider envelope, owner identifier, account password, private signed URL or individual ledger entry. QA evidence remains private locally. See [rollback](ROLLBACK.md) for the staging-specific kill switch and the deletion recovery safeguard.
