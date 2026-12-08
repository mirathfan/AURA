> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Tool routing — December 7, 2026

**PASS within tested deterministic scope.** Product-only discovery results now retain their shopping context at response level. Follow-up construction passes that context even when there is no outfit card, preserving `discover` mode, role, currency and strict budget. This fixes the native under-$80 follow-up falling into outfit generation.

| Request family | Intended boundary / evidence |
|---|---|
| Cheaper, another product or another color | Inherit an already authorized product context; standalone ambiguity cannot grant catalog permission. Existing cheaper/reference-price tests remain green. |
| Under $80 after product discovery | Keep footwear and USD; strict cap is 7,999 minor units. Native fixture product at $89 is correctly absent after the lower cap. |
| With what I own / forget shopping | Disable catalog requests and generate from owned available IDs. Native transition passes. |
| Worth buying / own something similar / need another jacket | Existing advisory/ownership/gap paths; a question is not automatic purchase-search authority. |
| Wishlist styling | Existing ownership validation keeps saved shopping products unowned; fixtures and security regressions cover the boundary. |
| Wear history / missing items | Existing deterministic wardrobe tools remain available and preserve unknown-history and financial privacy limitations. |
| Palette exception without the word outfit | Explicit styling instruction now reaches outfit generation rather than palette inventory analysis. |
| Exact selection / restore / save | Deterministic local action; measured native actions make zero model requests. |

The additional tests distinguish EUR/USD and strict category/total budgets, explicit cancellation and product-only follow-ups. A bare amount without clear currency/role does not invent new permission or silently reinterpret the inherited amount. The broader advisory/wishlist/financial suites were rerun; no blanket claim is made for arbitrary natural phrasing.

The complete native session recorded **5 intercepted catalog requests, 6 intercepted embedding requests and 21 local Responses requests** (20 fixture responses plus one deliberate 503), including diagnostic retakes. All actual provider requests and paid consumption were **zero**. Provider evidence (local evidence) documents the boundaries. Channel3 remains primary; no provider selection, retention setting or live credentials were changed by this remediation.
