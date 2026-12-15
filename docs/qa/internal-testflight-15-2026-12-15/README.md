# AURA 1.0.0 (15) internal TestFlight

Apple confirmed availability for internal testing on December 15, 2026. In TestFlight, select AURA and install **1.0.0 (15)**. This build uses the existing production wardrobe. Cancel at review to avoid changing a saved piece. Updating the app leaves existing images as they are.

## iPhone checks

1. **Date outfit** — In a new AURA conversation, ask “Give me an outfit for a date”. With suitable closet items, expect a card even if the forecast is freezing and the closet has no heavy coat. Then ask for a snowy outdoor walk. Check that the new recommendation accounts for the cold.
2. **Screenshot cutout** — Start with a fresh upload of a tall product screenshot showing a jacket below part of another photo. Check for stray jeans and status icons above the jacket. Check both cuffs, the collar and the hem. On the detail page, the title and source should sit below the photo. For a previously saved cutout, open Edit and replace the photo using the original screenshot.
3. **Zara preview** — Paste the [overshirt link](https://www.zara.com/us/en/faux-leather-regular-fit-overshirt-p00155751.html?v1=605269342) into Closet and AURA separately. Compare the listing and variant before continuing. A catalog image can be previewed. Supply your own photo to save the piece. Verify that the editable draft keeps the link and any available listing details, and that the listed price does not count as spending. If the provider is unavailable, try the screenshot fallback.
4. **Earlier reports** — Repeat the [Build 14 Add Item and Home checks](../internal-testflight-14-2026-12-15/README.md). In particular, check the color of the separate black jacket, the editable occasion and season selections, the purchase date, and shopping recommendations.

## Release checks

- Mobile source `0063e5a` and backend source `9953316`. All 783 mobile tests and 1,281 backend tests passed. Type checking, the functions build and both lint runs passed with 23 mobile and 117 backend lint warnings.
- The Swift regression checks use synthetic masks. The cleanup targets a dominant garment separated by a wide empty gap. Touching objects and similarly sized objects can remain together.
- Replaying catalog results with a simulated primary lookup and real image decoding produced five preview images and a listed price of $119. The exact listing had no SKU. It stayed in review without borrowing the SKU of another variant. Provider availability, prices and images can change.
- The upgrade test and 12 consent checks passed in the Firestore emulator.
- The product preview callable passed a separate emulator check using a synthetic account with the earlier combined request limit already reached. Repeating the link without share parameters reused the preview. The estimated daily credit ceiling remains unchanged.
- Verified the signed internal export, Hermes bytecode and consent policy across 31 services. All 14 updated functions were serving their new revisions. All 64 functions were active, all 13 composite indexes were ready, and the Firestore and Storage rules were unchanged.
- Ten production endpoints rejected signed-out calls. The tests did not use a tester’s wardrobe or make a paid production lookup. Signed-in iPhone behavior remains to be confirmed.
