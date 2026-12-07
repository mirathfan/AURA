import OpenAI from "openai";
import { logger } from "firebase-functions";
import { consentedProviderFetch } from "./aiConsent";

// Replacing the transport also covers SDK retries and helper/streaming APIs.
export default class ConsentedOpenAI extends OpenAI {
  constructor(options: ConstructorParameters<typeof OpenAI>[0]) {
    // Application validation and durable jobs own retries. A transport retry
    // cannot know whether an upstream request already consumed tokens.
    super({ ...options, maxRetries: 0, timeout: Math.min(options?.timeout ?? 60_000, 60_000), fetch: async (input, init) => {
      const response = await consentedProviderFetch(input, init);
      if (response.headers.get("content-type")?.includes("application/json")) {
        try {
          const data = await response.clone().json() as { usage?: Record<string, unknown> };
          const usage = data.usage ?? {};
          const tokens = Object.fromEntries(["input_tokens", "output_tokens", "prompt_tokens", "completion_tokens", "total_tokens"]
            .filter((key) => typeof usage[key] === "number").map((key) => [key, usage[key]]));
          logger.info("openai_usage", { status: response.status, ...tokens });
        } catch { /* Never expose response bodies or interrupt the SDK error path. */ }
      }
      return response;
    } });
  }
}
