# Personal iPhone test

Use only the version and build number confirmed in [TestFlight delivery](TESTFLIGHT_UPLOAD.md). An older build in TestFlight can connect to a different environment. Check the release receipt before installing.

## Day 1 · Set up the wardrobe

- In TestFlight, open AURA and check the version and build number. Install, launch and sign in with the email address of your verified internal Apple tester. A separate email/password account has been provisioned in staging. Use **Forgot password?** to choose a new staging password. Never share it in a report. Apple and Google sign-in are unavailable in this environment.
- The staging closet should open empty on first use. Signing in with the same email address does not copy your production wardrobe. The app uses a separate Firebase identity and cache. Stop if any production garment appears.
- Complete onboarding. Review Profile → Privacy & AI before giving consent. Add 20–30 garments in small batches, mixing camera captures, photo-library selections and manual entries. Check original images, orientation, cropping, category and background removal. Keep AI photo polishing off.
- Add a product link and note whether the retailer supplies a preview. A paid catalog search is unavailable here. Check the displayed variant and edit the preview. Save only images you own or may keep.
- Change a name, category and laundry state. Scroll the closet, background the app, relaunch and verify each change survived.

## Day 2 · Try Luna

- Start with one everyday look, then try date night, office, Chicago winter and streetwear. Include a wide-fit preference. Check explanations against actual available items. Supply the weather when testing a specific forecast.
- Ask for three distinct outfits. Select the second. Replace only the shoes. Compare garment identities before and after. Undo, save, reopen and place the selected look on the calendar.
- Change occasion, weather and one preference separately. Check that unchanged constraints, clean items and garment ownership are preserved.
- Decline shopping, then ask a normal outfit question. Watch for unsolicited shopping. Explicitly ask for shopping again. Paid catalog transport remains restricted.
- Score each result with the [quality sheet](AI_QUALITY_SHEET.md). A fluent or useful reply does not establish its model. See [server verification](LIVE_LUNA_RESULTS.md).

## Day 3 · Exercise reliability

- Try poor reception and airplane mode. Interrupt one save, turn connectivity back on, and verify exactly one saved item. Check the manual closet still works if AI is unavailable.
- Move repeatedly between chat, the closet, calendar and wishlist. Background, force quit, relaunch and reopen saved outfits. Exercise a larger closet and look for stalling or lost scroll position.
- Check wardrobe statistics and cost per wear against an item with a known price and wear count. Check that currency and excluded items are handled correctly.
- Inspect battery usage and heat after a normal session. Note the time and app state of any termination. Verify notifications only if [feature availability](FEATURE_AVAILABILITY.md) confirms support.
- Revoke AI consent, check that manual actions still work, then log out and back in. Never test destructive account deletion with your personal wardrobe.
