import { catalogCost, nextUsage } from "./stagingChannel3";
const base = { enabled: true, expiresMs: 2, pricing: "catalog-v1", cap: 100, used: 99, qaUsed: 14 };
test("last reservation survives failed dispatch and denies the next writer", () => {
  const state = { ...base, ...nextUsage(base,"qa",1,1) };
  expect(state.used).toBe(100);
  expect(() => nextUsage(state,"personal",1,1)).toThrow();
  expect(nextUsage(state,"personal",0,1).used).toBe(100);
});
test.each([{enabled:false},{expiresMs:1},{cap:101},{used:-1},{qaUsed:15},{pricing:"unknown"},{used:NaN}])("rejects invalid or exhausted state %p", patch => {
  expect(() => nextUsage({...base,...patch},"qa",1,1)).toThrow();
});
test("only priced routes may dispatch", () => {
  const url = (path:string) => new URL("https://api.trychannel3.com/v1/"+path);
  expect(catalogCost(url("products/abc"),"GET",null)).toBe(0);
  for (const path of ["search","image-search","lookup"]) expect(catalogCost(url(path),"POST","{\"realtime_fetch\":false}")).toBe(1);
  for (const path of ["lookup","conversations","experimental/sticker","search?extra=1"]) expect(() => catalogCost(url(path),"POST","{}")).toThrow();
});
test("only scoped anonymous Zara catalog operations are accepted", () => {
  const endpoint = new URL("https://ucp.trychannel3.com/mcp");
  const lookup = (url: string) => catalogCost(endpoint, "POST", JSON.stringify({
    jsonrpc: "2.0", method: "tools/call", params: { name: "lookup_catalog", arguments: { meta: null, catalog: { urls: [url] } } },
  }));
  expect(lookup("https://www.zara.com/us/en/jacket-p00155751.html?v1=548926880")).toBe(1);
  expect(() => lookup("https://example.com/private")).toThrow();
  expect(() => lookup("https://www.zara.com/us/en/jacket-p00155751.html?v1=000000000")).toThrow();
});
