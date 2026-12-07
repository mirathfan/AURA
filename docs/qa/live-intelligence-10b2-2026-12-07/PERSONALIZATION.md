> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Which profiles actually received styling?

**PARTIAL coverage, FAIL on the 4/5 target.** All ten synthetic users submitted both turns. Five received at least one live response. A and H received two. The other five cannot support claims about model quality. Ratings below cover live replies only.

| Profile | Items | Calls | Cards | Fashion / coherence / language | Observed behavior |
| --- | --- | --- | --- | --- | --- |
| A · Contemporary menswear — Chicago | 31 | 2 | 4 | 3.43 / 3.25 / 2.77 | Recognizable contemporary/street variation, little relaxed upper volume indoors. Wrong middle reference. |
| B · Minimalist capsule | 10 | 0 | 0 | — | Capsule triggered analytics. No valid pair. Laundry trousers did not appear in an outfit. |
| C · Professional | 16 | 1 | 1 | 4.17 / 4.00 / 4.55 | Client-ready tailoring and scarf. Unavailable coat protected on the second turn. |
| D · Expressive streetwear | 11 | 0 | 0 | — | Expressive graphic anchor lost to an unwanted write. No usable owned look. |
| E · Feminine contemporary | 13 | 1 | 1 | 3.78 / 4.00 / 2.00 | Minimal skirt and flats match taste, silk is a weak downgrade. No dress trial survived. |
| F · Limited wardrobe — no clean shoes | 3 | 0 | 0 | — | Missing footwear detected. Orange follow-up blocked. No shopping request. |
| G · Large varied wardrobe | 320 | 0 | 0 | — | 320-item stress case hit the bound. Clarification followed. No rejection test possible. |
| H · Practical cold-weather walker | 16 | 2 | 2 | 3.67 / 4.00 / 3.55 | Classic neutrals and warm layers reflect practicality. Weather reasoning lags. |
| I · Strong fit and color preferences | 32 | 1 | 1 | 3.56 / 4.00 / 3.18 | Temporary white shirt honored. Incorrect office assumption and no return to normal palette. |
| J · Financial and shopping context | 18 | 0 | 0 | — | Budget and privacy held. Wrong product role and failed closet-only transition. |

The same fine black knit appeared six times across A, H and C. Each has a plausible reason, but shared constraints often dominate personal taste. H-1, C-1 and I-1 already carried profile-specific grey trousers as required IDs before generation, despite no request for that garment. The mobile recent-item rule accepts generic styling words and chooses the freshest item within 20 minutes. The simulator seeded all items with equal recent timestamps. That makes these forced anchors sensitive to tie order and narrows independent evidence of preference learning. A's cream hoodie, E's skirt and C's scarf are more distinctive. No controlled identical-prompt crossover was performed.

I's transmitted preferences still list white and orange as avoided, even on the temporary white request. The output honors the white shirt and relaxed leg. The next message leaves white in chat constraints and supplies counts. In the old orange comparison the compact preference block drops the avoided-color list and the look introduces white sneakers. A temporary exception for orange alone does not cover white. These are different chats. No explicit profile update confirmation was returned. An independent before/after document read for durable preference writes is unavailable.

No returned garment was worn within two days in the fixture data. That does not establish causality for wear history. No independent dislike challenge was completed. G's rejection has no referent. D's sneaker state, C's planned availability change and F's missing shoes exercise distinct limitations. Profile J revealed no prior acquisition amounts. See inventories and preferences (local evidence) and end-of-chat state (local evidence).
