# Personal iPhone test · two to three days

**Start only after the build is available to your account and the deletion contract is verified.** This checklist does not authorize additional API spending. Styling, classification, import and shopping may call paid services against a live backend. Use the fixture rehearsal for those journeys until a separate live budget and operational controls are in place. Never test deletion on your personal account.

Record the build in TestFlight, device model, iOS version, time zone, free storage and network. Use synthetic profiles A and B with visibly different wardrobes for switching. Use a disposable third account for destructive tests. Keep a separate copy of any photos you want to retain.

## Day 1 · install, upgrade and build a closet

- [ ] **Upgrade first if an older build is installed.** On the older build, note a saved outfit and garment. Install the candidate from TestFlight over it. Confirm the same account, original photos, saved outfit, preferences and calendar entries survive. Record the old and new build numbers. A clean install on a separate test device or after preserving local-only work covers the fresh-install case.
- [ ] On a fresh install, time cold launch to the first interactive screen. With an existing disposable account, test your configured sign-in method. On a second account test the other enabled method, Apple or Google. Cancel one sign-in and try again. Verify onboarding appears only when the profile is incomplete.
- [ ] Choose a style, size or fit preference. Change one later in Profile and reopen the app. Verify it persisted on the correct account.
- [ ] Photograph a garment you own. Deny camera access first, recover from Settings, then try again. Use limited photo-library access for a second item. Watch background removal and, with authorized live processing, classification. Check crop, category, color and photo after saving and reopening. Optional AI photo polishing must remain off.
- [ ] Edit a garment, search for it, mark it in laundry, and remove it from laundry. Repeat with a larger wardrobe. Record delays, jumps, blank cells or unexpected changes.
- [ ] If live catalog testing is authorized, use Closet → Add Item → Paste Product Link with [the Zara overshirt](https://www.zara.com/us/en/faux-leather-regular-fit-overshirt-p00155751.html?v1=548926880). Check variant, color, currency, photo and editable metadata against the merchant page on the day of testing. Try an invalid variant separately. A miss should never silently save a different variant. Do not retain a provider image without permission.

## Day 2 · style, edit, save and shop

Use these messages in order in one conversation. Note the exact garment names or take a screenshot after each selection. Use a wardrobe containing a skirt, two different pairs of shoes and a weather-appropriate outer layer.

1. “I have a daytime exhibition and then a relaxed evening event. Give me three options from my closet, with a skirt and easy flat shoes.”
2. “I like the middle one. Keep that exact outfit selected.”
3. “Only replace the shoes with my tan suede loafers. Keep everything else in the same order.”
4. “Actually bring the original shoes back.” Verify both the shoes and the original order on the card.
5. “It will be 48°F and rainy when I walk to dinner. What should I change, and why?” The advice should address rain and warmth without assuming a shoe is waterproof.
6. “Don’t recommend anything I need to buy.” Check that the selected owned look is retained and there is no catalog result.
7. “Now show me one brown jacket under $150 that I could buy.” This is explicit shopping reauthorization. Only test against live catalog after its deployment, consent and budget are separately verified.

- [ ] Save the look. Reopen its conversation and the saved-outfit detail, compare names, photos and order, and schedule the outfit on a test date. Confirm it appears only once in the calendar.
- [ ] If deployed, try Find Similar and visual search with a photo you own. Save a result to Wishlist. Confirm filters, price, source and currency. Missing server support should show a recoverable state.
- [ ] Using a disposable wardrobe, record a purchase once, correct the amount and verify the financial summary. Do not treat a missing ledger, unknown price or mixed currency as zero. Reopen and confirm no duplicate purchase.
- [ ] In a new conversation, ask “What did I pick for the exhibition?” Record what comes from prior conversation history and what the app cannot establish.

## Day 3 · interruption, privacy and device behavior

- [ ] Start an edit on Wi-Fi, change to cellular, background the app, and return. Repeat in Airplane Mode. Check that an interrupted request cannot duplicate the message, garment, saved outfit or charge. Reconnect and confirm recovery.
- [ ] Force quit and relaunch. Reopen the saved outfit and conversation. Leave a large closet open, switch between chat and closet for ten minutes, then return after using the camera or another memory-intensive app. Record memory warnings, lost place, slow transitions or crashes.
- [ ] Switch A → B → A while a screen is loading. Check images, chat, wishlist and financial totals belong to the signed-in account. Sign out and reopen. Report any foreign item or private text immediately and stop that test.
- [ ] Review Privacy & AI. Decline, revoke and re-enable consent on a disposable account. Verify owned closet browsing survives revocation and AI work stays blocked until authorized. Do not manufacture traffic to exhaust real quotas.
- [ ] If notifications are configured and permission is granted, schedule one reminder and verify its timing. Sign out before another test notification. Verify no private details from the previous account appear.
- [ ] Compare Settings → Battery for the test days, with foreground use and duration noted. Capture any crash timestamp and TestFlight feedback. Use the [bug template](BUG_REPORT_TEMPLATE.md) and redact faces, account details and private chat before sharing.
- [ ] **Account deletion is a separate gate.** After the backend fix is confirmed and the account is explicitly disposable, check cancellation and recent authentication before final confirmation. Verify completion and loss of access on that disposable account only.
