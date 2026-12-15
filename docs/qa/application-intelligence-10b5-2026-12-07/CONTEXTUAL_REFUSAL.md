# Shopping scope and selection

| Turn | Observed behavior |
| --- | --- |
| Shopping refusal with an active look | “I’ll stick to your closet.” The existing look and selection remained. No generation, embedding or catalog attempt. |
| Closet-only scope plus another styling request | The public callable generated one new look using owned items, without a repair. |
| Keep this look and change the shoes | The native result changed one footwear ID and retained the other four items. One local generation and zero catalog searches. |
| Withdraw shopping while a product is selected | The public callable acknowledged a selected look containing a synthetic catalog shoe with zero generation attempts. The response contract instructs the client to retain the existing selection. |
| Find a jacket under $100 | The native path attempted one local catalog search and zero outfit generations. Its $119 fixture was excluded. The existing shopping tests check the strict upper bound. |
| Dislike a garment or request an edit | A garment-specific negative preference alone does not withdraw shopping permission. |

All four T8 histories used their own preserved preceding responses. Each previously tried to generate another look. Each now takes the acknowledgement branch before dispatch. The selected outfit remains available for the next edit. No model was asked to supply missing T8 text.

[Additional public-callable scope controls](evidence/public-scope.json) · [Before withdrawal](evidence/refusal-before.jpg) · [After withdrawal](evidence/refusal-after.jpg) · [Recorded operation counts and persisted state](evidence/native.json)
