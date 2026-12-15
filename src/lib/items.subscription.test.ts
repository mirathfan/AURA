/* eslint-disable import/first */
const mockCacheRead = jest.fn();
const mockCacheWrite = jest.fn();
const mockStop = jest.fn();
const mockAttach = jest.fn();
let mockNext: (snapshot: unknown) => void;
let mockError: (error: unknown) => void;
jest.mock('./firebase', () => ({ db: {} }));
jest.mock('./localCache', () => ({
  getCachedClosetItems: (...args: unknown[]) => mockCacheRead(...args),
  setCachedClosetItems: (...args: unknown[]) => mockCacheWrite(...args),
}));
jest.mock('./mediaFirestore', () => ({
  collection: jest.fn(), query: jest.fn(), orderBy: jest.fn(), limit: jest.fn(),
  onSnapshot: (_q: unknown, _options: unknown, next: typeof mockNext, error: typeof mockError) => {
    mockAttach(); mockNext = next; mockError = error; return mockStop;
  },
}));
import { listenToItems } from './items';
import { limit } from './mediaFirestore';

const item = (id: string) => ({ id, category: 'top', name: id, status: 'AVAILABLE', ingestionStatus: 'done', draftState: 'ready', itemLifecycleStatus: 'ready' });
const snapshot = (id: string) => ({ metadata: {fromCache: false}, size: 1, docs: [{ id, data: () => item(id) }] });

function deliver(value: unknown) { mockNext(value); jest.runOnlyPendingTimers(); }
beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); mockCacheWrite.mockResolvedValue(undefined); });

it('never replaces a received Firestore snapshot with a late stale disk cache', async () => {
  let release!: (value: unknown) => void;
  mockCacheRead.mockReturnValue(new Promise(resolve => { release = resolve; }));
  const receive = jest.fn();
  const stop = listenToItems('owner-a', receive);
  deliver(snapshot('fresh'));
  release({ data: [item('deleted-old-item')], stale: true });
  await Promise.resolve();
  expect(receive).toHaveBeenCalledTimes(1);
  expect(receive.mock.calls[0][0].map((row: { id: string }) => row.id)).toEqual(['fresh']);
  stop();
});

it('discards queued snapshots and errors after unsubscribe or account switch', async () => {
  mockCacheRead.mockResolvedValue(null);
  const receive = jest.fn(), onError = jest.fn();
  const stop = listenToItems('owner-a', receive, { onError });
  stop();
  deliver(snapshot('old-account-garment'));
  mockError(new Error('late permission error'));
  await Promise.resolve();
  expect(receive).not.toHaveBeenCalled();
  expect(onError).not.toHaveBeenCalled();
  expect(mockCacheWrite).not.toHaveBeenCalled();
  expect(mockStop).toHaveBeenCalledTimes(1);
});

it('still hydrates from disk before the first server snapshot', async () => {
  mockCacheRead.mockResolvedValue({ data: [item('cached')], stale: true });
  const receive = jest.fn(), stop = listenToItems('owner-a', receive);
  await Promise.resolve();
  deliver(snapshot('fresh'));
  expect(receive.mock.calls.map(call => call[1].source)).toEqual(['cache', 'firestore']);
  stop();
});

it('uses a sentinel to distinguish an exact full inventory from a truncated one', () => {
  mockCacheRead.mockResolvedValue(null);
  const receive = jest.fn(), stop = listenToItems('large-owner', receive, {maxItems: 1000});
  expect(limit).toHaveBeenCalledWith(1001);
  const docs = Array.from({length: 1001}, (_, i) => ({id: String(i), data: () => item(String(i))}));
  deliver({metadata: {fromCache: false}, size: 1000, docs: docs.slice(0, 1000)});
  expect(receive.mock.calls[0][0]).toHaveLength(1000);
  expect(receive.mock.calls[0][1].truncated).toBe(false);
  deliver({metadata: {fromCache: false}, size: 1001, docs});
  expect(receive.mock.calls[1][0]).toHaveLength(1000);
  expect(receive.mock.calls[1][1].truncated).toBe(true);
  stop();
});

it('does not label an incomplete SDK cache snapshot as a complete server inventory', () => {
  mockCacheRead.mockResolvedValue(null);
  const receive = jest.fn(), stop = listenToItems('cached-owner', receive);
  deliver({...snapshot('cached-only'), metadata: {fromCache: true}});
  expect(receive.mock.calls[0][1]).toMatchObject({source: 'cache', truncated: true});
  deliver({...snapshot('cached-only'), metadata: {fromCache: false}});
  expect(receive.mock.calls[1][1]).toMatchObject({source: 'firestore', truncated: false});
  stop();
});

afterEach(() => jest.useRealTimers());

