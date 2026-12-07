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
