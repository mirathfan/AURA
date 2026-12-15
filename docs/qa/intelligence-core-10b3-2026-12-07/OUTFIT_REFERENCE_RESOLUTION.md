> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Match the displayed look before editing

In A-1 the final visible IDs in order were **outfit-2, outfit-1, outfit-3**. A response-local numeric suffix does not establish position. Sorting, filtering and repair can change the displayed order. The previous implementation missed “middle option” and sent the first displayed card's jeans and puffer. See before (local evidence), after (local evidence) and selection records (local evidence).

## Resolution

- Use the retained assistant array for the relevant same-chat batch. Resolve first, second, numbered and last by position. Middle requires an odd batch of at least three. Out-of-range, two- and four-way middles clarify. “Other” needs one remaining alternative.
- Match a description on one item in a unique card. “Earlier” indexes the preceding available batch. A named piece after a product-only turn needs a single match in inventory. A selected ID is checked with a sorted role and item signature because IDs repeat in different messages.
- For a constrained edit, pass that exact card to generation, preserve non-edited slots and validate the output against current inventory. A deleted piece, absent role or missing history blocks an unsupported success. The server also checks missing references. An explicit jacket request can address a unique outerwear slot.
- Exact undo looks for earlier owned versions with identical non-shoe pieces and a different shoe. B-2 combines explicitly numbered roles locally. No shopping or generation is needed for these deterministic operations.

## Verified identity

|Stage|Owned IDs|
|---|---|
|A-1 displayed middle|a-black-turtleneck, a-black-trousers, a-camel-coat, a-brown-boots|
|A-2|a-black-turtleneck, a-black-trousers, a-camel-coat, a-oxfords|
|Undo and saved readback|Exact original four IDs, one saved record|
|Separate carousel middle after laundry|a-black-cargos, a-black-puffer, a-black-tee, a-brown-boots, a-gray-beanie|

E-2 originally followed a failed E-1. In a separate empty conversation the identical phrase now asks for a real base (local evidence) with no generation and no card. In a valid two-option conversation it changes only the top on the skirt look. That positive path used a fixture repair. Old-A3 and old-A5 match exactly. Turn data (local evidence) includes all items and attempted requests.

History resolution remains bounded to available chat batches. It cannot recover arbitrary missing days or reliably interpret every indirect reference. Novel paraphrases, a deeper history and offline conflict recovery remain assessment work.
