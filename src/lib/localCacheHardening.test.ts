/* eslint-disable import/first */
jest.mock("@/src/lib/storage", () => ({
  Storage: {
    getAllKeys: jest.fn(),
    getItem: jest.fn(),
    removeItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

import { sanitizeChatMessageForCache } from "@/src/lib/localCache";
import type { AIMessage } from "@/src/components/ai/chatTypes";

describe("AURA local cache hardening", () => {
  it("removes diagnostics and vectors from cached agent responses", () => {
    const message = {
      id: "message-1",
      type: "assistant",
      kind: "aura_agent",
      createdAt: 1,
      agentResponse: {
        mode: "generate_outfit",
        message: "Here is an outfit.",
        suggestedActions: [],
        diagnostics: { trace: "debug" },
        outfits: [
          {
            outfitId: "outfit-1",
            title: "Office fit",
            scoreBreakdown: { total: 1 },
            items: [
              {
                itemId: "shoe-1",
                name: "Loafers",
                queryVector: [1, 2, 3],
                aiMetadata: { rawVector: [4] },
              },
            ],
          },
        ],
      },
    } as unknown as AIMessage;

    const cached = sanitizeChatMessageForCache(message);
    const serialized = JSON.stringify(cached);

    expect(cached?.agentResponse).toMatchObject({
      mode: "generate_outfit",
      message: "Here is an outfit.",
    });
    expect(serialized).not.toContain("diagnostics");
    expect(serialized).not.toContain("scoreBreakdown");
    expect(serialized).not.toContain("queryVector");
    expect(serialized).not.toContain("aiMetadata");
    expect(serialized).not.toContain("rawVector");
  });
});

it("keeps the live Zara card while both history aliases omit restricted catalog media and identity", () => {
  const sourceUrl = "https://www.zara.com/us/en/overshirt-p00155751.html?v1=605269342";
  const photo = "https://cdn.trychannel3.com/product";
  const preview = {
    candidateId: "zara", status: "needs_review", sourceType: "link", title: "Overshirt",
    sourceUrl, retailPrice: 119, currency: "USD", primaryImageUrl: photo, imageUrls: [photo],
    secondaryImageUrls: [photo], productIdentity: {provider: "channel3", images: [{url: photo}], imageRetentionAllowed: false},
  };
  const own = { candidateId: "own", sourceType: "image", imageUrls: ["https://example.com/personal.jpg"] };
  const message = { id: "link", type: "assistant", createdAt: 1, aura: {
    candidateItems: [preview, own], candidates: [preview, own],
  }} as unknown as AIMessage;
  const stored = sanitizeChatMessageForCache(message)?.aura;
  expect(JSON.stringify(stored)).not.toContain("channel3");
  for (const items of [stored?.candidateItems, stored?.candidates]) {
    expect(items?.[0]).toMatchObject({ sourceUrl, title: "Overshirt", imageUrls: [], retailPrice: 119 });
    expect(items?.[1]).toEqual(own);
  }
  expect(preview.primaryImageUrl).toBe(photo);
  expect(preview.productIdentity.images).toHaveLength(1);
});
