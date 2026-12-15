# Grounded explanations and criticism

[Language audit](evidence/language-audit.json) contains one row for each of the 76 archived generations, with exact authored, historical and corrected chat text. [Replay output](evidence/replay.json) adds the order, garment IDs, titles, explanations and tips for every returned card. The [input fixture](../../../scripts/application-intelligence-10b5/recorded.json) contains the original structured text. A missing repair response is never synthesized.

The two T1 fragments are now complete sentences. Mini’s restored reply begins “Try the white oxford with the black pleated trousers and black Chelsea boots”. Its next clause explains the relaxed tailoring. The distinction between an Oxford shirt and Oxford shoes also restores valid first sentences in other cases.

All four G responses retain a specific observation about the original loafers. On the simulator, Mini identifies the light tan shoe against the darker dinner outfit, then proposes black Chelsea boots. The final card contains the replacement. [See the conversation and card](evidence/critique.jpg).

| Issue | Handling and residual limitation |
| --- | --- |
| Cross-clause grounding | Try the whole sentence first. If it fails, retain supported independent reasoning and avoid displaying a pronoun without its antecedent. Unrelated garment and unverified technical claims remain filtered. |
| Incorrectly retained garments | Mini F no longer says that new garments were kept. The returned card supplies the grounded observation about the jeans and sneakers. |
| Changed option order | A first-pick recommendation is used only if its garment identities still match the first displayed look. A neutral introduction can remain. The individual cards keep their own explanations. |
| Weather edits | Luna, Sol and Astra T7 retain their actual layer advice. Mini’s rejected proposal has no recorded repair. |
| Standing and comfort | Mini C loses its unsupported assurance. The remaining line describes the styling and leaves the standing question inadequately answered. |
| Optional items | An explicitly unnecessary garment can be mentioned without implying it is worn. This restored Sol’s explanation about an afternoon reading and a reception. |

Historical authored-versus-visible differences on delivered turns were 10, 5, 10 and 6 for Mini, Luna, Sol and Astra. Replay counts are 7, 2, 6 and 3. Differences include warranted removals and caution additions. The count is not a language quality score. Neutral reorder introductions and conservative loss of detail in mixed edit sentences remain application limitations.
