# Dinner conversation and state

| Measure | Mini | Luna | Sol | Astra |
| --- | --- | --- | --- | --- |
| Generated turns only | 3/5 | 5/5 | 5/5 | 5/5 |
| Whole flow including local actions | 5/8 | 7/8 | 7/8 | 7/8 |

| Arm | Displayed middle outfit | T3 | T4 change only | T5 restored | T6 | T7 | T8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mini | a-brown-suede-jacket, a-tan-suede-loafers, a-white-oxford, a-wide-grey | exact | a-tan-suede-loafers → a-brown-boots | a-tan-suede-loafers | weak shift | blocked | blocked |
| Luna | a-brown-boots, a-camel-coat, a-cream-hoodie, a-scarf, a-wide-grey | exact | a-brown-boots → a-thin-boots | a-brown-boots | pass | pass | blocked |
| Sol | a-brown-boots, a-brown-leather, a-dark-denim, a-white-oxford | exact | a-brown-boots → a-thin-boots | a-brown-boots | pass | pass | blocked |
| Astra | a-black-tee, a-black-trousers, a-brown-suede-jacket, a-thin-boots | exact | a-thin-boots → a-brown-boots | a-thin-boots | pass | pass | blocked |

T1 and T2 kept the dinner occasion and produced three alternatives on request. Selecting the displayed middle and undoing the swap used actual deterministic helpers. These eight operations across the four trajectories avoided generation. T4 preserved every non-footwear ID in all arms. T6 Mini changed loafers to boots but kept the Oxford and suede combination. Astra's switch to a graphic tee conveyed a much clearer shift. Mini's cold turn lacked a sufficiently warm layer. T3 and T5 were excluded from model credit.

The refusal by itself returned a closet-only acknowledgment in the dry check. With an existing card, agentGraph.ts requires an absent previous outfit for that early return. All four live trajectories instead requested another closet generation, with owned scope. The runner halted before dispatch. An offline replay of the same histories preserved this attempted branch as four blocked turns. The runner resumed at F using the same ledger and frozen inputs. No calls were rerolled, no shopping tool ran, and the T8 reply remains unverified. I separately avoided one shared sparse-closet generation per arm. A blocked call is not a successful local response.
