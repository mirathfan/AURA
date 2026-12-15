# Release simulator acceptance · PARTIAL

The locally built iOS 27.2 Release application used the real staging project, a separate authenticated QA identity and the live provider transport. No metro server or recorded model was used in these native checks. The core closet contained 24 synthetic garments, including laundry exclusions, with developer-owned fixture art.

| Scenario | Observed result |
|---|---|
| Authentication | Email/password sign-in led to the isolated QA home. An app process restart retained only the staging session. |
| Closet and add menu | Populated closet rendered, scrolled and exposed Take Photo, Upload Photo, Paste Product Link and Manual Add. |
| Photo library | The OS permission sheet and picker opened. The authorized drawing was uploaded. Its original remained accessible. The first ingestion failed. With a bounded specialist request deployed, the existing item was retried through the normal media permit and write rules. It reached ready/done with category top and a settled GPT-5.4 Mini vision receipt. |
| Background removal | This synthetic line drawing returned cutout unavailable in the simulator. Original retention and classification succeeded. A successful mask on real iPhone photos is still unverified. |
| Native retailer search | Typed the full Puma swatch 02 URL in the app, then tapped Search. The post-search UI assertion passed. Independently, both deployed callables returned Essentials Men's Tee, Puma White, top, USD 12.99 and a reachable photograph with zero new OpenAI calls. |
| Real conversation and rendering | Actual send produced a Luna response with a gallery/evening card and owned garment detail controls. Chat persistence survived relaunch. |
| Edit and recovery | An initial native follow-up returned a generic server error. The app's Retry control recovered. Stored and rendered versions agreed on white sneakers replacing brown boots. The other three IDs were unchanged. The original error was not reproduced by replaying the client-built request. |
| Undo and save | The native response restored the brown boots and stated that the other pieces were unchanged. The saved acknowledgement was persisted. Independent Firestore reads found exactly one saved look containing all four restored IDs. |
| Calendar | The real calendar tab displayed the week, day selector and weather-permission affordance. No personal calendar was connected. |
| Additional native screens | All four native onboarding steps completed and the staging profile persisted the completion flag. Privacy & AI and Wishlist opened. Saved Outfits reopened the exact look after relaunch. Confirming Log out returned the app to Get Started / Sign In. |
| Physical reliability | Whole-phone airplane mode, camera sensor results, push delivery, thermal behavior and TestFlight installation on hardware were not observed from this Mac. |

The camera action displayed the real OS permission prompt and returned to the closet without a sensor capture in Simulator. Testing on the personal iPhone is still required for a camera image, a successful cutout and airplane-mode recovery. The Mac’s shared network was left unchanged.

Screenshot and operation evidence is held privately. Key files include `native-proof/closet-with-items.png`, `native-proof/live-chat-result.png`, `native-proof/actual-retry.png`, `native-proof/after-undo-final.png`, and `native-proof/after-save-final.png`. The QA Firestore history was compared with the visible card and a separately read saved-outfit document. Personal identifiers, provider envelopes and unredacted images are excluded from Git. No AuraCard layout file changed. The separate physical-device [testing guide](https://developer.apple.com/documentation/xcode/testing-a-release-build) explains why device performance and network conditioning still need an iPhone pass.

## Interrupted Firestore connection

A fresh demo Firestore emulator ran the application Firebase client SDK under an authenticated synthetic identity and the staged rules. Disabling network access on that client left its cached closet readable. A favorite edit became a pending local write while the server still held the original value. Re-enabling the connection acknowledged the edit exactly once, cleared the pending state and left one item on the server. The emulator exited. This checks the data layer independently of the iPhone radio, latency and native offline interface.
