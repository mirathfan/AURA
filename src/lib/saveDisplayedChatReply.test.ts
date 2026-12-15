import { appendMessageToChat, updateChatThread } from "./aiChats";
import { saveDisplayedChatReply } from "./saveDisplayedChatReply";
import { Toast } from "./toast";
import type { AIMessage } from "@/src/components/ai/chatTypes";

jest.mock("./aiChats", () => ({ appendMessageToChat: jest.fn(), updateChatThread: jest.fn() }));
jest.mock("./toast", () => ({ Toast: { error: jest.fn() } }));

jest.mock("./firebase", () => ({ auth: { currentUser: { uid: "owner" } } }));
beforeEach(() => { jest.requireMock("./firebase").auth.currentUser = { uid: "owner" }; });

const reply: AIMessage = { type: "assistant", id: "look", createdAt: 10 };

it("keeps a failed history write from entering agent failure recovery", async () => {
  jest.mocked(appendMessageToChat).mockRejectedValueOnce(new Error("401"));
  const refresh = jest.fn();
  await saveDisplayedChatReply("owner", "chat", reply, refresh, "Today");
  expect(appendMessageToChat).toHaveBeenCalledWith("owner", "chat", reply);
  expect(updateChatThread).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  expect(Toast.error).toHaveBeenCalledWith("Chat save failed", expect.any(String));
});

it("distinguishes a saved reply from a failed chat list refresh", async () => {
  const refresh = jest.fn().mockRejectedValueOnce(new Error("offline"));
  await saveDisplayedChatReply("owner", "chat", reply, refresh, "Today");
  expect(updateChatThread).toHaveBeenCalledWith("owner", "chat", { title: "Today" });
  expect(Toast.error).toHaveBeenCalledWith("Chat list didn’t update", expect.any(String));
});

it("retries a transient write once with the identical reply and owner", async () => {
  const write = jest.mocked(appendMessageToChat).mockRejectedValueOnce({ code: "functions/deadline-exceeded" });
  const refresh = jest.fn();
  await saveDisplayedChatReply("owner", "chat", reply, refresh);
  expect(write.mock.calls).toEqual([["owner", "chat", reply], ["owner", "chat", reply]]);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(Toast.error).not.toHaveBeenCalled();
});

it.each(["permission-denied", "unauthenticated", "invalid-argument"])("does not retry %s", async code => {
  const write = jest.mocked(appendMessageToChat).mockRejectedValueOnce({ code });
  await saveDisplayedChatReply("owner", "chat", reply, jest.fn());
  expect(write).toHaveBeenCalledTimes(1);
  expect(Toast.error).toHaveBeenCalledWith("Chat save failed", expect.any(String));
});

it("does not retry a transient write after an account switch", async () => {
  const { auth } = jest.requireMock("./firebase");
  const write = jest.mocked(appendMessageToChat).mockImplementationOnce(async () => {
    auth.currentUser = { uid: "different-owner" };
    throw Object.assign(new Error("offline"), { code: "unavailable" });
  });
  await saveDisplayedChatReply("owner", "chat", reply, jest.fn());
  expect(write).toHaveBeenCalledTimes(1);
});

it("reports an exhausted retry and does not refresh history", async () => {
  const write = jest.mocked(appendMessageToChat).mockRejectedValueOnce({code:"unavailable"}).mockRejectedValueOnce({code:"unavailable"});
  const refresh = jest.fn();
  await saveDisplayedChatReply("owner", "chat", reply, refresh);
  expect(write).toHaveBeenCalledTimes(2);
  expect(refresh).not.toHaveBeenCalled();
  expect(Toast.error).toHaveBeenCalledWith("Chat save failed", expect.any(String));
});
