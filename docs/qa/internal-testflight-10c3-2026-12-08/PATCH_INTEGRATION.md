# Patch integration · PASS

The designated worktree and the fetched branch both started at `c01f7ffdb2009e819d14f979498649c5d4efaef3`. PR #11 was open, draft and unmerged. Before integration, an all-refs Git bundle was verified. Each of eight existing worktrees had its HEAD, index, status and changed or untracked file contents checkpointed privately. The development checkout had 1,497 changes or untracked entries. No reset or clean was used.

The five-message mailbox SHA-256 was `2eadccb92276cf8830f234f09e9e0d666d2f97db0cd79bd92bcd0e2cb13dc454`. None of its stable patch IDs occurred in the prior integration series. All five messages applied with `git am -3` on a separate clean worktree. Their individual patch IDs matched, and the integrated tree was exactly `4eac612490d646336762c663c39a2b06b611cec8`.

| Commit | Integrated change |
| --- | --- |
| `27e1902` | Report the last exhausted quota window to reopen. Existing caps remain unchanged. |
| `68bbb79` | Preserve quota reset times and consent and maintenance notices in chat. |
| `e60e851` | Route explicit two-stop outfit requests in automatic mode. |
| `bf2c74a` | Exercise the isolated backend package with recorded responses and controls. |
| `02ddd24` | Preserve Phase 10C.2 findings, historical comparison and release limits. |

[Commit and patch IDs](evidence/patches.json). The later build-number change and artifact verification tests are separate commits. No historical expectation, deployment, model or spending ledger was changed.
