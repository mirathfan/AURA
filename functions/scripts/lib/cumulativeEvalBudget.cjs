// Local evaluation tooling only. One authorization survives every process/run.
// No network or credentials belong in this module. All money uses integer nano-USD.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { PRICES } = require("./liveEvalBudget.cjs");

const SNAPSHOTS = Object.freeze({
  "gpt-5.4-mini": "gpt-5.4-mini-2026-03-17",
  "gpt-5.4": "gpt-5.4-2026-03-05",
});
const CACHED_PRICES = { "gpt-5.4-mini-2026-03-17": 0.075, "gpt-5.4-2026-03-05": 0.25 };
const MAX_INPUT = 100000;
const MAX_OUTPUT = 4096;
// Double standard uncached pricing, including all output/reasoning tokens.
// Covers published regional/private-processing uplifts without assuming a discount.
const RESERVATION_MULTIPLIER = 2;
const ALLOWED_FIELDS = new Set(["model", "input", "instructions", "text", "temperature", "top_p", "reasoning", "max_output_tokens", "store", "stream", "service_tier", "metadata"]);
const digest = value => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));

function atomicWrite(file, value) {
  const temporary = `${file}.${process.pid}.${crypto.randomBytes(8).toString("hex")}.tmp`;
  const fd = fs.openSync(temporary, "wx", 0o600);
  try { fs.writeFileSync(fd, JSON.stringify(value, null, 2) + "\n"); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  fs.renameSync(temporary, file);
  const directory = fs.openSync(path.dirname(file), "r");
  try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
}

function prepareRequest(args) {
  if (!args || typeof args !== "object" || Array.isArray(args) || Object.keys(args).some(key => !ALLOWED_FIELDS.has(key))) {
    throw new Error("Unreviewed request fields; no upstream request permitted.");
  }
  const model = SNAPSHOTS[args.model] || args.model;
  if (!CACHED_PRICES[model] || !PRICES[model]) throw new Error("Unreviewed model pricing.");
  if (args.service_tier && args.service_tier !== "default") throw new Error("Only standard service is permitted.");
  if (args.instructions != null && typeof args.instructions !== "string") throw new Error("Instructions must be text.");
  if (!Array.isArray(args.input) || !args.input.length || args.input.some(message =>
    !message || !["developer", "system", "user", "assistant"].includes(message.role) ||
    Object.keys(message).some(key => !["role", "content", "type"].includes(key)) ||
    (message.type != null && message.type !== "message") ||
    typeof message.content !== "string" && (!Array.isArray(message.content) || message.content.some(part =>
      !part || part.type !== "input_text" || typeof part.text !== "string" || Object.keys(part).some(key => !["type", "text"].includes(key)))))) {
    throw new Error("Only standalone text messages are permitted.");
  }
  if (args.max_output_tokens != null && (!Number.isSafeInteger(args.max_output_tokens) || args.max_output_tokens < 1)) throw new Error("Invalid output limit.");
  const body = { ...args, model, max_output_tokens: Math.min(args.max_output_tokens ?? MAX_OUTPUT, MAX_OUTPUT), service_tier: "default", store: false };
  // Count every serialized field, including developer instructions and JSON schema.
  // UTF-8 bytes bound byte-tokenized text; reserve additional framing overhead.
  const inputUpperBound = Buffer.byteLength(JSON.stringify(body), "utf8") + 4096;
  if (inputUpperBound > MAX_INPUT) throw new Error("Input exceeds the reviewed conservative token ceiling.");
  const price = PRICES[model];
  const reservedNanoUSD = Math.ceil((inputUpperBound * price.input + body.max_output_tokens * price.output) * 1000 * RESERVATION_MULTIPLIER);
  return { body, model, requestedModel: args.model, inputUpperBound, maxOutputTokens: body.max_output_tokens,
    reservedNanoUSD, requestSha256: digest(body) };
}

function openCumulativeBudget(authorizationPath, { initialize = false } = {}) {
  authorizationPath = path.resolve(authorizationPath);
  const authorization = read(authorizationPath);
  if (authorization.maxUSD !== 3 || authorization.maxAttempts !== 30 || !authorization.authorizationId || !authorization.objectiveSha256) {
    throw new Error("Phase 10B requires the original $3 / 30-attempt authorization.");
  }
  const ledgerPath = path.resolve(authorization.ledgerPath);
  if (path.dirname(ledgerPath) !== path.dirname(authorizationPath)) throw new Error("Ledger must stay beside its authorization.");
  const authorizationHash = digest({ authorizationId: authorization.authorizationId, objectiveSha256: authorization.objectiveSha256,
    maxUSD: authorization.maxUSD, maxAttempts: authorization.maxAttempts, ledgerPath });
  function transaction(fn) {
    const lockPath = `${ledgerPath}.lock`;
    let lock;
    try { lock = fs.openSync(lockPath, "wx", 0o600); }
    catch { throw new Error("Evaluation ledger is locked; no request sent. Never remove an active lock."); }
    try { fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, createdAt: Date.now() })); fs.fsyncSync(lock); return fn(); }
    finally { fs.closeSync(lock); fs.unlinkSync(lockPath); }
  }
  function load() {
    const state = read(ledgerPath);
    if (state.version !== 1 || state.authorizationHash !== authorizationHash || state.attempts.length !== state.requests ||
        state.requests > 30 || !Number.isSafeInteger(state.reservedNanoUSD) || state.reservedNanoUSD < 0 || state.reservedNanoUSD > 3e9 ||
        state.attempts.some((a, i) => a.number !== i + 1 || !Number.isSafeInteger(a.reservedNanoUSD) || a.reservedNanoUSD <= 0) ||
        state.attempts.reduce((sum, a) => sum + a.reservedNanoUSD, 0) !== state.reservedNanoUSD) throw new Error("Evaluation ledger integrity check failed.");
    return state;
  }
  transaction(() => {
    if (fs.existsSync(ledgerPath)) { load(); return; }
    const current = read(authorizationPath);
    if (!initialize || current.initialized) throw new Error("Missing cumulative ledger; budget reset refused.");
    // If interrupted between these writes, fail closed instead of recreating a budget.
    atomicWrite(authorizationPath, { ...current, initialized: true });
    atomicWrite(ledgerPath, { version: 1, authorizationHash, authorizationId: authorization.authorizationId,
      createdAt: Date.now(), maxUSD: 3, maxAttempts: 30, requests: 0, reservedNanoUSD: 0, attempts: [] });
  });
  function check(state, prepared, stage) {
    if (!["initial", "retest"].includes(stage)) throw new Error("An evaluation stage is required.");
    const stageCeiling = stage === "initial" ? 24 : 30;
    if (state.haltedReason || state.requests >= stageCeiling || state.reservedNanoUSD + prepared.reservedNanoUSD > 3e9) {
      throw new Error("Cumulative attempt/spend ceiling reached; no request sent.");
    }
  }
  return {
    ledgerPath,
    state: () => transaction(load),
    preview(args, { stage = "initial" } = {}) {
      const prepared = prepareRequest(args);
      return transaction(() => {
        const state = load(); check(state, prepared, stage);
        return { model: prepared.model, inputUpperBound: prepared.inputUpperBound, maxOutputTokens: prepared.maxOutputTokens,
          nextReservedUSD: prepared.reservedNanoUSD / 1e9, cumulativeReservedUSD: state.reservedNanoUSD / 1e9,
          requests: state.requests, afterNextReservedUSD: (state.reservedNanoUSD + prepared.reservedNanoUSD) / 1e9,
          remainingAttemptsAfterNext: 30 - state.requests - 1, permitted: true };
      });
    },
    reserve(args, { stage, scenario }) {
      if (!/^[a-zA-Z0-9_.-]{1,100}$/.test(scenario || "")) throw new Error("Synthetic scenario identifier required.");
      const prepared = prepareRequest(args);
      return transaction(() => {
        const state = load(); check(state, prepared, stage);
        const attempt = { number: state.requests + 1, stage, scenario, requestedModel: prepared.requestedModel,
          model: prepared.model, inputUpperBound: prepared.inputUpperBound, maxOutputTokens: prepared.maxOutputTokens,
          reservedNanoUSD: prepared.reservedNanoUSD, requestSha256: prepared.requestSha256, status: "reserved", startedAt: Date.now() };
        state.requests++; state.reservedNanoUSD += prepared.reservedNanoUSD; state.attempts.push(attempt);
        atomicWrite(ledgerPath, state);
        return { body: prepared.body, number: attempt.number, reservedUSD: prepared.reservedNanoUSD / 1e9 };
      });
    },
    settle(number, { status, usage, durationMs, firstTokenMs, firstByteMs, responseModel, httpStatus } = {}) {
      return transaction(() => {
        const state = load(), attempt = state.attempts[number - 1];
        if (!attempt || attempt.status !== "reserved") throw new Error("Unknown or already settled attempt.");
        attempt.status = ["completed", "failed", "interrupted"].includes(status) ? status : "failed";
        attempt.durationMs = Math.max(0, Math.round(durationMs || 0));
        for (const [key, value] of Object.entries({ firstTokenMs, firstByteMs, httpStatus })) if (Number.isFinite(value)) attempt[key] = value;
        const input = usage?.input_tokens, output = usage?.output_tokens, cached = usage?.input_tokens_details?.cached_tokens ?? 0,
          reasoning = usage?.output_tokens_details?.reasoning_tokens ?? 0;
        const valid = [input, output, cached, reasoning].every(value => Number.isSafeInteger(value) && value >= 0) && cached <= input && reasoning <= output;
        if (responseModel && responseModel !== attempt.model) state.haltedReason = "Unexpected response model; pricing requires review.";
        if (valid && (input > attempt.inputUpperBound || output > attempt.maxOutputTokens)) state.haltedReason = "Provider usage exceeded reserved token bounds.";
        attempt.usageComplete = valid && !state.haltedReason;
        if (attempt.usageComplete) {
          attempt.inputTokens = input; attempt.outputTokens = output; attempt.cachedInputTokens = cached; attempt.reasoningTokens = reasoning;
          const price = PRICES[attempt.model];
          attempt.usageEstimatedNanoUSD = Math.ceil(((input - cached) * price.input + cached * CACHED_PRICES[attempt.model] + output * price.output) * 1000);
        }
        // Keep the entire reservation even when usage is cheaper or unavailable.
        atomicWrite(ledgerPath, state); return attempt;
      });
    },
  };
}

module.exports = { prepareRequest, openCumulativeBudget, SNAPSHOTS, MAX_INPUT, MAX_OUTPUT, RESERVATION_MULTIPLIER };
