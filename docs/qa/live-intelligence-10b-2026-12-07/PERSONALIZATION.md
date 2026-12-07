> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Personalization and memory — December 7, 2026

**PARTIAL.** Paid evidence covers three of ten profiles, not a matched cross-profile experiment. A and H overlap strongly in garment types; the sample cannot establish broad personal-style understanding.

Profile I's ordinary request produces a boxy black tee, wide grey trousers, muted olive overshirt, black boots and a watch. It respects avoided orange/white colors and preferred relaxed silhouettes (1/1 baseline preference-focused turn). The orange holdout initially routes to palette analysis instead of styling. After the general routing/temporary-override correction, the actual model uses the orange polo and keeps other pieces neutral. Independent Firestore read verifies saved preferences are unchanged (1/1 temporary override persistence check). The regular-fit polo only partly fits the relaxed request, so this is not an unqualified personalization success.

The metadata personal-style dimension averages 3.58/5 across 19 returns. This repeated-outfit rating is not 19 independent users. There is no controlled evidence that identical prompts produce meaningfully distinct styles for all ten profiles. Negative feedback B2–B4, learning from repeated rejection, seasonal preferences and older relevant conversations are unverified live.

Empty style memory previously triggered an unnecessary query embedding. The production preflight now checks for any stored memories before embedding; two regression cases cover empty and failure behavior. The evaluation used explicit synthetic embeddings, not paid semantic retrieval. Saved preferences still apply when memories are empty. No semantic-memory quality claim is made from that fixture.

All 84 returned owned-item references belong to the current synthetic user and none is in laundry. Security tests separately exercise cross-user access/ownership. Current-context selection is cleared on account/chat changes. These observations support the tested boundaries, not a universal privacy proof.

Profile J's seed attempted a per-purchase `hidden` property unsupported by the actual schema. That test assumption was corrected openly: the real global hide-money setting was enabled, then a native question returned no monetary values. Frozen profile inputs and actual prompts are both preserved, including normalization differences. See profile persistence (local evidence), chat scope (local evidence), and [financial tests](TOOL_ROUTING.md).
