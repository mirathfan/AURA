import { shareChannel3Preview, shareChannel3Result, purgeExpiredChannel3Previews } from "./shared/channel3PreviewCache";
import type { ProductExtraction } from "./shared/productLinkExtractor";
const docs = new Map<string, any>();
let serial = Promise.resolve();
const snapshot = (ref: string) => ({ exists: docs.has(ref), data: () => docs.get(ref), get: (field: string) => docs.get(ref)?.[field] });
const transaction = { get: async (ref: string) => snapshot(ref), set: (ref: string, data: unknown) => docs.set(ref, data), delete: (ref: string) => docs.delete(ref) };
const query = (matches: (key: string) => boolean) => ({ where: (_field: string, _op: string, expiry: { toMillis: () => number }) => ({ limit: () => ({ get: async () => {
  const stale = [...docs.entries()].filter(([key, value]) => matches(key) && value.expiresAt.toMillis() <= expiry.toMillis());
  return { size: stale.length, docs: stale.map(([key, value]) => ({ updateTime: value.expiresAt, ref: { delete: async () => { docs.delete(key); } } })) };
} }) }) });
jest.mock("firebase-admin/firestore", () => ({ ...jest.requireActual("firebase-admin/firestore"), getFirestore: () => ({
  collection: (path: string) => ({ doc: (id: string) => `${path}/${id}`, ...query(key => key.startsWith(path + "/")) }),
  collectionGroup: (name: string) => query(key => key.includes(`/${name}/`)),
  runTransaction: (operation: (tx: typeof transaction) => Promise<unknown>) => {
    const next = serial.then(() => operation(transaction)); serial = next.then(() => undefined, () => undefined); return next;
  },
}) }));
jest.mock("./shared/accountLifecycle", () => ({ assertActiveInTransaction: jest.fn() }));
jest.mock("./shared/aiConsent", () => ({ currentAiConsentUid: () => "fixture-user", assertAiConsent: jest.fn() }));
const product = { metadata: { sourceUrl: "https://shop.example/product", domain: "shop.example", title: "Fixture" }, imageUrls: ["https://cdn.trychannel3.com/fixture"], status: "ready" } as ProductExtraction;
beforeEach(() => { docs.clear(); serial = Promise.resolve(); });
test("separate workers share one lookup and get independent result copies", async () => {
  const resolve = jest.fn(async () => { await new Promise((done) => setTimeout(done, 10)); return structuredClone(product); });
  const [first, second] = await Promise.all([shareChannel3Preview("same-url", resolve), shareChannel3Preview("same-url", resolve)]);
  expect(resolve).toHaveBeenCalledTimes(1);
  expect(second).toEqual(first);
  if (!first || !second) throw new Error("Expected shared previews");
  first.metadata.title = "Edited";
  expect(second.metadata.title).toBe("Fixture");
  expect((await shareChannel3Preview("same-url", resolve))?.metadata.title).toBe("Fixture");
});
test("different selected variants do not share cache records", async () => {
  const resolve = jest.fn(async () => product);
  await Promise.all([shareChannel3Preview("product?v1=111", resolve), shareChannel3Preview("product?v1=222", resolve)]);
  expect(resolve).toHaveBeenCalledTimes(2);
});
test("expired metadata is never reused and is physically purged", async () => {
  const now = Date.now(); const clock = jest.spyOn(Date, "now").mockReturnValue(now);
  try {
    const resolve = jest.fn(async () => product);
    await shareChannel3Preview("url", resolve);
    clock.mockReturnValue(now + 300001);
    await purgeExpiredChannel3Previews();
    expect(docs.size).toBe(0);
    await shareChannel3Preview("url", resolve);
    expect(resolve).toHaveBeenCalledTimes(2);
    await purgeExpiredChannel3Previews();
    expect(docs.size).toBe(1);
  } finally { clock.mockRestore(); }
});
test("an upstream failure is negatively cached instead of immediately charged again", async () => {
  const resolve = jest.fn(async () => { throw new Error("provider failed"); });
  await expect(shareChannel3Preview("url", resolve)).rejects.toThrow("provider failed");
  expect(await shareChannel3Preview("url", resolve)).toBeNull();
  expect(resolve).toHaveBeenCalledTimes(1);
});

test("private visual leases coalesce, live under the account and expire physically", async () => {
  const resolve = jest.fn(async () => ({ ids: ["fixture"] }));
  await Promise.all([shareChannel3Result("visual", resolve, 300000, false, true), shareChannel3Result("visual", resolve, 300000, false, true)]);
  expect([...docs.keys()].every(key => key.startsWith("users/fixture-user/visualSearchCache/"))).toBe(true);
  expect(resolve).toHaveBeenCalledTimes(1);
  const clock = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 300001);
  try { await purgeExpiredChannel3Previews(); expect(docs.size).toBe(0); } finally { clock.mockRestore(); }
});
