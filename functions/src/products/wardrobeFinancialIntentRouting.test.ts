import { wardrobeFinancialIntent } from "../../../shared/wardrobeFinancialIntent";

it("routes the worst cost-per-wear question to deterministic financial data", () => {
  expect(wardrobeFinancialIntent("Which items have the worst cost per wear?")).toBe("high_cpw");
});
