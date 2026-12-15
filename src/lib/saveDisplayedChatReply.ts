import type { AIMessage } from "@/src/components/ai/chatTypes";
import { appendMessageToChat, updateChatThread } from "./aiChats";
import { auth } from "./firebase";
import { Toast } from "./toast";

// The reply is already on screen. A history write can fail independently of generation.
export async function saveDisplayedChatReply(
  uid: string,
  chatId: string,
  message: AIMessage,
  refreshThreads: () => Promise<unknown>,
  title?: string,
) {
  try {
    await appendMessageToChat(uid, chatId, message);
  } catch (error) {
    // The write is an upsert keyed by this message ID. Repeat it once only for
    // a transient backend failure while the original owner is still signed in.
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    const transient = /^(?:(?:functions|firestore)\/)?(?:unavailable|deadline-exceeded|aborted)$/.test(code);
    try {
      if (!transient || auth.currentUser?.uid !== uid) throw error;
      await appendMessageToChat(uid, chatId, message);
    } catch {
      Toast.error("Chat save failed", "This reply is visible here, but could not be saved to chat history.");
      return;
    }
  }

  try {
    if (title) await updateChatThread(uid, chatId, { title });
    await refreshThreads();
  } catch {
    Toast.error("Chat list didn’t update", "Your reply was saved. Refresh your chats to update the list.");
  }
}
