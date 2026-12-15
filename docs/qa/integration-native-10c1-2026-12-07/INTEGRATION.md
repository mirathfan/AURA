# Integration and preservation

The checkout associated with [draft PR #11](https://github.com/mirathfan/AURA/pull/11) started at `c0f0269`. Its upstream was `b079b660e317083e3c6fca8b17a20049460d21e1`. The three local descendants, in order, were `2b4da61`, `4b1a37f` and `c0f0269`. They retain their original IDs.

Before applying anything, the operator created and verified an all-refs Git bundle and saved each original worktree's HEAD, binary index, status and content of modified or untracked files. Seven worktrees were covered. The original development checkout contained 1,497 such entries. [Preservation evidence](evidence/preservation.json) records checks against those originals and the previously protected QA data and comparison files. The designated integration checkout can fast-forward after publication. The unrelated development branch stays intact.

The seven-message mailbox had SHA-256 `a23555e9b876421399ff9744f0f62d921898d68b14d615815c519bc3ee8f74a7`. In a new worktree on top of the original Phase 10B.6 tip, `git am -3` applied all seven messages without conflicts. Each applied commit's stable patch ID matches the corresponding mailed change. [Commit mapping](evidence/patches.json).

| Additional correction | Reason |
| --- | --- |
| `cf53002` | Added offline replay of the two original museum responses, the shoe edit, the office transition and wet walking. The small synthetic fixtures contain authored proposals. The raw transport captures remain private. |
| `9deb0a6`, `793d867` | The mounted chat sent the original exhibition pairing to general chat. Route explicit garment pairings to styling and keep an explicit purchase on the shopping route. |
| `0c7b70d` | Undo returned the boots at the end of the item list. Restore the historical slots while retaining current metadata on unaffected garments. |
| `c23c7e7` | One displayed selection was missing after an interrupted history write. Retry a transient write once with the same message ID and signed-in owner. Authorization failures and account changes are never retried. |
| `852beb0` | Two refused shopping turns returned a connection message after suspension while the owned-only setting was saved. A standalone refusal now acknowledges that setting locally after consent and sign-in checks. Mixed requests and reauthorization keep the normal route. |
| `52f2a0d` | The first stress run caught a native unmount assertion on the partial wardrobe count. Give the closet header a stable native parent and use off-screen subview clipping only on Android. |

The closet list and the native parent of its count changed. AuraCard components and styles remain unchanged. In particular, `AuraAgentOldStyleOutfitCard`, `AuraAgentOutfitCard` and `AuraOutfitVisualCard` retain their original source. The order correction changes the data supplied to a card. Synthetic local photos were used for the screenshots.

The publication scan covers blobs reachable through the new commits, including intermediate revisions. It checks file types, known local protected values, secret signatures and JSON response envelopes. The private checkpoint, emulator databases, accounts, arguments containing credentials, raw fixtures and compiled apps are outside the repository.
