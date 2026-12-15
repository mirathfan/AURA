# GitHub synchronization

[Draft PR #11](https://github.com/mirathfan/AURA/pull/11) tracks `integration/aura-intelligence-2026-12-07`. The [integration record](INTEGRATION.md) lists the historical base, original local commits and patch verification.

The publication check fetches the expected prior tip, verifies fast-forward ancestry and scans every newly reachable blob. After a normal push it compares the local commit, freshly fetched remote branch, advertised remote ref and the PR head. It checks each new commit’s ancestry and verifies that the pull request is open, draft, unmerged and has no auto-merge configuration.

## Published acceptance commit

All **18** commits from `b079b66` through [`4117ad8`](https://github.com/mirathfan/AURA/commit/4117ad8ab4172bcffe33ae752202ebc26fbce742) were verified in the fetched integration branch. They comprise three original Phase 10B.6 commits, seven mailbox commits, seven local regression and correction commits, and the acceptance report. All 133 newly reachable blob/path pairs passed the content scan. GitHub confirmed that the pull request was open, draft, unmerged and had no auto-merge setting. Both before and after this publication GitHub reported zero configured workflows, workflow runs and deployments.

The pull request API briefly returned the previous head after the branch ref advanced. A subsequent independent read matched the advertised remote ref and the local commit exactly. [Per-commit publication receipt](evidence/publication.json).

This documentation-only receipt follows the verified acceptance commit. The final branch and PR head can be checked with the commands below.

```sh
git ls-remote origin refs/heads/integration/aura-intelligence-2026-12-07
gh api repos/mirathfan/AURA/pulls/11 --jq '[.head.sha, .draft, .state, .merged]'
```
