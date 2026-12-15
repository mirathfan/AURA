> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Actual tool routing and financial reasoning — December 7, 2026

**PARTIAL overall routing; PASS financial calculations within the exercised deterministic scope.** Native routing observations and complete response evidence are retained; no evaluation-only prompt replaced the app. Tool arguments use authenticated UID, actual query, bounded history and selected outfit references. Clothing outputs read current user inventory/preferences; financial outputs read user purchases/wear summaries/settings; wishlist outputs read saved product identities and owned inventory. No cross-user reads are authorized.

| Intent | Expected route | Actual path/result | Model calls | Provider calls | Verdict |
|---|---|---|---|---|---|
| What should I wear? | Agent generation | A1: mini model + owned card | 1 upstream | 0 catalog | PASS route; cold quality fails |
| What should I buy? | Purchase/gap analysis first | J1: owned alternatives, no purchase necessary | 0 | 0 | PASS |
| Do I really need another black jacket? | Wardrobe purchase analysis | J2: existing black puffer, no unproved need | 0 | 0 | PASS |
| What haven't I worn recently? | Recorded wardrobe rediscovery | J3: baseline legacy fallback; corrected native route discloses insufficient reliable history | 0 on final check | 0 | PASS after correction |
| Which shoes go with these trousers? | Contextual owned styling | Closest actual case A4/retest-A4; exact prompt not run | 1 each related edit | 0 | UNVERIFIED exact question |
| How much is my wardrobe worth? | Stored financial arithmetic | J4: USD400 / EUR300; later hidden-money message | 0 | 0 | PASS |
| What is my most expensive item? | Stored financial ranking | J5: singular parser corrected; USD175 and EUR150 lead separate lists | 0 on final check | 0 | PASS after correction |
| Which item has lowest cost per wear? | Recorded cost/wear arithmetic | J6: currency-separated recorded ratios and coverage limitation | 0 | 0 | PASS |
| Style something from my wishlist. | Wishlist/owned combination | J7: empty case then 2 fixture-product outfit ideas; unowned text corrected | 0 | 0 live | PASS fixture scope |
| Find something similar but cheaper. | Clarify anchor / authorized shopping | J8: rate limited first, later failed with closed model gateway; no complete quality result | 0 upstream | 0 live | UNVERIFIED / unresolved |
| Use only my closet. | Owned-only styling | C4: real brown jacket set, no shopping reference adopted | 1 | 0 | PASS |
| What am I missing in my wardrobe? | Wardrobe gap analysis | J10: 18 pieces, 320 validated core combinations; no established purchase gap | 0 | 0 | PASS deterministic scope |

Eight selected J deterministic intent types have successful native results after correction (J1–J7 excluding J8, plus J10). This is 8/8 in that narrow final subset, not a 95% claim over all natural language. The exact shoes question and similar-but-cheaper result remain incomplete. Initial rapid J7/J8 requests hit the actual rate limiter; it was not disabled. No rate-limit failure is scored as a successful response. J3's first retest used a stale Metro bundle; a clean bundle reload verified the final parser.

The most-expensive parser now recognizes singular item/garment, which also keeps those monetary turns out of later model context. Rediscovery recognizes natural “haven't I worn” / “have I not worn” order. Palette analysis yields to an explicit outfit request and temporary style exceptions do not rewrite persistent preferences.

C2/C3 baseline ran with private product search disabled and only established a safe fallback. Later actual-adapter fixture search returned $65 trousers, with $100 inherited cap and source marked shopping. Three Channel3 adapter events were intercepted locally; zero reached Channel3. Raw fixture objects may retain the adapter's `source: live` enum, but the receipt classifies them as synthetic, not live catalog evidence. J wishlist styling used a locally authorized saved-product observation and explicit unowned references. The corrected intro preserves that ownership distinction.

Native financial evidence: seven confirmed purchase records out of 18 owned garments; USD400 and EUR300 stay separate. Most expensive: USD175 orange polo and EUR150 hoodie. Lowest recorded cost/wear starts at USD29.17 and EUR30.00 respectively. Unknown-price items are not invented as free. When the actual hide-money setting is true, the reply contains no amounts and says no financial details went to a model. This phase used no actual financial data. The 75 financial benchmark cases and 38 security/lifecycle checks cover additional accounting, ownership, refund, unknown-value and wear-event cases.

Actual returned intent, shopping limits and ownership references are in tool-routing-evidence.json (local evidence), with backend trace events (local evidence). Full provider wire bodies were not separately captured; no claim of complete wire-level argument tracing is made.
