import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import http from "node:http";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { openCumulativeBudget } = require("../../../../scripts/lib/cumulativeEvalBudget.cjs");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { createEvaluationHandler } = require("../../../../scripts/lib/cumulativeEvalTransport.cjs");

describe("cumulative evaluation transport (offline)", () => {
  let dir: string, server: http.Server, url: string, budget: any, upstream: jest.Mock, control: any;
  const args = { model: "gpt-5.4-mini", input: [{ role: "user", content: "Synthetic local evaluation." }] };
  beforeEach(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "aura-transport-test-"));
    const auth = path.join(dir, "authorization.json");
    fs.writeFileSync(auth, JSON.stringify({ authorizationId: "test", objectiveSha256: "test", maxUSD: 3, maxAttempts: 30, ledgerPath: path.join(dir, "ledger.json") }));
    budget = openCumulativeBudget(auth, { initialize: true });
    const frozenPath = path.join(dir, "frozen.json"); fs.writeFileSync(frozenPath, JSON.stringify({ scenarios: [{ id: "A1", stage: "initial" }] }));
    control = { mode: "dry", scenario: "A1", stage: "initial", frozenSha256: crypto.createHash("sha256").update(fs.readFileSync(frozenPath)).digest("hex") };
    upstream = jest.fn(async () => new Response(JSON.stringify({ status: "completed", model: "gpt-5.4-mini-2026-03-17", usage: { input_tokens: 30, output_tokens: 20 }, output: [] }), { status: 200 }));
    const handler = createEvaluationHandler({ budget, token: "local-test-token", controlPath: path.join(dir, "control.json"), frozenPath,
      evidenceDir: path.join(dir, "evidence"), getKey: () => "offline-test-key", upstreamFetch: upstream });
    server = http.createServer(handler); await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${(server.address() as any).port}/v1/responses`;
  });
  afterEach(async () => { await new Promise<void>(resolve => server.close(() => resolve())); fs.rmSync(dir, { recursive: true, force: true }); });
  const send = async (url: string, dir: string, control: any, body: any, token = "local-test-token") => {
    fs.writeFileSync(path.join(dir, "control.json"), JSON.stringify(control));
    return fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  };
  it("proves dry run with zero upstream calls and zero persistent reservations", async () => {
    expect((await send(url, dir, control, args)).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled(); expect(budget.state().requests).toBe(0);
    const proof = JSON.parse(fs.readFileSync(path.join(dir, "evidence", fs.readdirSync(path.join(dir, "evidence"))[0]), "utf8"));
    expect(proof.proof.afterNextReservedUSD).toBeLessThan(3); expect(proof.upstreamCalls).toBe(0);
  });
  it("reserves durably before the only upstream fetch and pins model, output, retries and redirects", async () => {
    upstream.mockImplementationOnce(async (_url, options) => {
      expect(budget.state().requests).toBe(1); expect(options.redirect).toBe("error");
      expect(JSON.parse(options.body).model).toBe("gpt-5.4-mini-2026-03-17");
      expect(JSON.parse(options.body).max_output_tokens).toBe(4096);
      return new Response(JSON.stringify({ model: "gpt-5.4-mini-2026-03-17", usage: { input_tokens: 30, output_tokens: 20 } }));
    });
    const result = await send(url, dir, { ...control, mode: "live", dryRunVerified: true }, args); await result.text();
    expect(result.status).toBe(200); expect(upstream).toHaveBeenCalledTimes(1);
    expect(budget.state().attempts[0].usageComplete).toBe(true);
  });
  it("retains an unknown failed charge without retrying", async () => {
    upstream.mockRejectedValueOnce(new Error("No response"));
    await send(url, dir, { ...control, mode: "live", dryRunVerified: true }, args);
    expect(upstream).toHaveBeenCalledTimes(1); const state = budget.state();
    expect(state.requests).toBe(1); expect(state.attempts[0].usageComplete).toBe(false); expect(state.reservedNanoUSD).toBeGreaterThan(0);
  });
  it.each(["unauthorized", "off", "unfrozen", "unreviewed-model", "no-dry-proof"])("blocks %s without spending", async kind => {
    const value = { ...control, mode: "live", dryRunVerified: true };
    if (kind === "off") value.mode = "off"; if (kind === "unfrozen") value.scenario = "unknown"; if (kind === "no-dry-proof") value.dryRunVerified = false;
    await send(url, dir, value, kind === "unreviewed-model" ? { ...args, model: "unknown" } : args, kind === "unauthorized" ? "bad" : undefined);
    expect(upstream).not.toHaveBeenCalled(); expect(budget.state().requests).toBe(0);
  });
});