it('coalesces a burst into the final inventory without dropping a later update', () => {
  mockCacheRead.mockResolvedValue(null);
  const receive = jest.fn(), stop = listenToItems('bulk-owner', receive);
  for (let n = 1000; n >= 0; n--) {
    mockNext({metadata: {fromCache: false}, size: n, docs: Array.from({length: n}, (_, i) => ({id: String(i), data: () => item(String(i))}))});
  }
  expect(receive).not.toHaveBeenCalled();
  jest.runOnlyPendingTimers();
  expect(receive).toHaveBeenCalledTimes(1);
  expect(receive.mock.calls[0][0]).toEqual([]);
  expect(mockCacheWrite).toHaveBeenCalledTimes(1);
  deliver(snapshot('newly-added'));
  expect(receive.mock.calls[1][0].map((row: {id: string}) => row.id)).toEqual(['newly-added']);
  stop();
});

it('cancels a queued flush before publishing data from the previous account', () => {
  mockCacheRead.mockResolvedValue(null);
  const receive = jest.fn(), stop = listenToItems('old-owner', receive);
  mockNext(snapshot('old-account-item'));
  stop();
  jest.runOnlyPendingTimers();
  expect(receive).not.toHaveBeenCalled();
  expect(mockCacheWrite).not.toHaveBeenCalled();
});

it('keeps disk inventory when an empty offline SDK snapshot arrives before hydration', async () => {
  let release!: (value: unknown) => void;
  mockCacheRead.mockReturnValue(new Promise(resolve => { release = resolve; }));
  const receive = jest.fn(), stop = listenToItems('offline-owner', receive);
  const empty = { metadata: {fromCache: true, hasPendingWrites: false}, size: 0, docs: [] };
  deliver(empty);
  release({data: [item('saved-offline')], stale: false});
  await Promise.resolve();
  deliver(empty);
  expect(receive.mock.calls.at(-1)[0].map((row: {id: string}) => row.id)).toEqual(['saved-offline']);
  expect(mockCacheWrite).not.toHaveBeenCalled();
  deliver({...empty, metadata: {fromCache: false}});
  expect(receive.mock.calls.at(-1)[0]).toEqual([]);
  expect(mockCacheWrite).toHaveBeenLastCalledWith('offline-owner', []);
  stop();
});

it('does not replace durable inventory with a limited query or SDK cache', () => {
  mockCacheRead.mockResolvedValue(null);
  const stop = listenToItems('limited-owner', jest.fn(), {maxItems: 10});
  deliver(snapshot('one-result'));
  expect(mockCacheWrite).not.toHaveBeenCalled();
  stop();
  const stopCache = listenToItems('cached-owner', jest.fn());
  deliver({...snapshot('sdk-cache'), metadata: {fromCache: true}});
  expect(mockCacheWrite).not.toHaveBeenCalled();
  stopCache();
});

it('still displays an optimistic deletion while the server acknowledgement is pending', async () => {
  mockCacheRead.mockResolvedValue({data: [item('removed')]});
  const receive = jest.fn(), stop = listenToItems('pending-owner', receive);
  await Promise.resolve();
  deliver({metadata: {fromCache: true, hasPendingWrites: true}, size: 0, docs: []});
  expect(receive.mock.calls.at(-1)[0]).toEqual([]);
  expect(mockCacheWrite).not.toHaveBeenCalled();
  stop();
});

it('shares an identical user query, replays the latest snapshot, and releases the underlying watch once',()=>{
  mockCacheRead.mockResolvedValue(null);
  const a=jest.fn(),b=jest.fn(), stopA=listenToItems('shared-owner',a);
  deliver(snapshot('first'));
  const stopB=listenToItems('shared-owner',b,{includeDrafts:true});
  jest.runOnlyPendingTimers();
  expect(mockAttach).toHaveBeenCalledTimes(1);
  expect(b.mock.calls[0][0][0].id).toBe('first');
  stopA();expect(mockStop).not.toHaveBeenCalled();
  deliver(snapshot('next'));expect(a).toHaveBeenCalledTimes(1);expect(b).toHaveBeenCalledTimes(2);
  stopB();stopB();expect(mockStop).toHaveBeenCalledTimes(1);
});
it('never shares a subscription across users or query limits and can resubscribe after an error',()=>{
  mockCacheRead.mockResolvedValue(null);
  const cleanups=[listenToItems('first-profile',jest.fn()),listenToItems('other-profile',jest.fn()),listenToItems('other-profile',jest.fn(),{maxItems:3})];
  expect(mockAttach).toHaveBeenCalledTimes(3);
  mockError(new Error('unavailable'));
  cleanups.push(listenToItems('other-profile',jest.fn(),{maxItems:3}));
  expect(mockAttach).toHaveBeenCalledTimes(4);
  cleanups.forEach(stop=>stop());
});
