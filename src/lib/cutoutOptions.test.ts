import { DEFAULT_REFINE_VALUE, getRefineOptions } from "./cutoutOptions";

it("offers distinct edge settings for the same source photo", () => {
  const loose = getRefineOptions(0);
  const balanced = getRefineOptions(DEFAULT_REFINE_VALUE);
  const tight = getRefineOptions(1);
  expect(balanced.threshold).toBeCloseTo(0.54);
  expect(balanced.threshold - loose.threshold).toBeGreaterThan(0.07);
  expect(tight.threshold - balanced.threshold).toBeGreaterThan(0.1);
  expect(loose.edgeTighten).toBe(0);
  expect(tight.edgeTighten).toBe(1);
  expect(getRefineOptions(-1)).toEqual(loose);
  expect(getRefineOptions(3)).toEqual(tight);
  expect(getRefineOptions(NaN)).toEqual(balanced);
});
