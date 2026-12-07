import { classifyAuraStylingAgentIntent } from "../agentIntent";
import type { AuraStylingAgentRequest } from "../agentTypes";

// Expectations describe user instructions, independently of parsing code.
const previousOutfit = {
  outfitId: "audit-selected-look",
  occasion: "dinner",
  formality: "smart_casual",
  items: [
    { itemId: "audit-shirt", role: "top", name: "Blue Oxford shirt" },
    { itemId: "audit-trousers", role: "bottom", name: "Black wide trousers" },
    { itemId: "audit-shoes", role: "footwear", name: "Brown loafers" },
    { itemId: "audit-jacket", role: "outerwear", name: "Brown leather overshirt" },
  ],
};
const intent = (query: string, extra: Partial<AuraStylingAgentRequest> = {}) =>
  classifyAuraStylingAgentIntent({ query, previousOutfit, ...extra });

describe("intelligence audit: reproduced conversation constraints", () => {
  test.each([
    "Keep the jacket", "Remove the sweater", "Make it warmer", "Something cleaner",
    "I'll be walking for 30 minutes", "The restaurant is indoors", "I don't want to carry a heavy jacket",
  ])("recognizes the contextual styling follow-up: %s", query => {
    expect(intent(query).mode).toBe("refine_outfit");
  });
  test("a keep instruction locks the actual jacket identity", () => {
    expect(intent("Keep the jacket").constraints.selectedItemIds).toContain("audit-jacket");
  });
  test("changing just a jacket preserves all unrelated identities", () => {
    const result = intent("Change just the jacket");
    expect(result.constraints.avoidItemIds).toEqual(["audit-jacket"]);
    expect(result.constraints.selectedItemIds.sort()).toEqual(["audit-shirt", "audit-shoes", "audit-trousers"]);
  });
  test("remove excludes the selected top without locking it again", () => {
    const result = intent("Remove the shirt");
    expect(result.constraints.avoidItemIds).toContain("audit-shirt");
    expect(result.constraints.selectedItemIds).not.toContain("audit-shirt");
  });
  test.each(["Don't use anything white", "Avoid white clothes"]) (
    "a negative color is never a positive or required color: %s", query => {
      const result = intent(query, { mode: "refine_outfit" });
      expect(result.constraints.preferredColors).not.toContain("white");
      expect(result.constraints.requiredColors).not.toContain("white");
      expect(result.constraints.avoidTerms).toContain("white");
    },
  );
  test("a color exclusion for sneakers stays scoped to sneakers", () => {
    const result = intent("No white sneakers", { mode: "refine_outfit" });
    expect(result.constraints.preferredColors).not.toContain("white");
    expect(result.constraints.requiredColors).not.toContain("white");
    expect(result.constraints.avoidTerms).toContain("white sneakers");
    expect(result.constraints.avoidTerms).not.toContain("white");
    expect(result.constraints.avoidTerms).not.toContain("sneakers");
    expect(result.constraints.avoidItemIds).not.toContain("audit-shoes");
  });
  test.each(["I don't like it", "I don’t like it", "I do not love this", "I dislike this"]) (
    "negative feedback cannot become a positive preference: %s", query => {
      expect(intent(query).constraints.feedbackType).toBe("not_my_vibe");
    },
  );
});

test("keep everything except shoes locks every other identity", () => {
 const r = intent("Keep everything except the shoes");
 expect(r.constraints.avoidItemIds).toContain("audit-shoes");
 expect(r.constraints.selectedItemIds.sort()).toEqual(["audit-jacket", "audit-shirt", "audit-trousers"]);
});
