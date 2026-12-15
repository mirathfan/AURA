# Model routing

| Path | Staging configuration | Other environments |
|---|---|---|
| Structured outfit generation and bounded repair | GPT-6 Luna, low reasoning, default service tier, storage disabled, existing output schema and validators. One outfit has a 3,072 output-token ceiling and three outfits have a 4,096 ceiling. | Production retains its existing Mini configuration. |
| General conversation and streaming | Server selects GPT-6 Luna, low reasoning, default tier, storage disabled. | Existing production general assistant remains unchanged. |
| Legacy conversation and outfit generation | Luna is selected only in the approved staging runtime. | Existing routes elsewhere remain unchanged. |
| Specialist operations | Separate embedding and vision models retain their roles. Unsupported provider requests fail before dispatch. | No conversion to a conversational model as a universal substitute. |
| Recorded internal rehearsal | The offline emulator profile rejects provider transport. | This remains separate from staging. |

The account returned HTTP 200 for the exact `gpt-6-luna` model inventory request. That lookup has no generation usage. Actual generation evidence, including the model returned by the provider, is recorded in [live results](LIVE_LUNA_RESULTS.md). OpenAI publishes the [model specification](https://developers.openai.com/api/docs/models/gpt-6-luna) and [pricing](https://developers.openai.com/api/docs/pricing).

The user cannot select the model or raise the budget from the client. The transport checks project ID, numeric project ID, Cloud Run runtime identity, account allowlist, consent revision, deletion fence, operating switch and the durable reservation before dispatch. Paid SDK retries are disabled. Decisions such as saving, undo and financial arithmetic remain in application code.
