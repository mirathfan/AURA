> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Actual iOS QA — 2026-12-06

Debug iOS27.2 Simulator, local Firebase, synthetic accounts and controlled provider fixtures. Each result below distinguishes actual UI observation from helper/integration coverage. Fixture products are visibly labelled; no live fashion-quality or provider-retention claim is made. The existing AuraCard geometry was preserved.

| Workflow | Observed UI / stored state | Verdict |
|---|---|---|
|A Fresh install/onboarding |Welcome → fresh Robin registration → manual onboarding → empty Closet; AI declined; corrected name persisted |PASS local |
|B Authentication/restoration |Email sign-in, logout and second-account sign-in; termination/relaunch restored correct session |PASS local; live federated flows unverified |
|C Profile/preferences |Height170→172; before fix saved 170, after fix summary and DB172 |PASS corrected; unit conversion gap remains |
|D Ordinary photo upload |Authorized fixture selected/uploaded, reviewed and persisted as owned Storage media with AI declined |PASS |
|E Background removal |Native Vision reported inference-context unavailable; original photo/manual path survived |PARTIAL; successful cutout unverified |
|F Product-link import |Closet→Add→Paste→Search; Brown Utility Jacket/AURA Fixture/Chocolate/outerwear/USD 119, editable metadata, correct authorized fixture image |PASS fixture preview; permanent provider save disabled |
|G Manual item |Photo/manual recovery → Phase 9 Manual Fixture saved as outerwear/Brown; reopened |PASS |
|H Edit/delete |Renamed Phase 9 Edited Fixture, persisted/reopened, then deleted; Closet11→10 ready items;DB document absent |PASS; reference-aware cleanup verified separately |
|I Search/filter |Black search returned4; Shoes filter1;1,000 closet oldest garment searchable |PASS |
|J Home |Owned hero/recommendation readiness observed; limits and partial subset documented |PASS local; incomplete inventory risks remain |
|K AI conversation |Style Me Today produced a structured owned4-piece fixture card |PASS engineering; live AI quality unverified |
|L Multi-turn editing |Different Shoes preserved top/bottom/jacket IDs and swapped Black Loafers 3→Navy Loafers 7 |PASS observed edit; exact undo/earlier batch covered by tests, not native proof |
|M Saved/reopened outfits |Chat asked for an option when ambiguous; “Save outfit 1” saved the selected edited look. Profile → Saved Outfits reopened all four owned pieces; database IDs matched |PASS |
|N Calendar |Plan tomorrow→Monday, Dec 7→Calendar detail; same4 owned IDs |PASS |
|O Wear/laundry |Wear3→4; recorded cost/ wear$10→$7.50; Hide money concealed amounts; washed→clean/0 since wash |PASS |
|P Shopping recommendations |Explicit Home shopping returned fixture Brown Leather Loafers$89;27 validated-combination reason |PASS fixture |
|Q Find Similar |Disabled-service error observed; isolated fixture flag enabled; retry returned correct Chocolate jacket$119/image |PASS recovery/fixture; live catalog unverified |
|R Wishlist |Saved provider product and reopened; unknown marketZZ/priceunknown stayed Unverified; refresh blocked |PARTIAL; valid-storefront live refresh not tested |
|S Wardrobe intelligence |10 owned/9 ready/1 laundry,3 tops/3 bottoms/2 shoes/2 outerwear;54 valid/36 ready combinations; no invented gap |PASS |
|T Financial intelligence |10 recorded USD costs total550, mean/median55; category150/180/100/120; hidden values stayed hidden |PASS |
|U Consent withdrawal |Privacy revoke persisted; AURA sharing-off gate; no new generation fixture event; new policy prompt observed |PASS |
|V Account switching |Robin→logout→n10; correct owned data/profile |PASS |
|W Account deletion |Recent-auth challenge → reauthentication → locked settling → Retry cleanup → Account deleted. Auth, user root, subcollections and Storage were absent |PASS |
|X Offline/retry |Photo/provider503 fallback and visualdisabled→retry observed; backend timeout/429/500 tested separately |PARTIAL; whole-device radio loss unverified |
|Y Termination/relaunch |Session restoration; bulk Debug stall recovered to 0; blank form cancel left 1000 items/0 drafts |PASS recovery observed |
|Z Large Closet |All7 sizes0/10/50/100/250/500/1000 asserted; actual scroll/search at 1000;bulk-update JS stall retained |PARTIAL performance |

## Representative sanitized screenshots

- Fresh welcome (local evidence), empty Closet (local evidence), corrected registration (local evidence).
- Owned photo (local evidence), product preview (local evidence), editable metadata (local evidence).
- Calendar reopen (local evidence), Find Similar (local evidence), financial totals (local evidence), withdrawn consent (local evidence).
- Incorrect 300 before (local evidence), correct 1000 after (local evidence), deletion pending (local evidence).

DB evidence: photo persistence (local evidence), UI state (local evidence), predelete manual item (local evidence), blank-form cancellation (local evidence). Counts may include an older blank audit draft created before D13; it is not presented as a new ready garment.

## Evidence limits

Successful automation dispatch does not itself prove a workflow passed; observations and stored results are required. Native screenshots cannot prove exact provider costs, and unit tests cannot prove UI rendering. No physical device, push notification, Apple/Google redirect, successful simulator Vision cutout, offline radio sequence or signed TestFlight build was exercised. Actual App Store privacy declarations and accessibility/VoiceOver coverage remain release work.

## Final save and deletion evidence

The saved outfit retained `garment-0004`, `garment-0001`, `garment-0006` and `garment-0003`, including the requested replacement shoes. The actual Saved Outfits card and garment sheet reopened. Database evidence (local evidence), native screenshot (local evidence).

The 1,000-item synthetic account completed deletion after the real ten-minute settling period. The UI reported “Account deleted”; independent inspection found completed/auth-stage tombstone, no Auth identity, no user root/subcollections and no Storage objects. Deletion evidence (local evidence), completed UI (local evidence).
