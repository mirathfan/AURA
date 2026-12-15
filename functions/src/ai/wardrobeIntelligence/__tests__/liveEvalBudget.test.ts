// eslint-disable-next-line @typescript-eslint/no-var-requires
const { createBudgetedClient, reservation, validateLimits } = require("../../../../scripts/lib/liveEvalBudget.cjs");

const request = { model: "gpt-5.4-mini", input: [{ role: "user", content: "Synthetic wardrobe fixture" }], text: { format: { type: "json_object" } } };
const limits = { maxRequests: 2, maxUSD: 1, maxInputTokens: 32768, maxOutputTokens: 2048 };

describe("future live evaluation hard caps (no network)", () => {
  test("default missing request or spending limits fail closed", () => {
    expect(() => validateLimits({ maxUSD: 1 })).toThrow();
    expect(() => validateLimits({ maxRequests: 1 })).toThrow();
    expect(() => validateLimits({ ...limits, maxUSD: Number.NaN })).toThrow();
  });
  test("unknown model pricing is rejected before transmission", () => {
    expect(() => reservation({ ...request, model: "unreviewed-model" }, limits)).toThrow(/reviewed price/);
  });
  test("concurrent requests reserve synchronously and cannot exceed the count", async () => {
    const transport = jest.fn().mockResolvedValue({ output_text: "{}", usage: { input_tokens: 10, output_tokens: 20 } });
    const client = createBudgetedClient({ responses: { create: transport } }, { ...limits, maxRequests: 1 });
    const results = await Promise.allSettled([client.responses.create(request), client.responses.create(request)]);
    expect(results.map(result => result.status)).toEqual(["fulfilled", "rejected"]);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(client.state.requests).toBe(1);
  });
  test("spending ceiling prevents even the first over-budget request", async () => {
    const transport = jest.fn();
    const client = createBudgetedClient({ responses: { create: transport } }, { ...limits, maxUSD: 0.000001 });
    await expect(client.responses.create(request)).rejects.toThrow(/ceiling/);
    expect(transport).not.toHaveBeenCalled();
  });
  test("failed/timeout attempts retain their full reservation", async () => {
    const transport = jest.fn().mockRejectedValue(new Error("synthetic timeout"));
    const client = createBudgetedClient({ responses: { create: transport } }, { ...limits, maxRequests: 1 });
    await expect(client.responses.create(request)).rejects.toThrow("synthetic timeout");
    await expect(client.responses.create(request)).rejects.toThrow(/ceiling/);
    expect(client.state.reservedUSD).toBeGreaterThan(0);
    expect(client.state.usageComplete).toBe(false);
    expect(transport).toHaveBeenCalledTimes(1);
  });
  test("SDK retries, background storage and output length are explicitly bounded", async () => {
    const transport = jest.fn().mockResolvedValue({ output_text: "{}" });
    const client = createBudgetedClient({ responses: { create: transport } }, limits);
    await client.responses.create(request);
    expect(transport).toHaveBeenCalledWith(expect.objectContaining({ max_output_tokens: 2048, service_tier: "default", store: false }), { maxRetries: 0, timeout: 60000 });
  });
  test.each([
    { tools: [{ type: "web_search" }] }, { previous_response_id: "previous" }, { background: true },
    { service_tier: "priority" }, { input: [{ role: "user", content: [{ type: "input_image", image_url: "https://fixture.example/image" }] }] },
  ])("rejects unmetered inputs or paid capabilities %j", override => {
    expect(() => reservation({ ...request, ...override }, limits)).toThrow(/standalone/);
  });
  test("oversized text is rejected before transport", () => {
    expect(() => reservation({ ...request, input: [{ role: "user", content: "x".repeat(40000) }] }, limits)).toThrow(/token ceiling/);
  });
});
