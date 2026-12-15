import {act, renderHook} from '@testing-library/react-native';
import {useChatHistoryPage} from './useChatHistoryPage';
import type {AIMessage} from '@/src/components/ai/chatTypes';
const mockLoad = jest.fn();
jest.mock('@/src/lib/aiChats', () => ({CHAT_MESSAGE_PAGE_SIZE: 100, loadChatMessagePage: (...args: unknown[]) => mockLoad(...args)}));
const messages = Array.from({length: 100}, (_, i) => ({id: `m-${i + 900}`, createdAt: i + 900, type: 'user'} as AIMessage));
const page = {messages: [{id: 'older', createdAt: 800, type: 'assistant', text: 'Original'} as AIMessage], hasMore: true,
  nextCursor: {uid: 'a', chatId: 'chat', id: 'older', createdAt: 800}};
beforeEach(() => mockLoad.mockReset());

it('shares repeated taps and ignores a pending result after account change', async () => {
  let resolve!: (value: unknown) => void;
  mockLoad.mockReturnValue(new Promise(done => {resolve = done;}));
  const {result, rerender} = renderHook(({uid}: {uid: string}) => useChatHistoryPage(uid, 'chat', messages), {initialProps: {uid: 'a'}});
  let pending!: Promise<void>;
  act(() => {pending = result.current.earlier(); void result.current.earlier();});
  expect(mockLoad).toHaveBeenCalledTimes(1);
  rerender({uid: 'b'});
  await act(async () => {resolve(page); await pending;});
  expect(result.current.page).toBeNull();
  expect(result.current.loading).toBe(false);
});

it('retries a failed page and retains mutations to an older card', async () => {
  mockLoad.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(page);
  const {result} = renderHook(() => useChatHistoryPage('a', 'chat', messages));
  await act(async () => {await result.current.earlier();});
  expect(result.current.error).toContain('Try again');
  expect(result.current.loading).toBe(false);
  await act(async () => {await result.current.earlier();});
  expect(result.current.page?.messages[0].id).toBe('older');
  act(() => result.current.updateMessage('older', message => ({...message, text: 'Saved feedback'})));
  expect(result.current.page?.messages[0].text).toBe('Saved feedback');
  act(() => result.current.latest());
  expect(result.current.page).toBeNull();
});

it('returning to latest cancels a pending earlier-page result', async () => {
  let resolve!: (value: unknown) => void;
  mockLoad.mockReturnValue(new Promise(done => {resolve = done;}));
  const {result} = renderHook(() => useChatHistoryPage('a', 'chat', messages));
  let pending!: Promise<void>;
  act(() => {pending = result.current.earlier(); result.current.latest();});
  await act(async () => {resolve(page); await pending;});
  expect(result.current.page).toBeNull();
  expect(result.current.loading).toBe(false);
});
