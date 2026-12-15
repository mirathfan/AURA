const fs = require("node:fs");
const path = require("node:path");

// Standard text-token pricing checked December 6, 2026. Unknown models fail closed.
// https://developers.openai.com/api/docs/models/gpt-5.4-mini
// https://developers.openai.com/api/docs/models/gpt-5.4
const PRICES = Object.freeze({
  "gpt-5.4-mini": { input: 0.75, output: 4.50 },
  "gpt-5.4-mini-2026-03-17": { input: 0.75, output: 4.50 },
  "gpt-5.4": { input: 2.50, output: 15 },
  "gpt-5.4-2026-03-05": { input: 2.50, output: 15 },
});

function positive(value, name, integer = false) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0 || (integer && !Number.isSafeInteger(number))) {
    throw new Error(`${name} must be an explicit positive ${integer ? "integer" : "number"}.`);
  }
  return number;
}

function validateLimits(values) {
  return {
    maxRequests: positive(values.maxRequests, "maxRequests", true),
    maxUSD: positive(values.maxUSD, "maxUSD"),
    maxInputTokens: positive(values.maxInputTokens ?? 32768, "maxInputTokens", true),
    maxOutputTokens: positive(values.maxOutputTokens ?? 2048, "maxOutputTokens", true),
  };
}

function reservation(args, limits) {
  const price = PRICES[args.model];
  if (!price) throw new Error("No reviewed price for the requested model.");
  if (args.tools?.length || args.previous_response_id || args.conversation || args.background ||
      args.service_tier && args.service_tier !== "default" ||
      !Array.isArray(args.input) || args.input.some(message =>
        !["developer", "system", "user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" && (!Array.isArray(message.content) || message.content.some(part =>
          part.type !== "input_text" || typeof part.text !== "string")))) {
    throw new Error("Budgeted evaluation accepts standalone text-only requests with no external tools.");
  }
  // UTF-8 bytes conservatively bound text tokens; include schema plus framing reserve.
  const inputBound = Buffer.byteLength(JSON.stringify({ input: args.input, text: args.text }), "utf8") + 4096;
  if (inputBound > limits.maxInputTokens || inputBound > 100000) throw new Error("Evaluation input exceeds the conservative token ceiling.");
  const usd = (inputBound * price.input + limits.maxOutputTokens * price.output) / 1e6;
  return { inputBound, usd: Math.ceil(usd * 1e9) / 1e9 };
}

function createBudgetedClient(client, values) {
  const limits = validateLimits(values);
  const ledgerPath = values.ledgerPath ? path.resolve(values.ledgerPath) : undefined;
  let lock;
  if (ledgerPath) {
    fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
    // Never silently reset an existing run's reservations or overlap two runs.
    if (fs.existsSync(ledgerPath)) throw new Error("Evaluation ledger already exists; choose a new output path.");
    lock = fs.openSync(`${ledgerPath}.lock`, "wx", 0o600);
  }
  const state = { requests: 0, reservedUSD: 0, usageEstimatedUSD: 0, usageComplete: true, limits, attempts: [] };
  function persist() {
    if (!ledgerPath) return;
    fs.writeFileSync(`${ledgerPath}.tmp`, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
    fs.renameSync(`${ledgerPath}.tmp`, ledgerPath);
  }
  persist();
  return {
    state,
    responses: { async create(args) {
      const amount = reservation(args, limits);
      if (state.requests >= limits.maxRequests || state.reservedUSD + amount.usd > limits.maxUSD + 1e-12) {
        throw new Error("Evaluation hard request/spend ceiling reached; no request sent.");
      }
      // Reserve synchronously before awaiting transport, including errors/timeouts/repairs.
      state.requests += 1;
      state.reservedUSD = Math.ceil((state.reservedUSD + amount.usd) * 1e9) / 1e9;
      const attempt = { number: state.requests, model: args.model, inputUpperBound: amount.inputBound, reservedUSD: amount.usd, status: "reserved" };
      state.attempts.push(attempt); persist();
      try {
        const response = await client.responses.create({ ...args, max_output_tokens: limits.maxOutputTokens, service_tier: "default", store: false }, { maxRetries: 0, timeout: 60000 });
        attempt.status = "completed";
        const usage = response.usage;
        if (Number.isFinite(usage?.input_tokens) && Number.isFinite(usage?.output_tokens)) {
          const price = PRICES[args.model];
          attempt.inputTokens = usage.input_tokens; attempt.outputTokens = usage.output_tokens;
          state.usageEstimatedUSD += (usage.input_tokens * price.input + usage.output_tokens * price.output) / 1e6;
        } else state.usageComplete = false;
        return response;
      } catch (error) {
        attempt.status = "failed"; state.usageComplete = false;
        // Do not persist a provider exception, request body, credential or private header.
        throw error;
      } finally { persist(); }
    } },
    close() {
      persist();
      if (lock !== undefined) { fs.closeSync(lock); fs.unlinkSync(`${ledgerPath}.lock`); lock = undefined; }
    },
  };
}

module.exports = { PRICES, validateLimits, reservation, createBudgetedClient };
