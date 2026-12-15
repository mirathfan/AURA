# Native acceptance

The test target was a disposable iPhone Simulator running iOS 27.2, connected to its own Firebase emulators with ten synthetic wardrobes. The largest of those ten contained 320 garments. Recorded responses went through AURA’s request construction, validators, rendering, selection and persistence. Synthetic images were served locally. The production card renderers were unchanged.

The automation used two routes. Most turns exercised the actual mounted screen’s send, navigate and restore handlers through a private QA bridge. The keyboard test used the real text field and native controls. The evidence compares screen text and card order with the matching message documents in the emulated Firestore. No instrumentation was included in the shipping source.

## Original responses

| Conversation | Native result |
| --- | --- |
| Daytime exhibition followed by a relaxed evening event | The Luna-medium recording displayed `e-charcoal-knit`, `e-black-skirt`, `e-ballet-flats`, `e-camel-coat`. The Sol-medium recording displayed the first three pieces. Both retained the transition to evening and used one local generation fixture each. |
| Office followed by dinner | The card kept the office-to-dinner occasion and the charcoal knit, grey trousers, brown boots, camel coat and steel watch. Four original proposals and four negative controls also passed the public request path offline. |
| Matinee with wet walking | The reply named the warm layers and specifically advised checking whether the brown Chelsea boots are waterproof before walking in rain. It made no unsupported waterproofing claim. |
| Three looks, middle selection, swap, undo, save, reopen | The middle card was selected. Changing only the shoes replaced `a-brown-boots` with `a-tan-suede-loafers`. The visible reply named Tan Suede Loafers. Undo restored both the original IDs and their order. The saved outfit document, the reopened ten-message conversation and the saved-detail screen agreed. [Exact IDs](evidence/edit-persistence.json). |
| Shopping refusal and reauthorization | The refusal kept the selected owned outfit and displayed “I’ll stick to your closet.” An explicit jacket request under $150 returned one synthetic Brown Utility Jacket from one in-memory catalog fixture and made zero generation requests. Ordinary internal transport still refused external dispatch. [Catalog receipt](evidence/catalog.json). |

The original museum proposals were rejected on the preserved 10B.6 base. On the intermediate integrated build, the unmodified museum prompt still reached general chat and showed a connection message. The final version reached the styling route. The two medium-model names identify the origin of the replayed content. Neither model was called during acceptance.

## Interruptions and ownership

A controlled HTTP 503 produced a recoverable error. A subsequent explicit retry returned the office outfit. The history write test injected a single transient failure after rendering. The same message ID was retried while the same user remained signed in. Independent tests cover persistent errors, authorization errors and a change of owner. An intentional account switch during a delayed generation left the destination's 320-item account with no foreign pieces and no new chat. When privacy status could not be confirmed, chat was withheld. Tapping retry restored it with no catalog or generation request. [Provider retry](evidence/retry-native.json), [in-flight switch](evidence/interrupt-switch.json), [privacy retry](evidence/privacy-retry.json).

The first soak exposed three individual answer or persistence failures and a native crash. Two refusals retained the owned-only scope in Firestore and contacted no provider, but showed an error in chat. One selection remained visible without its stored message. Both failure paths now have targeted regressions. The first run’s counts and exceptions remain in [the initial stability record](evidence/stability-summary.json). The final native trial is reported separately.

The pre-fix explicitly saved synthetic record was privately backed up and conditionally removed from the disposable emulator before repeating save from an empty baseline. The repeat saved exactly one record. No source wardrobe or user-owned account was reset.

## Keyboard, storage and boundary checks

A two-user-turn conversation used the real iOS text field and a physical tap on the on-screen Send control. The exhibition response rendered four matching IDs and consumed one local generation fixture. The typed refusal preserved the same selected outfit and appeared in Firestore with zero additional generation or catalog requests. An accessibility-label tap did not reliably submit the typed text in this simulator. The physical tap and the independently read documents supply the acceptance evidence. [Keyboard and card receipt](evidence/literal-native.json), [follow-up receipt](evidence/literal-two-turns.json), [second turn](screenshots/literal-refusal.jpg).

A paginated independent read verified all 470 garments in the ten test wardrobes. Each document's creation and update times were identical. Only the requested saved outfit had been added. The separate test with 1,001 synthetic garments exercised the partial-count message, then switched back to ten items in the same process. [Partial closet](screenshots/boundary-partial.jpg), [complete closet](screenshots/boundary-complete.jpg), [mounted counts](evidence/closet-boundary.json).

The [selected operation receipts](evidence/native-turns.json) show the replies, card contents, selected IDs, ownership checks, persistence comparison and fixture counts. The [timed session](PERFORMANCE.md) retains the two quota rejections.
