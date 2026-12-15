import { reserveChannel3Request } from "./shared/channel3Primary";
import { assertActiveInTransaction } from "./shared/accountLifecycle";
let data: Record<string, number> = {};
const tx = { get: jest.fn(async () => ({ data: () => data })), set: jest.fn((_ref, next) => { data = next; }) };
jest.mock("firebase-admin/firestore", () => ({ getFirestore: () => ({ doc: (path: string) => path,
  runTransaction: (fn: (transaction: typeof tx) => Promise<unknown>) => fn(tx) }) }));
jest.mock("./shared/accountLifecycle", () => ({ assertActiveInTransaction: jest.fn() }));
jest.mock("./shared/aiConsent", () => ({ currentAiConsentUid: () => "fixture-user", assertAiConsent: jest.fn() }));
beforeEach(() => { data = {}; jest.clearAllMocks(); process.env.CHANNEL3_DAILY_REQUEST_LIMIT = "2"; process.env.CHANNEL3_REQUESTS_PER_MINUTE = "1"; });
afterAll(() => { delete process.env.CHANNEL3_DAILY_REQUEST_LIMIT; delete process.env.CHANNEL3_REQUESTS_PER_MINUTE; });
afterEach(() => { delete process.env.CHANNEL3_DAILY_CREDIT_LIMIT; });
test("minute reservations and daily reservations are global and account-fenced", async () => {
  expect(await reserveChannel3Request()).toBe(true);
  expect(await reserveChannel3Request()).toBe(false);
  data.minute -= 1;
  expect(await reserveChannel3Request()).toBe(true);
  data.minute -= 1;
  expect(await reserveChannel3Request()).toBe(false);
  expect(tx.set).toHaveBeenCalledTimes(2);
  expect(assertActiveInTransaction).toHaveBeenCalledTimes(4);
  expect(data.requests).toBe(2);
  expect(Object.keys(data)).not.toContain("uid");
});
test("zero budget blocks all requests", async () => {
  process.env.CHANNEL3_DAILY_REQUEST_LIMIT = "0";
  expect(await reserveChannel3Request()).toBe(false); expect(tx.set).not.toHaveBeenCalled();
});

test("catalog verification shares the budget and keeps uncertain billing separate from lookup estimates", async () => {
  expect(await reserveChannel3Request("lookup")).toBe(true);
  data.minute -= 1;
  expect(await reserveChannel3Request("catalog")).toBe(true);
  data.minute -= 1;
  expect(await reserveChannel3Request("catalog")).toBe(false);
  expect(data).toMatchObject({ requests: 2, lookupRequests: 1, catalogRequests: 1, estimatedCreditsReserved: 1 });
});
test("shopping and imports share the paid ceiling while product details stay free", async () => {
  process.env.CHANNEL3_DAILY_REQUEST_LIMIT = "20";
  process.env.CHANNEL3_REQUESTS_PER_MINUTE = "20";
  process.env.CHANNEL3_DAILY_CREDIT_LIMIT = "2";
  expect(await reserveChannel3Request("lookup")).toBe(true);
  expect(await reserveChannel3Request("search")).toBe(true);
  expect(await reserveChannel3Request("search")).toBe(false);
  expect(await reserveChannel3Request("detail")).toBe(true);
  expect(data).toMatchObject({ requests: 3, lookupRequests: 1, searchRequests: 1, detailRequests: 1, estimatedCreditsReserved: 2 });
});

test("global per-second ceiling includes free details", async () => {
  process.env.CHANNEL3_DAILY_REQUEST_LIMIT = "100";
  process.env.CHANNEL3_REQUESTS_PER_MINUTE = "100";
  const clock = jest.spyOn(Date, "now").mockReturnValue(1796472000000);
  try {
    for (let n = 0; n < 10; n++) expect(await reserveChannel3Request("detail")).toBe(true);
    expect(await reserveChannel3Request("detail")).toBe(false);
    expect(data.estimatedCreditsReserved).toBe(0);
    clock.mockReturnValue(1796472001000);
    expect(await reserveChannel3Request("detail")).toBe(true);
  } finally { clock.mockRestore(); }
});

test("lookup has its documented lower per-second ceiling", async()=>{
 process.env.CHANNEL3_DAILY_REQUEST_LIMIT="100";process.env.CHANNEL3_REQUESTS_PER_MINUTE="100";
 const clock=jest.spyOn(Date,"now").mockReturnValue(1796472000000);
 try {for(let n=0;n<5;n++)expect(await reserveChannel3Request("lookup")).toBe(true);expect(await reserveChannel3Request("lookup")).toBe(false);expect(await reserveChannel3Request("detail")).toBe(true);}
 finally{clock.mockRestore();}
});

test("catalog verification has a bounded allowance independent of the daily lookup budget", async () => {
  process.env.CHANNEL3_DAILY_CATALOG_LIMIT = "3";
  process.env.CHANNEL3_REQUESTS_PER_MINUTE = "10";
  try {
    data = {requests: 3, lookupRequests: 1, catalogRequests: 2};
    expect(await reserveChannel3Request("lookup")).toBe(true);
    expect(await reserveChannel3Request("catalog")).toBe(true);
    expect(await reserveChannel3Request("catalog")).toBe(false);
    expect(await reserveChannel3Request("search")).toBe(false);
    expect(data).toMatchObject({requests: 5, estimatedCreditsReserved: 2});
    process.env.CHANNEL3_DAILY_REQUEST_LIMIT = "0";
    process.env.CHANNEL3_DAILY_CATALOG_LIMIT = "5";
    expect(await reserveChannel3Request("catalog")).toBe(false);
  } finally {
    delete process.env.CHANNEL3_DAILY_CATALOG_LIMIT;
  }
});
