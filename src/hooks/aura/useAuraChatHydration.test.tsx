import {act, renderHook} from '@testing-library/react-native';
import {useAuraChatHydration} from './useAuraChatHydration';

const mockLoadMessages = jest.fn(async (uid: string) => [{id: `${uid}-message`, type: 'user', createdAt: 1}]);
const mockCachedMessages = jest.fn();
const mockLoadThreads = jest.fn<Promise<any[]>, [string, number]>(async () => []);
jest.mock('@/src/lib/aiChats', () => ({
  loadChatMessages: (...args: [string]) => mockLoadMessages(...args),
  loadRecentChatThreads: (...args: [string, number]) => mockLoadThreads(...args),
}));
jest.mock('@/src/lib/localCache', () => ({getCachedChatList: async () => null,
  getCachedRecentMessages: async () => mockCachedMessages(), setCachedRecentMessages: async () => {}}));
jest.mock('@/src/lib/localChatCache', () => ({isAuraChatSessionFresh: () => false,
  loadAuraChatSessionMeta: async () => null, loadLatestChatCache: async () => null,
  saveAuraChatSessionMeta: async () => {}, saveLatestChatCache: async () => {}}));
const chips: string[] = [];
const options = {routeChatId: 'chat', routeChatKey: 'open', recentChatLimit: 20, defaultChips: chips, debug: false};
beforeEach(() => {mockLoadMessages.mockClear(); mockLoadThreads.mockReset().mockResolvedValue([]);});

it('reopens the same route token in another account without retaining the first account', async () => {
  const {result, rerender} = renderHook(({uid}: {uid: string}) => useAuraChatHydration({...options, uid}), {initialProps: {uid: 'a'}});
  await act(async () => {});
  expect(result.current.messages[0]?.id).toBe('a-message');
  rerender({uid: 'b'});
  await act(async () => {});
  expect(mockLoadMessages).toHaveBeenLastCalledWith('b', 'chat');
  expect(result.current.messages[0]?.id).toBe('b-message');
});

it('ignores a recent-thread refresh completed after account switching', async () => {
  const {result, rerender} = renderHook(({uid}: {uid: string}) => useAuraChatHydration({...options, routeChatId: '', uid}), {initialProps: {uid: 'a'}});
  await act(async () => {});
  let resolve!: (rows: any[]) => void;
  mockLoadThreads.mockImplementationOnce(() => new Promise(done => {resolve = done;}));
  let pending!: Promise<unknown>;
  act(() => {pending = result.current.refreshRecentThreads();});
  rerender({uid: 'b'});
  await act(async () => {});
  await act(async () => {resolve([{chatId: 'private-account-a'}]); await pending;});
  expect(result.current.recentThreads).toEqual([]);
});

it("keeps a new streaming turn when the initial history request finishes late", async () => {
  const cached = { id: "cached", type: "user", createdAt: 1 };
  mockCachedMessages.mockResolvedValueOnce({ data: [cached] });
  let finish!: (value: typeof cached[]) => void;
  mockLoadMessages.mockImplementationOnce(() => new Promise(done => { finish = done; }));
  const { result } = renderHook(() => useAuraChatHydration({ ...options, uid: "owner" }));
  await act(async () => {});
  expect(result.current.isBooting).toBe(false);
  act(() => result.current.setMessages(previous => [
    ...previous,
    { id: "product", type: "assistant", kind: "aura_text", streaming: true, createdAt: 2 },
  ]));
  await act(async () => { finish([cached]); });
  expect(result.current.messages.map(m => m.id)).toEqual(["cached", "product"]);
});
