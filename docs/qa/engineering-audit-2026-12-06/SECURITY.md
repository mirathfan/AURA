> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Security and privacy — 2026-12-06

## Verified local protections

Authenticated emulator tests cover unauthenticated and cross-user read/write/delete/reference attempts; protected entitlements and usage counters; owned-image paths and immutability; foreign shopping snapshots; financial data ownership; consent decisions; account/item deletion fences; late uploads; and cleanup recovery. The independently repeated original baseline was 145 checks. Expanded final suites and any limitations are recorded in [regressions](REGRESSION.md).

Confirmed SSRF corrections pin the actual Undici connection to the validated DNS addresses, reject private IPv4-mapped IPv6 (including hex forms), reject URL credentials and abort/cancel unused response bodies. Ten targeted failing-before cases now pass. Redirects are revalidated. DNS resolution itself is not yet included in one end-to-end deadline, and redirects receive separate transport budgets; that residual P2 remains explicit.

One shared consent transport covers OpenAI, SerpApi and Channel3 endpoints; watches revocation/deletion until body consumption; enforces `store:false`, bounded output and a60 s deadline. SDK retries are disabled to avoid multiplication with application/job retries. Every generation still requires ownership, schemas and quotas. The policy prompt now explicitly identifies Channel3, its selected URLs/queries/locale/preferences, and image-retention restrictions; version2026-12-06 requires renewed choice. Existing October 10 consent is not silently treated as accepting new disclosure.

Native withdrawal blocked AURA requests while ordinary Closet use remained available. Hidden money is omitted from AI context through the existing financial minimization code and tests; deterministic financial answers use recorded purchases/currency groups. No new telemetry field or credential was introduced. Local secret files remain ignored and their values were never printed. Private QA archives/accounts remain outside the deliverable directory.

## Third-party trust boundaries

External product text is untrusted display/context data. Provider IDs, merchant URL, variant selection and storefront/currency are validated; descriptions do not grant tool permission or turn provider items into owned garments. Ordinary owned styling does not independently authorize catalog search. The catalog fixture verifies engineering contracts, not live product accuracy or resistance of every live model to novel injection.

Permanent provider-image retention and AI polishing remain disabled. Authorized geometric test images exercised owned Storage persistence independently. The current [Channel3 Publisher Terms](https://channel3.ai/terms/publishers) were reviewed (effective November 2,2026); merchant rights and contractual retention/benchmark restrictions are not resolved by the availability of an API image URL. No live permanent storage or live provider quality claim is made.

## Dependencies and reachability

Registry snapshot: root 56 advisories(14 high/42 moderate); Functions 41(1 critical/3 high/37 moderate). These are dependency advisory counts, **not confirmed exploitable application findings**.

| Finding | Actual trace / disposition |
|---|---|
|decode-uri-component0.2.2 via query-string |224 KB malformed library-only input exceeded 2 s; native incoming links capped 8 KB and traced Expo Router parser uses URLSearchParams. Alternate web/ReactNavigation reachability unverified. Patch0.5.1 is ESM, existing consumer CJS; no unsafe forced override. [Advisory](https://github.com/advisories/GHSA-qr28-fpjm-wq7f) |
|websocket-driver0.7.5 critical legacy protocol parser |Transitive Firebase RTDB outbound client; no app RTDB server or public WebSocket server path found. This is not evidence of callable remote-code execution. [Advisory](https://github.com/advisories/GHSA-v36f-rjg3-3v46) |
|image-size/tar/Expo MCP ws and zod |Build/assets/development or constrained processing paths; prioritize dependency maintenance and isolated input tests; do not equate dev server advisories with shipped native exposure |
|Background-removal zod3 |Major4 replacement changes library contract; optional polish stays off; dependency upgrade needs targeted compatibility work |

## Unverified production security

Production expired-token rejection, App Check/attestation policy, deployed rules/indexes, IAM/Secrets/scoped service accounts, bucket access/token behavior, Apple/Google sign-in, Apple revocation and signed app declarations require a separate authorized staging/release review. The emulator accepted an expired unsigned token; that assertion is reported as failed, not waived into PASS. No production access or destructive live testing was performed.
