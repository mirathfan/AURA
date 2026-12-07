import { lookup } from "node:dns/promises";
import { safeFetch, isPrivateOrInternalIp, validateSafeUrlForFetch } from "./safeFetch";

jest.mock("node:dns/promises", () => ({ lookup: jest.fn() }));
const agents: Array<{ options: any; destroy: jest.Mock }> = [];
jest.mock("undici", () => ({ Agent: jest.fn().mockImplementation((options) => {
  const agent = { options, destroy: jest.fn().mockResolvedValue(undefined) };
  agents.push(agent);
  return agent;
}) }));

beforeEach(() => {
  agents.length = 0;
  jest.mocked(lookup).mockResolvedValue([{ address: "93.184.216.34", family: 4 }] as any);
});

test("the connection uses the validated DNS answer without resolving the hostname again", async () => {
  const transport = jest.fn(async (_url, init) => {
    expect(init.dispatcher).toBe(agents[0]);
    const callback = jest.fn();
    agents[0].options.connect.lookup("products.example", { all: true }, callback);
    expect(callback).toHaveBeenCalledWith(null, [{ address: "93.184.216.34", family: 4 }]);
    return new Response("{}", { headers: { "content-type": "application/json" } });
  });
  await safeFetch("https://products.example/item", { expectedKind: "json", transport });
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(agents[0].destroy).toHaveBeenCalledTimes(1);
});

test.each(["::ffff:7f00:1", "::ffff:a00:1", "::ffff:c0a8:101", "::ffff:169.254.169.254"])("rejects private IPv4 mapped IPv6 %s", async ip => {
  expect(isPrivateOrInternalIp(ip)).toBe(true);
  await expect(validateSafeUrlForFetch(`http://[${ip}]/`)).rejects.toMatchObject({ code: "unsafe_url" });
});

test.each(["unsupported", "length", "stream", "redirect"])("cancels the unused body and aborts transport on %s rejection", async kind => {
  const cancel = jest.fn(); let signal: AbortSignal | undefined;
  const stream = new ReadableStream({ start(c) { if (kind === "stream") c.enqueue(new Uint8Array(10)); }, cancel });
  const transport = jest.fn(async (_url, init) => {
    signal = init.signal;
    return new Response(stream, { status: kind === "redirect" ? 302 : 200, headers: {
      "content-type": kind === "unsupported" ? "text/html" : "application/json",
      ...(kind === "length" ? { "content-length": "100" } : {}),
      ...(kind === "redirect" ? { location: "http://127.0.0.1/private" } : {}),
    } });
  });
  await expect(safeFetch("https://products.example/item", { expectedKind: "json", maxBytes: 5, transport })).rejects.toBeDefined();
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(signal?.aborted).toBe(true);
});

test("rejects credentials in an untrusted URL before transport", async () => {
  await expect(validateSafeUrlForFetch("https://user:password@products.example/item")).rejects.toMatchObject({ code: "unsafe_url" });
});

describe("one deadline includes DNS, redirects and body consumption", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("a stalled DNS lookup cannot hold the caller beyond its budget", async () => {
    let resolveDns!: (value: any) => void;
    jest.mocked(lookup).mockReturnValue(new Promise(resolve => { resolveDns = resolve; }) as any);
    const transport = jest.fn(async () => new Response("{}", { headers: { "content-type": "application/json" } }));
    let outcome: unknown;
    const request = safeFetch("https://products.example/item", { expectedKind: "json", timeoutMs: 50, transport })
      .then(value => { outcome = value; }, error => { outcome = error; });
    await jest.advanceTimersByTimeAsync(51);
    const atDeadline = outcome;
    resolveDns([{ address: "93.184.216.34", family: 4 }]);
    await request;
    expect(atDeadline).toMatchObject({ code: "fetch_failed" });
    expect(transport).not.toHaveBeenCalled();
  });

  test("redirects share the original deadline instead of renewing it", async () => {
    let count = 0;
    const transport = jest.fn(async () => {
      await new Promise(resolve => setTimeout(resolve, 30));
      return ++count === 1
        ? new Response(null, { status: 302, headers: { location: "/second" } })
        : new Response("{}", { headers: { "content-type": "application/json" } });
    });
    let outcome: unknown;
    const request = safeFetch("https://products.example/item", { expectedKind: "json", timeoutMs: 50, transport })
      .then(value => { outcome = value; }, error => { outcome = error; });
    await jest.advanceTimersByTimeAsync(51);
    const atDeadline = outcome;
    await jest.advanceTimersByTimeAsync(100);
    await request;
    expect(atDeadline).toMatchObject({ code: "fetch_failed" });
    expect(transport).toHaveBeenCalledTimes(2);
  });

  test("a stalled response reader is cancelled at the overall deadline", async () => {
    let body!: ReadableStreamDefaultController<Uint8Array>;
    const cancel = jest.fn();
    const transport = jest.fn(async () => new Response(new ReadableStream<Uint8Array>({
      start(controller) { body = controller; }, cancel,
    }), { headers: { "content-type": "application/json" } }));
    let outcome: unknown;
    const request = safeFetch("https://products.example/item", { expectedKind: "json", timeoutMs: 50, transport })
      .then(value => { outcome = value; }, error => { outcome = error; });
    await jest.advanceTimersByTimeAsync(51);
    const atDeadline = outcome;
    if (!outcome) body.close();
    await request;
    expect(atDeadline).toMatchObject({ code: "fetch_failed" });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(agents.every(agent => agent.destroy.mock.calls.length === 1)).toBe(true);
  });
});
