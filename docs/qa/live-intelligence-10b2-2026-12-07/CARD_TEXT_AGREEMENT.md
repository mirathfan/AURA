> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Selection, validation and display

**FAIL on user-visible agreement.** All 17 generated compositions match raw item sets, including reordered batches. All 13 generation diagnostics reported no model repair and no validation errors. The other two displays are local selection and undo. No intermediate pre-serialization snapshot was collected. Matching ID sets and repair flags do not imply unchanged wording.

| Card | Attempt / raw position | Review |
| --- | --- | --- |
| A-1.1 | [1, 2] | Raw #2 became first. It still compares itself with the first and suggests an unprovided car journey. |
| A-1.2 | [1, 1] | Raw #1 became second. “Relaxed on top” is questionable for a slim knit under a regular coat. |
| A-1.3 | [1, 3] | Cream-and-olive title survived despite only cream, black, brown and camel/tan tags. |
| A-2.1 | [2, 1] | Raw black shoe claim corrected to brown. Wrong underlying batch position. Sneaker heading contradicts boots. |
| H-1.1 | [3, 1] | Raw black corrected to brown. “Required” reflects an app constraint. Wind assertion remains and a reason ends mid-thought. |
| H-2.1 | [4, 1] | Same base knit, equal-rated coat described as warmer. Taxi duration correct. Boot/trouser IDs exact. |
| E-2.1 | [5, 1] | No preceding skirt card exists. The app claims a top-only change. Sneaker heading contradicts ballet flats. |
| C-1.1 | [6, 1] | Garments align. Required grey trousers came from the app. Platform detail survives in intro. |
| I-1.1 | [7, 1] | Office invented upstream of generation. Sneaker heading contradicts black Oxfords. |
| old-A1.1 | [8, 1] | Names and delivered garments align. Technical boot label is awkward. |
| old-A2.1 | [9, 3] | Raw #3 promoted. Cream tone mentioned for a white shirt and stone trouser. No cream garment recorded. |
| old-A2.2 | [9, 1] | Raw #1 placed second. Exact repeat of first dinner look. Names align. |
| old-A2.3 | [9, 2] | Raw #2 placed third. Names align. |
| old-A3.1 | local | Exact second-option copy, including scarf. No generation. |
| old-A4.1 | [10, 1] | Only shoes changed. Generic Clean Casual Fit UI label drops date detail. “Sturdier” lacks construction evidence. |
| old-A5.1 | local | Undo exact. Payload still uses boots-swap title. Clean Casual Fit heading is generic. |
| old-A6.1 | [11, 1] | Only trousers changed. Existing boots presented as part of a new edge. Dinner retained. |
| old-holdout-rain.1 | [12, 1] | Rain shell and boot IDs correct. Caveat improves the lead. Rain protection remains overstated. |
| old-holdout-override.1 | [13, 1] | Orange polo and olive layer align. Unrequested white is a preference conflict. |

A-1 and old-A2 each delivered three. Review used displayed payload order with the first card visually observed, plus selection proof for old-A2's second. The screenshots do not show every carousel position. Side-by-side raw and final details (local evidence) include exact IDs and nested fields. The native fallback in `src/components/aura/AuraLookCard.tsx:351` assigns a sneaker title from vibe alone. Compare boots (local evidence), flats (local evidence) and Oxfords (local evidence).

The A-2 tip about adding a coat refers to an optional extra rather than a selected item. H-2 says to skip a puffer, consistent with its removal. Price panels distinguish shopping from closet items and expose a Wishlist control. No wishlist-to-owned handoff was executed. The J-1 bottom is a category error even though the listing price is real within the fixture.
