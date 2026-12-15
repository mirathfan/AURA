# AURA 1.0.0 (14) internal TestFlight

Apple confirmed availability for internal testing on December 15, 2026. The release uses the same production account and wardrobe as Build 13. Saving an item, recording an amount paid, or editing an existing piece changes real account data. Cancel a preview to leave the wardrobe unchanged.

## iPhone checks

Open TestFlight, select AURA and install or update to **1.0.0 (14)**. Confirm that your existing closet loads. Keep the two product tests separate. The overshirt link and the black jacket screenshot refer to different examples.

1. **Product link** — Copy the [Zara overshirt link](https://www.zara.com/us/en/faux-leather-regular-fit-overshirt-p00155751.html?v1=605269342) and paste it in Closet and in AURA. Check that the link retains `v1=605269342` even when share tracking parameters are removed. If the retailer cannot be verified, continue with a screenshot. Confirm that the link survives and the draft can be reviewed before saving. A placeholder called “product link” should never be saved.
2. **Jacket screenshot** — Start a fresh Add Item flow with the black jacket screenshot. Inspect the collar, hem and cuffs. The inside label should not add white to the garment colors. If detected, the $129.00 shown in the screenshot should appear as a listed price. A listed price alone should never become a payment.
3. **Details** — Select Casual, Fall and Winter, change Style, clear Fit, and check a past purchase date. If saving a test piece, reopen it and confirm those choices. Check that changing the photo preserves manual edits. On iOS 17 or later, try a blazer photo inside a light border to check the cutout. Existing photos were not automatically reprocessed.
4. **Outfit** — Ask “Give me an outfit for a date night.” Check that the card reflects the occasion, prefers suitable available trousers and omits irrelevant snow gear. Try an explicit streetwear request, then a snowy outdoor walk, and compare the results.
5. **Shopping** — Open Home and check shopping recommendations. When a request fails there should be one clear retry action. The existing provider limits still apply.

## Release checks

- Built from commit `c92d493` and exported for internal TestFlight. Verified the Apple signature, production configuration, privacy manifests and compiled Hermes bundle.
- All 782 mobile tests and 1,274 function tests passed. TypeScript and the functions build passed. Both lint runs completed with warnings and zero errors.
- Verified the consent upgrade path in the emulator and checked the signed app against 31 production services.
- All 22 updated Firebase functions served their latest revisions. All 64 functions were active, all 13 composite indexes were ready, and the Firestore and Storage rules were unchanged.
- Ten live endpoints rejected signed-out calls. These checks did not use a tester’s account or exercise authenticated provider results. The iPhone checks above remain open.
