> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Offline intelligence benchmark — December 7, 2026

The final Jest baseline grows from 1,136 to **1,184 Functions tests** and from 607 to **737 mobile tests**: **178 additional behavioral cases** (48 backend, 130 mobile). Ten redundant profile assertions that did not pass profile data into the tested code were removed during final review and are not counted. Twelve additional real Firestore-rule cases increase security/lifecycle coverage from 242 to **254**.

The new mobile suite tests independent state fields and transitions, temperature units, clearing/undo, bounded normalization, shopping permission/currency, unsupported technical claims, every covered text surface, precise ordinal/color/other references, role restoration and ambiguity. The backend suite replays all 19 preserved model outfits and tests every frozen profile's real inventory for completeness, laundry and foreign-ID boundaries. Additional node/graph/shopping cases catch dropped state, wrong routing and product-only context. Cold-base validation, unchanged empty roles, recorded warmth and event inference have dedicated failures that the previous logic would not satisfy.

| Profile | Frozen items | Offline distinction |
|---|---:|---|
| A | 31 | Contemporary/relaxed, multiple footwear and layer choices |
| B | 10 | Minimalist capsule with laundry exclusion |
| C | 16 | Professional wardrobe and tailored roles |
| D | 11 | Expressive streetwear; only footwear is in laundry |
| E | 13 | Feminine inventory, dress/skirt and distinct footwear |
| F | 3 | Sparse closet, no footwear; incomplete result must stay honest |
| G | 320 | Large varied inventory, ownership and availability boundaries |
| H | 16 | Cold-weather layers; footwear technical properties remain unknown |
| I | 32 | Explicit avoided colors and relaxed/wide fit preferences |
| J | 18 | Shopping/financial context with owned-item boundaries |

These are 570 frozen garments. All ten inventories are used in backend assertions; native replay covers A, H and I. Ten-profile offline coverage is not ten-profile live fashion evaluation.

Evidence categories remain separate:

- **Deterministic code assertions:** Jest, production-helper intelligence audit, security rules and benchmarks.
- **Preserved response replay:** 19 actual prior outfit outputs, exact IDs retained while targeted unsupported claims are removed. No new model call.
- **Synthetic provider tests:** fixed catalog/embedding/model transports for integration behavior, not an intelligence score.
- **Native observations:** actual handler/callable/UI/storage flows using those fixtures; 14 primary assertions plus seven override/retry assertions.
- **Future live requirements:** unexecuted v2 scenarios; no result inferred from deterministic success.

The existing intelligence audit remains **213 PASS, 0 FAIL, 36 UNVERIFIED** out of 249 assertions. The original 36 prompts/profile hash were preserved and their routing rerun. Exact generated alternatives, selected-version histories and complete rendered sequences are unavailable, so **zero** previously unverified turns became established. Historical recheck (local evidence) records this per turn. Its source audit retains the original December 6 specification date; this report records the December 7 rerun.

The existing agent gate passes 30/30 without an LLM judge. Its synthetic aggregate is not a new live quality score. Financial benchmark: 75 cases. All three shopping benchmarks and the wardrobe/intelligence checks pass.

Reproduce targeted cases from the repository root:

```sh
npm test -- --runInBand src/lib/auraRemediation.test.ts
npm --prefix functions test -- --runInBand src/ai/wardrobeIntelligence/__tests__/remediation10b1.test.ts
node scripts/audit-aura-intelligence.cjs --set development --output [local path]
```

Use [REGRESSION](REGRESSION.md) for full commands and machine summary (local evidence) for final counts.
