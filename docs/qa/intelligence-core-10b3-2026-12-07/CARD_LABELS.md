> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Titles follow the final pieces

Both the styling helper and the native editorial title could infer “Minimal Sneaker Fit” from a minimal vibe and generic footwear. A correct response title alone could still render incorrectly. The shared styling fallback now avoids the footwear claim. AuraLookCard applies groundedLookTitle to the editorial title with the actual pieces. The same check handles generated and saved agent titles.

|Footwear|Earlier evidence|Corrected native evidence|
|---|---|---|
|Chelsea boots|A-2 (local evidence)|A-1 (local evidence) and undo (local evidence)|
|Ballet flats|E-2 (local evidence)|Controlled flats (local evidence)|
|Oxford shoes|I-1 (local evidence)|I-1 (local evidence) and A-2 (local evidence)|
|Saved composition|Saved control (local evidence)|Detail readback (local evidence)|

The resolver checks supported footwear types against shoe roles, so an Oxford shirt alone cannot certify Oxford shoes. It also checks recognized garments, materials, color terms and occasion evidence. When the proposed heading conflicts, it uses an available garment or a neutral fallback. Missing role metadata limits precision. Nested copy is grounded separately after sorting and repair.

The search included chat, Home, details, saved lists, calendar, swipe and thumbnail consumers. Shared components benefit from the change. Chat, carousel and saved detail were observed natively. Calendar and every legacy or standalone thumbnail path were not individually exercised. No canvas dimensions, geometry, navigation, private photos or user-authored outfit titles were changed. Synthetic silhouettes establish label behavior only. Zero false sneaker headings appeared in the checked outputs. Arbitrary adjective or material combinations remain a language risk.
