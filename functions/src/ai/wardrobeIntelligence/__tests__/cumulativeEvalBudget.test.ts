import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { prepareRequest, openCumulativeBudget } = require("../../../../scripts/lib/cumulativeEvalBudget.cjs");

const directories: string[] = [];
const request = { model: "gpt-5.4-mini", input: [{ role: "user", content: "Synthetic wardrobe only" }] };
const initial = { stage: "initial", scenario: "A-1" };
function fixture() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "aura-budget-test-")); directories.push(directory);
  const authorization = path.join(directory, "authorization.json"), ledger = path.join(directory, "ledger.json");
  fs.writeFileSync(authorization, JSON.stringify({ authorizationId: "synthetic-test-only", objectiveSha256: "frozen-test-objective",
    maxUSD: 3, maxAttempts: 30, ledgerPath: ledger }));
  return { authorization, ledger, budget: openCumulativeBudget(authorization, { initialize: true }) };
}
afterAll(() => directories.forEach(directory => fs.rmSync(directory, { recursive: true, force: true })));

describe("persistent cumulative evaluation authorization (zero network)", () => {
  test("dry-run proves the next reservation without consuming an attempt", () => {
    const { budget } = fixture(); const plan = budget.preview(request);
    expect(plan.permitted).toBe(true); expect(plan.afterNextReservedUSD).toBeLessThan(3);
    expect(plan.remainingAttemptsAfterNext).toBe(29); expect(budget.state().requests).toBe(0);
  });
  test("restart resumes reservations and counts instead of opening another budget", () => {
    const { budget, authorization } = fixture(); budget.reserve(request, initial);
    const restarted = openCumulativeBudget(authorization); restarted.reserve(request, initial);
    expect(budget.state().requests).toBe(2); expect(restarted.state().reservedNanoUSD).toBe(budget.state().reservedNanoUSD);
  });
  test("lost ledger cannot be recreated even with initialize or another output path", () => {
    const { budget, authorization, ledger } = fixture(); budget.reserve(request, initial); fs.unlinkSync(ledger);
    expect(() => openCumulativeBudget(authorization, { initialize: true })).toThrow(/reset refused/);
    const auth = JSON.parse(fs.readFileSync(authorization, "utf8")); auth.ledgerPath = path.join(path.dirname(ledger), "different-output.json");
    fs.writeFileSync(authorization, JSON.stringify(auth));
    expect(() => openCumulativeBudget(authorization, { initialize: true })).toThrow(/reset refused/);
  });
  test("initial allocation leaves six attempts and the original total stays thirty", () => {
    const { budget } = fixture(); for (let i = 0; i < 24; i++) budget.reserve(request, initial);
    expect(() => budget.reserve(request, initial)).toThrow(/ceiling/);
    for (let i = 0; i < 6; i++) budget.reserve(request, { ...initial, stage: "retest" });
    expect(() => budget.reserve(request, { ...initial, stage: "retest" })).toThrow(/ceiling/);
    expect(budget.state().requests).toBe(30);
  });
  test("dollar cap can stop a request before the attempt limit", () => {
    const { budget } = fixture(); const expensive = { ...request, model: "gpt-5.4", instructions: "x".repeat(80000) };
    let admitted = 0;
    while (admitted < 30) { try { budget.reserve(expensive, initial); admitted++; } catch { break; } }
    expect(admitted).toBeGreaterThan(0); expect(admitted).toBeLessThan(24);
    expect(budget.state().reservedNanoUSD).toBeLessThanOrEqual(3e9);
    expect(() => budget.preview(expensive)).toThrow(/ceiling/);
  });
  test("framing, schema and top-level instructions all count toward the input bound", () => {
    const first = prepareRequest(request), second = prepareRequest({ ...request, instructions: "雪".repeat(100), text: { format: { type: "json_object" } } });
    expect(second.inputUpperBound - first.inputUpperBound).toBeGreaterThan(300);
    expect(() => prepareRequest({ ...request, instructions: "x".repeat(100000) })).toThrow(/token ceiling/);
  });
  test("output including reasoning is clamped and snapshots are pinned", () => {
    const value = prepareRequest({ ...request, max_output_tokens: 100000 });
    expect(value.body).toMatchObject({ model: "gpt-5.4-mini-2026-03-17", max_output_tokens: 4096, store: false, service_tier: "default" });
  });
  test("cached and reasoning tokens are accounted without double-counting output", () => {
    const { budget } = fixture(); const reservation = budget.reserve(request, initial);
    const settled = budget.settle(reservation.number, { status: "completed", responseModel: reservation.body.model,
      usage: { input_tokens: 100, output_tokens: 50, input_tokens_details: { cached_tokens: 40 }, output_tokens_details: { reasoning_tokens: 30 } } });
    expect(settled.usageEstimatedNanoUSD).toBe(273000); expect(settled.reasoningTokens).toBe(30);
    expect(budget.state().reservedNanoUSD).toBeGreaterThan(settled.usageEstimatedNanoUSD);
  });
  test("failed or missing-usage calls retain their full reservations after restart", () => {
    const { budget, authorization } = fixture(); const reserved = budget.reserve(request, initial); const before = budget.state().reservedNanoUSD;
    budget.settle(reserved.number, { status: "failed", durationMs: 60000 });
    const resumed = openCumulativeBudget(authorization).state(); expect(resumed.requests).toBe(1);
    expect(resumed.reservedNanoUSD).toBe(before); expect(resumed.attempts[0].usageComplete).toBe(false);
  });
  test("a crash after reservation leaves an uncertain attempt, never a refund", () => {
    const { budget, authorization } = fixture(); budget.reserve(request, initial);
    const restarted = openCumulativeBudget(authorization); expect(restarted.state().attempts[0].status).toBe("reserved");
    restarted.reserve(request, initial); expect(restarted.state().requests).toBe(2);
  });
  test("tools, remote state, images, unreviewed models and service tiers fail before reservation", () => {
    const { budget } = fixture();
    for (const extra of [{ tools: [{ type: "web_search" }] }, { previous_response_id: "remote" }, { model: "unknown" },
      { service_tier: "priority" }, { input: [{ role: "user", content: [{ type: "input_image", image_url: "https://example.invalid/photo" }] }] }]) {
      expect(() => budget.reserve({ ...request, ...extra }, initial)).toThrow();
    }
    expect(budget.state().requests).toBe(0);
  });
  test("changed limits and corrupt counters fail closed", () => {
    const { authorization, ledger } = fixture(); const auth = JSON.parse(fs.readFileSync(authorization, "utf8"));
    fs.writeFileSync(authorization, JSON.stringify({ ...auth, maxUSD: 4 })); expect(() => openCumulativeBudget(authorization)).toThrow(/authorization/);
    fs.writeFileSync(authorization, JSON.stringify(auth)); const state = JSON.parse(fs.readFileSync(ledger, "utf8"));
    fs.writeFileSync(ledger, JSON.stringify({ ...state, requests: 0, reservedNanoUSD: 1 }));
    expect(() => openCumulativeBudget(authorization)).toThrow(/integrity/);
  });
  test("duplicate settlement cannot reduce or overwrite a reservation", () => {
    const { budget } = fixture(); const attempt = budget.reserve(request, initial); budget.settle(attempt.number, { status: "failed" });
    expect(() => budget.settle(attempt.number, { status: "completed" })).toThrow(/already settled/); expect(budget.state().requests).toBe(1);
  });
  test("unexpected pricing model or out-of-bound usage halts future attempts", () => {
    const { budget } = fixture(); const attempt = budget.reserve(request, initial);
    budget.settle(attempt.number, { status: "completed", responseModel: "unexpected-model", usage: { input_tokens: 20, output_tokens: 10 } });
    expect(() => budget.reserve(request, initial)).toThrow(/ceiling/);
  });
  test("two independent processes cannot oversubscribe the final attempt", async () => {
    const { budget, authorization } = fixture(); for (let i = 0; i < 29; i++) budget.reserve(request, { ...initial, stage: "retest" });
    const modulePath = path.resolve(__dirname, "../../../../scripts/lib/cumulativeEvalBudget.cjs");
    const code = `const {openCumulativeBudget}=require(process.argv[1]);try{openCumulativeBudget(process.argv[2]).reserve(${JSON.stringify(request)},{stage:'retest',scenario:'concurrent'});process.exit(0)}catch{process.exit(2)}`;
    const child = () => new Promise<number | null>((resolve, reject) => { const process = spawn(global.process.execPath, ["-e", code, modulePath, authorization], { stdio: "ignore" }); process.on("error", reject); process.on("exit", resolve); });
    const codes = await Promise.all([child(), child()]); expect(codes.filter(code => code === 0)).toHaveLength(1); expect(budget.state().requests).toBe(30);
  });
});
