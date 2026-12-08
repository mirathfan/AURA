# Live catalog results

A disposable account used deployed staging callables. The initial text and two image searches returned no usable products because image validation failed. After correcting the CDN rule, all three returned distinct provider IDs within each result set. Duplicate IDs and price ceilings were checked separately. These are listed prices and can change at checkout.

| Query | Results | Highest listed price |
|---|---:|---:|
| Black wide-leg trousers, USD 70 ceiling | 6 | USD 67 |
| Synthetic navy shirt, image only | 12 | USD 45 |
| Same shirt plus text, USD 60 ceiling | 3 | USD 29.99 |

Examples include tfjjRNQ, Wide Leg Trousers at USD 35, and J6LtvCc, Mki Seersucker Wide Leg Trousers at USD 60. The first image-only set included multiple youth products despite the existing age filter. Subsequent work added a retailer-title check. The counts above describe the actual original responses before that correction.
