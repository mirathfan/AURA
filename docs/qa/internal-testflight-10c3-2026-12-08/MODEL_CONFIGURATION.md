# Model configuration

| Route | Verdict | What answers |
| --- | --- | --- |
| Deployed structured outfit generation | **PASS for source identification** | The deployed `runAuraStylingAgent` package resolves `AURA_OUTFIT_GENERATION_MODEL` and defaults to **`gpt-5.4-mini`**. No override appeared in the function environment. The active Cloud Run revision received 100% of traffic. |
| Deployed general assistant | **PASS for source identification** | The existing `askAura` implementation specifies **`gpt-5.4`** for general conversation. The accompanying stream implementation also contains general-chat calls to that model. AURA uses different routes for different tasks. Some actions resolve locally without a model. |
| Candidate’s internal Luna profile | **PASS offline** | `gpt-6-luna`, low reasoning, default service tier, `store=false` and the existing structured output schema and validators passed the emulator-only controls. Fixture requests cannot forward to a live model. |
| Fresh live response or billing measurements | **UNVERIFIED** | No live generation, catalog search, classification or model judge was invoked. No change was made to the production model. |

There is no new TestFlight installation from this phase. These are the model settings the existing service implements, established by reading its source and deployment metadata. The build itself does not choose a new production model.

To test live Luna later, obtain separate deployment and spend authorization. Package a separate non-production backend and project, configure its own server-side credentials and spending ceiling, enforce an internal-account allowlist, consent, quota, maintenance and rollback controls, and implement an explicitly scoped live transport for that target. Verify authenticated canaries and quality there before pointing an internal build to it. The current emulator-only switch must stay fail-closed in production.
