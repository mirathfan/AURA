/* eslint-disable import/first */
const mockCacheRead = jest.fn();
const mockCacheWrite = jest.fn();
const mockStop = jest.fn();
let mockNext: (snapshot: unknown) => void;
let mockError: (error: unknown) => void;
jest.mock('./firebase', () => ({ db: {} }));
jest.mock('./localCache', () => ({
  getCachedClosetItems: (...args: unknown[]) => mockCacheRead(...args),
  setCachedClosetItems: (...args: unknown[]) => mockCacheWrite(...args),
}));
jest.mock('./mediaFirestore', () => ({
  collection: jest.fn(), query: jest.fn(), orderBy: jest.fn(), limit: jest.fn(),
  onSnapshot: (_q: unknown, next: typeof mockNext, error: typeof mockError) => {
    mockNext = next; mockError = error; return mockStop;
  },
}));
import { listenToItems } from './items';
import { limit } from './mediaFirestore';

const item = (id: string) => ({ id, category: 'top', name: id, status: 'AVAILABLE', ingestionStatus: 'done', draftState: 'ready', itemLifecycleStatus: 'ready' });
const snapshot = (id: string) => ({ size: 1, docs: [{ id, data: () => item(id) }] });

beforeEach(() => { jest.clearAllMocks(); mockCacheWrite.mockResolvedValue(undefined); });

it('never replaces a received Firestore snapshot with a late stale disk cache', async () => {
  let release!: (value: unknown) => void;
  mockCacheRead.mockReturnValue(new Promise(resolve => { release = resolve; }));
  const receive = jest.fn();
  const stop = listenToItems('owner-a', receive);
  mockNext(snapshot('fresh'));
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
  mockNext(snapshot('old-account-garment'));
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
  mockNext(snapshot('fresh'));
  expect(receive.mock.calls.map(call => call[1].source)).toEqual(['cache', 'firestore']);
  stop();
});

it('uses a sentinel to distinguish an exact full inventory from a truncated one', () => {
  mockCacheRead.mockResolvedValue(null);
  const receive = jest.fn(), stop = listenToItems('large-owner', receive, {maxItems: 1000});
  expect(limit).toHaveBeenCalledWith(1001);
  const docs = Array.from({length: 1001}, (_, i) => ({id: String(i), data: () => item(String(i))}));
  mockNext({size: 1000, docs: docs.slice(0, 1000)});
  expect(receive.mock.calls[0][0]).toHaveLength(1000);
  expect(receive.mock.calls[0][1].truncated).toBe(false);
  mockNext({size: 1001, docs});
  expect(receive.mock.calls[1][0]).toHaveLength(1000);
  expect(receive.mock.calls[1][1].truncated).toBe(true);
  stop();
});
