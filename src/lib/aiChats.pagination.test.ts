/* eslint-disable import/first */
let mockRows: {id: string; data: () => Record<string, unknown>}[] = [];
const mockReads = jest.fn();
jest.mock('./firebase', () => ({db: {}}));
jest.mock('./localCache', () => ({setCachedChatList: jest.fn(), setCachedRecentMessages: jest.fn()}));
jest.mock('./mediaFirestore', () => ({
  Timestamp: jest.requireActual('firebase/firestore').Timestamp,
  collection: (...path: unknown[]) => ({path}),
  doc: (_base: unknown, id: string) => ({id}),
  getDoc: async ({id}: {id: string}) => ({exists: () => mockRows.some(row => row.id === id), data: () => mockRows.find(row => row.id === id)?.data()}),
  query: (base: unknown, ...constraints: {kind: string; value: unknown}[]) => ({base, constraints}),
  orderBy: (field: string, direction: string) => ({kind: 'order', value: {field, direction}}),
  documentId: () => '__name__',
  limit: (value: number) => ({kind: 'limit', value}),
  where: (field: string, operator: string, value: unknown) => ({kind: 'where', value: {field, operator, value}}),
  startAfter: (createdAt: unknown, id: string) => ({kind: 'cursor', value: {createdAt, id}}),
  getDocs: async (query: {constraints?: {kind: string; value: any}[]}) => {
    const constraints = query.constraints ?? [];
    const bound = constraints.find(row => row.kind === 'limit')?.value ?? Infinity;
    const cursor = constraints.find(row => row.kind === 'cursor')?.value;
    const range = constraints.find(row => row.kind === 'where')?.value.value;
    const millis = (value: any) => typeof value === 'number' ? value : value.seconds * 1000 + (value.nanoseconds ?? 0) / 1000000;
    const sorted = mockRows.filter(row => typeof row.data().createdAt === typeof range)
      .sort((a, b) => millis(b.data().createdAt) - millis(a.data().createdAt) || (b.id < a.id ? -1 : b.id > a.id ? 1 : 0));
    const eligible = cursor ? sorted.filter(row => millis(row.data().createdAt) < millis(cursor.createdAt) ||
      (millis(row.data().createdAt) === millis(cursor.createdAt) && row.id < cursor.id)) : sorted;
    const docs = eligible.slice(0, bound);
    mockReads({bound, documents: docs.length});
    return {docs, size: docs.length};
  },
}));
import {loadChatMessages, loadChatMessagePage, type ChatMessageCursor} from './aiChats';
import {boundChatMessages, cursorBeforeMessages} from './chatHistoryWindow';
beforeEach(() => {
  mockReads.mockClear();
  mockRows = Array.from({length: 1000}, (_, index) => ({id: `message-${String(index).padStart(4, '0')}`,
    data: () => ({type: index % 2 ? 'assistant' : 'user', text: `Stored turn ${index}`, createdAt: Math.floor(index / 2)})}));
});
test('reopening a 1000-message chat reads only the latest bounded page', async () => {
  const messages = await loadChatMessages('owner', 'large-chat');
  expect(messages).toHaveLength(100);
  expect(messages[0].id).toBe('message-0900');
  expect(messages[99].id).toBe('message-0999');
  expect(mockReads).toHaveBeenCalledWith({bound: 101, documents: 101});
});

test.each([10, 50, 100, 250, 500, 1000])('cursor pages retain all %i stored turns without duplication at timestamp ties', async count => {
  mockRows = mockRows.slice(0, count);
  let cursor: ChatMessageCursor | null = null;
  const ids: string[] = [];
  do {
    const page = await loadChatMessagePage('owner', `history-${count}`, cursor);
    expect(page.messages.length).toBeLessThanOrEqual(100);
    ids.push(...page.messages.map(message => message.id));
    cursor = page.nextCursor;
  } while (cursor);
  expect(new Set(ids).size).toBe(count);
  expect(ids).toHaveLength(count);
  expect(ids.sort()).toEqual(mockRows.map(row => row.id).sort());
  expect(mockReads.mock.calls.every(([read]) => read.documents <= 101)).toBe(true);
});

test('simultaneous reopening shares a request and a cursor cannot cross account or conversation', async () => {
  await Promise.all([loadChatMessagePage('owner', 'shared'), loadChatMessagePage('owner', 'shared')]);
  expect(mockReads).toHaveBeenCalledTimes(2);
  const cursor = {uid: 'owner', chatId: 'shared', createdAt: 0, id: 'message-0000'};
  await expect(loadChatMessagePage('someone-else', 'shared', cursor)).rejects.toThrow('Conversation changed');
  await expect(loadChatMessagePage('owner', 'another-chat', cursor)).rejects.toThrow('Conversation changed');
  expect(mockReads).toHaveBeenCalledTimes(2);
});

test('the active window is bounded and repeated writes replace the same message identity', () => {
  const all = mockRows.map(row => ({id: row.id, ...row.data(), createdAt: Number(row.data().createdAt), type: 'user' as const}));
  const messages = boundChatMessages([...all, {...all[999], text: 'Updated reply'}]);
  expect(messages).toHaveLength(200);
  expect(messages[199].text).toBe('Updated reply');
  expect(new Set(messages.map(message => message.id)).size).toBe(200);
});


test('resolves a normalized cached timestamp to the raw legacy document boundary', async () => {
  const raw = {seconds: 42, nanoseconds: 0};
  mockRows = [{id: 'legacy-anchor', data: () => ({type: 'user', text: 'older', createdAt: raw})}];
  const cursor = cursorBeforeMessages('owner', 'legacy', [{id: 'legacy-anchor', type: 'user', createdAt: 42000}]);
  expect(cursor?.resolveDocument).toBe(true);
  await loadChatMessagePage('owner', 'legacy', cursor);
  expect(mockReads).toHaveBeenCalledTimes(2);
});

test('a deleted first-page boundary fails clearly instead of skipping legacy history', async () => {
  const cursor = cursorBeforeMessages('owner', 'legacy', [{id: 'missing', type: 'user', createdAt: 42000}]);
  await expect(loadChatMessagePage('owner', 'legacy', cursor)).rejects.toThrow('Conversation changed');
  expect(mockReads).not.toHaveBeenCalled();
});

it("restores a reviewable product card after temporary catalog photos expire", async () => {
  const candidate = {
    candidateId: "listing", sourceType: "link", status: "needs_review",
    title: "Faux leather overshirt", imageUrls: [], primaryImageUrl: null,
    secondaryImageUrls: [], sourceUrl: "https://www.zara.com/us/en/overshirt-p00155751.html",
  };
  mockRows = [{id: "review", data: () => ({
    createdAt: 1000, type: "assistant", kind: "aura_card", text: "Check this listing.",
    aura: {
      presentation: "candidate_preview", title: "Zara", reply: "Check this listing.",
      reason: "", outfitItems: [], chips: [], swapSuggestion: "", candidateItems: [candidate],
    },
  })}];
  const [message] = await loadChatMessages("owner", "listing-chat");
  expect(message.aura?.candidates).toEqual([candidate]);
});
