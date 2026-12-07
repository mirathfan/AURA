# Compatibility and availability

All four exact IDs appeared on the authenticated models endpoint and completed 19 Responses calls each. No substitution. The official model references below list Responses, structured outputs and function calling. Only text plus the same JSON schema was used. Optional tools, service upgrades, explicit cache lifetimes, sampling controls and reasoning arguments were omitted. The default service tier and store=false were set. A schema check used Ajv and the application's semantic validator followed it. No claim that strict mode was explicitly forced.

| Official API family | Tested ID | Context | Output limit | Effective reasoning |
| --- | --- | --- | --- | --- |
| [Mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | gpt-5.4-mini-2026-03-17 | 400,000 | 128,000 | none |
| [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) | gpt-6-luna | 1,050,000 | 128,000 | medium |
| [Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol) | gpt-6.2-sol | 1,050,000 | 128,000 | medium |
| [Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra) | gpt-6.2-astra | 1,050,000 | 128,000 | medium |

Mini accepts none and higher reasoning settings through xhigh. Luna supports none through max and defaults to medium. Sol and Astra do not accept none. Both returned medium. The latter two allow up to 922,000 input tokens. This default-settings comparison includes differences in reasoning, tokenization, cache reuse and provider scheduling. Medium effort can produce zero reported reasoning tokens for an individual response. [Reasoning guidance](https://developers.openai.com/api/docs/guides/reasoning). Prices and limits were reviewed December 7, 2026. Recheck before any future run.
