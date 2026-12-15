import { editableSeasons, garmentPalette, occasions, screenshotPrice, toggleSeason } from "../../shared/garmentReview";

it("keeps detail shades tied to selected garment colors", () => {
  expect(garmentPalette(["black"], ["Black", "White"])).toMatchObject({ primaryColor: "Black", displayColors: ["Black"], colorLabel: "Black" });
  expect(garmentPalette(["Blue","White"], ["Light blue", "White"]).displayColors).toEqual(["Light blue", "White"]);
  expect(garmentPalette(["Red"], ["Blue"]).displayColor).toBe("Red");
});
it("supports every season and independently removable suggestions", () => {
  expect(occasions).toContain("casual");
  expect(editableSeasons(["spring_fall", "winter", "fall"])).toEqual(["spring","fall","winter"]);
  expect(toggleSeason(["spring_fall"],"spring")).toEqual(["fall"]);
  expect(toggleSeason(["fall"], "all_season")).toEqual(["all_season"]);
  expect(toggleSeason(["all_season"], "winter")).toEqual(["winter"]);
});
it("accepts a clearly priced screenshot without inventing a purchase", () => {
  expect(screenshotPrice("$ 129.00")).toEqual({priceAmount:129,priceCurrency:"USD",priceDisplay:"$ 129.00"});
  for (const value of [null,129,"129","$10 to $15","$0","$25/mo"]) expect(screenshotPrice(value)).toBeNull();
});
