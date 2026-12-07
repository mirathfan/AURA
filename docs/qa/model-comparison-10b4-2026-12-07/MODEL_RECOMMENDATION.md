# Model decision

**Retain gpt-5.4-mini-2026-03-17 with default effort none as the internal beta reference.** This is the observed target of AURA's existing alias. No production change was made. It is the only tested default below a five-second median. Its instruction and language results require remediation before external acceptance.

## Findings

1. Sol produced the highest mean fashion and compatibility scores. Its matched fashion advantage over Astra was 0.02.
2. Astra sounded most like a personal stylist. The gallery critique explained how ankle contrast redirected attention.
3. Astra led personal preference fit. The two unseen prompts produced very similar clothing choices across models.
4. Luna, Sol and Astra tied at 5/5 generated conversation turns. Astra's graphic tee edit was especially precise. No flow completed the contextual refusal as a local acknowledgment.
5. Mini was fastest at 3.75 seconds median.
6. Luna was cheapest at about $0.87 per thousand generations.
7. Luna was the best cost and quality tradeoff, with slower response times than the baseline. Sol offered the stronger fashion result at a much higher price.
8. The baseline limited language quality, style edits and cold adaptation. The common work/dinner rejection, filtering losses and contextual refusal do not go away with a different model.
9. A hybrid is premature. A deterministic classifier could route harder briefs without a paid turn, but no routing uplift was demonstrated. At 90% Luna and 10% Sol, simple weighted spend is roughly $2.18 per thousand before retries. Sending every request through a paid classifier adds a network interval, another failure path and classifier cost. Changing models mid-conversation risks losing garment references and tone.
10. Retain the current internal baseline while correcting application behavior. No tested setup qualifies for external release.
11. Next validate gpt-6-luna with explicit low effort and the same schema, alongside pinned Mini and a Sol control. Keep complete raw and displayed outputs, matched histories and locked app state. Low effort was not tested and needs separate authorization.
12. For 20 users at 30 monthly generations each, Mini projects to $3.06 and Luna to $0.52 before all non-generation services. See [light and heavy use](OPERATING_COST_PROJECTIONS.md).
13. Fix mixed occasions, orphaned reply fragments, duplicated weather warnings and unnecessary refusal regeneration. Repeat the profile-switch test.
14. Proceed to Phase 10B.5 as a remediation and validation phase. External beta and deployment remain on hold.

## Architecture choices

Keeping Mini minimizes operational change. Using Luna everywhere could reduce spend but currently misses latency and instruction targets. Selective Sol or Astra routing could help critique and complex layering, with no demonstrated benefit to the shared validators. Splitting classification, routine work and expert work increases prompt maintenance and handoff testing. Start with a single generator and deterministic application controls. Reconsider routing only after a measured, blinded comparison on the same difficult turns.
