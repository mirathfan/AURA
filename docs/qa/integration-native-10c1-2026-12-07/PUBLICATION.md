# GitHub synchronization

[Draft PR #11](https://github.com/mirathfan/AURA/pull/11) tracks `integration/aura-intelligence-2026-12-07`. The [integration record](INTEGRATION.md) lists the historical base, original local commits and patch verification.

The publication check fetches the expected prior tip, verifies fast-forward ancestry and scans every newly reachable blob. After a normal push it compares the local commit, freshly fetched remote branch, advertised remote ref and the PR head. It checks each new commit’s ancestry and verifies that the pull request is open, draft, unmerged and has no auto-merge configuration.

The independently fetched acceptance commit and final documentation receipt are recorded here after publication.
