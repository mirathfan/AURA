# Compound occasions

The public mobile parser recognizes linked settings before dispatch. The backend intent and shared session reducer keep their order in the existing occasion field, such as `office to dinner`. Existing persisted single-setting briefs remain readable. Retrieval and generation receive that label alongside the user’s words. The validator independently reads the proposed setting, requires each requested phase and rejects an unrelated extra setting. Ownership, wardrobe eligibility, garment locks and formality still apply.

| Public-parser test | Expected brief |
| --- | --- |
| Work during the day and dinner afterwards | Office to dinner |
| Work followed by drinks | Office to drinks |
| University followed by dinner | Campus to dinner |
| Business meeting followed by a date | Office to date |
| Dinner followed by a concert | Dinner to concert |
| Daytime event followed by an evening event | Daytime event to evening event |
| Casual lunch and evening plans | Lunch to evening event |
| Indoor event with outdoor walking | Indoor event to outdoor walk |

The eight parser tests failed before the correction. Negative controls cover alternatives, negation, a missing phase, office versus nightclub, business casual versus nightclub, and professional meeting versus cocktails. A separate public-callable control caught an additional issue. The intent parser flattened “job interview” to “office”, allowing a casual proposal. Preserving the interview label fixed it. The full request builder and callable now reject the nightclub proposal, casual interview, missing phase and extra nightclub phase, all four with valid structured bodies. [Public-path control results](evidence/public-occasions.json). The existing office critic also checks inappropriate gymwear and slides.

All four original D bodies delivered a card on the first attempt. The simulator accepted the original Mini response on profile C and separately routed profile A’s work-and-evening prompt through the structured path. [View the rendered office-to-dinner card](evidence/office-to-dinner.jpg). The parser recognizes explicit links in English. An implicit transition or unfamiliar occasion can still require clarification.

On the simulator, an already-running Functions worker initially served the previous parser. After restarting only the local workers, the same intentionally casual reply reached the repair branch. A second local fixture provided smart-casual clothing and the persisted card retained the interview occasion. No live model was asked to repair it. [Native before and after](evidence/native-interview.json).
