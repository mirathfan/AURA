import {analyzeWardrobe, clearWardrobeAnalysisCache} from "../../../../../shared/wardrobeAnalysis";
import {compareWardrobeItems} from "../../../../../shared/wardrobeEvidence";

test("a large wardrobe stops similarity work at the existing 20-result bound without changing those results", () => {
  clearWardrobeAnalysisCache();
  const items = Array.from({length: 1000}, (_, index) => ({
    id: `item-${String(index).padStart(4, "0")}`, category: "top", subCategory: "tee",
    name: "Cotton tee", primaryColor: "black", fit: "regular", pattern: "solid", material: "cotton",
  }));
  const analysis = analyzeWardrobe({userId: "large-fixture", items, now: 1796600000000});
  const expected = [];
  for (let a = 0; a < analysis.items.length; a++) for (let b = a + 1; b < analysis.items.length; b++) {
    const pair = compareWardrobeItems(analysis.items[a], analysis.items[b]);
    if ((pair.kind === "exact" || pair.kind === "very_similar") && expected.length < 20) expected.push(pair);
  }
  expect(analysis.similarities).toEqual(expected);
  expect(analysis.inventory.total).toBe(1000);
  expect(analysis.items.map(item => item.id)).toEqual(items.map(item => item.id));
  expect(analysis.similarityPairsEvaluated).toBe(20);
});
