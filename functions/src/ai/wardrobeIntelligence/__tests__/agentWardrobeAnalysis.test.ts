import { runWardrobeAnalysisAgent } from "../agentWardrobeAnalysis";
import type { AuraAgentDeps } from "../agentNodes";
import { wardrobeAnalysisIntent } from "../../../../../shared/wardrobeAnalysisIntent";
import { overridesUsualStylePreferences } from "../../../../../shared/auraConversationIntent";

test.each(["Ignore my usual palette and style something orange.", "Style my navy jacket with a brighter color palette.", "For tonight, ignore my usual neutral palette and style something red.", "For this one evening, ignore my usual neutral palette. Use orange and keep the fit relaxed.", "Ignore my normal colors today; use that red jacket."])("does not replace a styling instruction with a palette inventory: %s", query => {
 expect(wardrobeAnalysisIntent(query)).toBeNull();
});
test("still answers palette analysis and recognizes temporary color overrides", () => {
 expect(wardrobeAnalysisIntent("What is my wardrobe palette?")).toBe("palette");
 expect(overridesUsualStylePreferences("For tonight, ignore my usual neutral palette.")).toBe(true);
});
jest.mock("../../../shared/aiConsent", () => ({ assertAiConsent: jest.fn().mockResolvedValue(undefined) }));
const now = Date.parse("2026-12-04T12:00:00Z");
const rows = [ ["t", "top", "Black tee"], ["b", "bottom", "Grey trousers"], ["s", "footwear", "Black sneakers"] ].map(([itemId, category, name]) => ({ itemId, item: { name, category, colors: ["black"], lastWornAt: now - 60 * 86400000, createdAt: now - 120 * 86400000 }, distance: null }));
let deps: AuraAgentDeps;
beforeEach(() => { deps = { loadWardrobe: jest.fn(async () => rows), wardrobeAnalysis: { profile: async () => ({}), history: async () => [], now: () => now }, shopping: { search: jest.fn(() => { throw new Error("Unexpected shopping request"); }) }, generateOutfits: jest.fn(() => { throw new Error("Unexpected model request"); }) }; });
test.each(["What's missing from my wardrobe?", "What should I buy next?", "Do I have too many black clothes?", "What are my most versatile clothes?", "Which clothes do I barely wear?", "How can I create more outfits without buying anything?", "Do I really need these shoes?", "What would improve my winter wardrobe?", "Which colors work best with what I own?", "Help me build a capsule wardrobe.", "Which item would give me the most new outfits?", "Style something I haven't worn recently.", "Should I buy this jacket?"])("recognizes advisory question: %s", (query) => expect(wardrobeAnalysisIntent(query)).not.toBeNull());
test("specific shopping request retains its existing provider path", () => expect(wardrobeAnalysisIntent("Find brown loafers under $80")).toBeNull());
test("gap answer uses actual inventory and zero model or provider calls", async () => {
  deps.loadWardrobe = jest.fn(async () => rows.slice(0, 2));
  const result = await runWardrobeAnalysisAgent("owner", { query: "What is missing from my wardrobe?" }, deps);
  expect(result?.wardrobeEvidence).toMatchObject({ totalOwned: 2, providerRequests: 0, modelRequests: 0 });
  expect(result?.wardrobeEvidence?.gaps[0].itemIds).toEqual(["b", "t"]); expect(result?.message).toContain("Black tee");
  expect(deps.generateOutfits).not.toHaveBeenCalled(); expect(deps.shopping?.search).not.toHaveBeenCalled();
});
test("more outfits without buying returns structured owned cards", async () => { const r = await runWardrobeAnalysisAgent("owner", { query: "More outfits without buying anything" }, deps); expect(r?.outfits?.length).toBe(1); expect(r?.outfits?.[0].items.every((i) => i.sourceType === "owned")).toBe(true); expect(r?.outfits?.[0].scoreBreakdown.total).toBeGreaterThan(0); });
test("rediscovery preserves required ID", async () => { const r = await runWardrobeAnalysisAgent("owner", { query: "Rediscover Black tee. Build an outfit around it.", selectedItemIds: ["t"] }, deps); expect(r?.outfits?.[0].items.map((i) => i.itemId)).toContain("t"); });
test("deleted required ID never substitutes another garment", async () => { const r = await runWardrobeAnalysisAgent("owner", { query: "Rediscover my tee in an outfit", selectedItemIds: ["gone"] }, deps); expect(r?.outfits).toEqual([]); expect(r?.wardrobeEvidence?.supportingItemIds).not.toContain("gone"); });
test("laundry can block outfits but cannot create purchase gap", async () => { deps.loadWardrobe = async () => rows.map((r) => ({ ...r, item: { ...r.item, laundryStatus: "in_laundry" } })); const r = await runWardrobeAnalysisAgent("owner", { query: "More outfits without buying" }, deps); expect(r?.outfits).toEqual([]); expect(r?.wardrobeEvidence?.gaps).toEqual([]); });
test("purchase advice provides owned alternatives without inventing product benefit", async () => { const r = await runWardrobeAnalysisAgent("owner", { query: "Do I really need these shoes?" }, deps); expect(r?.wardrobeEvidence?.supportingItemIds).toEqual(["s"]); expect(r?.message).toContain("not yet verified"); });
test("history query is loaded once and scoped to authenticated owner", async () => { const history = jest.fn(async () => []); deps.wardrobeAnalysis!.history = history; await runWardrobeAnalysisAgent("owner", { query: "Which pieces are most versatile?" }, deps); expect(history).toHaveBeenCalledTimes(1); expect(history).toHaveBeenCalledWith("owner"); expect(deps.loadWardrobe).toHaveBeenCalledTimes(1); });
test("requested color advice counts checked combinations rather than inventing a favorite", async () => {
  const r = await runWardrobeAnalysisAgent("owner", { query: "Which colors work best with what I own?" }, deps);
  expect(r?.message).toContain("black appears in 1 checked combination");
  expect(r?.wardrobeEvidence?.supportingItemIds.sort()).toEqual(["b", "s", "t"]);
  expect(deps.generateOutfits).not.toHaveBeenCalled(); expect(deps.shopping?.search).not.toHaveBeenCalled();
});
test("the requested recent-wear phrasing produces an owned structured outfit without a model", async () => {
  const r = await runWardrobeAnalysisAgent("owner", { query: "Style something I haven’t worn recently." }, deps);
  expect(r?.outfits?.[0].items.map(i => i.itemId).sort()).toEqual(["b", "s", "t"]);
  expect(deps.generateOutfits).not.toHaveBeenCalled(); expect(deps.shopping?.search).not.toHaveBeenCalled();
});
test("rediscovery without reliable history asks for a selection instead of choosing a random garment", async () => {
  deps.loadWardrobe = async () => rows.map(r => ({ ...r, item: { ...r.item, lastWornAt: undefined } }));
  const r = await runWardrobeAnalysisAgent("owner", { query: "Style something I haven't worn recently." }, deps);
  expect(r?.outfits).toEqual([]);
  expect(r?.message).toContain("missing history does not mean never worn");
  expect(deps.generateOutfits).not.toHaveBeenCalled(); expect(deps.shopping?.search).not.toHaveBeenCalled();
});

test("category count reports shirts rather than the whole closet", async () => {
 deps.loadWardrobe = async () => [...rows, { itemId: "shirt", item: { name: "Blue Oxford shirt", category: "top", subCategory: "shirt", colors: ["blue"] }, distance: null }];
 const r = await runWardrobeAnalysisAgent("owner", { query: "How many shirts do I own?" }, deps);
 expect(r?.message).toMatch(/1 (?:recorded )?(?:owned )?shirts?/);
 expect(r?.wardrobeEvidence?.supportingItemIds).toEqual(["shirt"]);
});
test("barely use remains wardrobe rediscovery", () => {
 expect(wardrobeAnalysisIntent("What clothes do I barely use?")).toBe("rediscovery");
});
