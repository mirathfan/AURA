import { useCallback, useEffect, useRef, useState } from 'react';
import type { AIMessage } from '@/src/components/ai/chatTypes';
import { CHAT_MESSAGE_PAGE_SIZE, loadChatMessagePage, type ChatMessagePage } from '@/src/lib/aiChats';
import { cursorBeforeMessages } from '@/src/lib/chatHistoryWindow';

/** Keep only one historical page beside the bounded active conversation. */
export function useChatHistoryPage(uid: string | null, chatId: string | null, messages: AIMessage[]) {
  const [storedPage, setPage] = useState<(ChatMessagePage & {scope: string}) | null>(null);
  const [loading, setLoading] = useState(false);
  const [atStart, setAtStart] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scope = `${uid}:${chatId}`;
  const page = storedPage?.scope === scope ? storedPage : null;
  const current = useRef(scope);
  current.current = scope;
  const request = useRef(0);
  const busy = useRef(false);
  useEffect(() => {
    request.current++;
    busy.current = false;
    setPage(null); setLoading(false); setAtStart(false); setError(null);
  }, [scope]);
  const latest = useCallback(() => {
    request.current++; busy.current = false;
    setPage(null); setLoading(false); setAtStart(false); setError(null);
  }, []);
  const updateMessage = useCallback((id: string, update: (message: AIMessage) => AIMessage) => {
    setPage(previous => previous?.scope === scope
      ? {...previous, messages: previous.messages.map(message => message.id === id ? update(message) : message)}
      : previous);
  }, [scope]);
  const earlier = useCallback(async () => {
    if (!uid || !chatId || busy.current || atStart || (page && !page.hasMore)) return;
    const cursor = page?.nextCursor ?? cursorBeforeMessages(uid, chatId, messages);
    if (!cursor) return;
    busy.current = true; setLoading(true); setError(null);
    const generation = ++request.current;
    try {
      const next = await loadChatMessagePage(uid, chatId, cursor);
      if (current.current !== scope || generation !== request.current) return;
      if (next.messages.length) setPage({...next, scope});
      else setAtStart(true);
    } catch {
      if (current.current === scope && generation === request.current) setError('Earlier messages could not be loaded. Try again.');
    } finally {
      if (current.current === scope && generation === request.current) {busy.current = false; setLoading(false);}
    }
  }, [uid, chatId, atStart, page, messages, scope]);
  return {page, loading, error, earlier, latest, updateMessage,
    hasEarlier: !atStart && (page ? page.hasMore : messages.length >= CHAT_MESSAGE_PAGE_SIZE)};
}
