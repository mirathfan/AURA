import { buildStructuredOutfitBatchPrompt, classifyAuraChatIntent } from "@/src/lib/auraChatHelpers";
import { isExplicitOutfitRequest } from "@/shared/auraConversationIntent";
import type { AIMessage } from "@/src/components/ai/chatTypes";

jest.mock("@/src/lib/aiChats", () => ({
  summarizeChatTitle: jest.fn(() => "AURA chat"),
}));

function userMessage(text: string): AIMessage {
  return {
    id: `user-${text}`,
    type: "user",
    kind: "user_text",
    text,
    createdAt: Date.now(),
  };
}

describe("aura chat helper prompts", () => {
  it("inherits the prior styling request for short multi-outfit follow-ups", () => {
    const prompt = buildStructuredOutfitBatchPrompt("give me three outfits", [
      userMessage("Give me an outfit for a hotel date"),
    ]);

    expect(prompt).toContain("Previous styling request: Give me an outfit for a hotel date.");
    expect(prompt).toContain("Keep the same occasion and styling intent");
    expect(prompt).toContain("Current request: give me three outfits.");
  });

  it("does not override a new explicit occasion", () => {
    const prompt = buildStructuredOutfitBatchPrompt("give me three outfits for work", [
      userMessage("Give me an outfit for a hotel date"),
    ]);

    expect(prompt).toBe("give me three outfits for work");
  });
});

describe("compound briefs with a requested garment pairing", () => {
  const occasion = "I have a daytime exhibition and then a relaxed evening event.";
  it("routes the original skirt and flat shoe request to outfit generation", () => {
    expect(classifyAuraChatIntent(occasion + " I want a skirt with an easy flat shoe.")).toBe("GENERATE_OUTFIT");
  });
  it("leaves an itinerary and a factual garment observation alone", () => {
    expect(classifyAuraChatIntent(occasion)).toBe("GENERAL_CHAT");
    expect(isExplicitOutfitRequest(occasion + " I want to buy a skirt with flat shoes.")).toBe(false);
    expect(classifyAuraChatIntent(occasion + " I own a skirt with an embroidered hem.")).toBe("GENERAL_CHAT");
  });
});
