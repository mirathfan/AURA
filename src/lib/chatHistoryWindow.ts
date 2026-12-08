import type { AIMessage } from '../components/ai/chatTypes';
import { orderChatMessages } from './chatMessageOrder';
import { compareMessageDocumentIds, type ChatMessageCursor } from './aiChats';

export const ACTIVE_CHAT_MESSAGE_LIMIT = 200;
export function boundChatMessages(messages: AIMessage[]) {
  return orderChatMessages([...new Map(messages.map(message => [message.id, message])).values()])
    .slice(-ACTIVE_CHAT_MESSAGE_LIMIT);
}
export function cursorBeforeMessages(uid: string, chatId: string, messages: AIMessage[]): ChatMessageCursor | null {
  const first = [...messages].sort((a, b) => Number(a.createdAt ?? 0) - Number(b.createdAt ?? 0) || compareMessageDocumentIds(a.id, b.id))[0];
  return first ? {uid, chatId, createdAt: first.createdAt ?? 0, id: first.id, resolveDocument: true} : null;
}
