import { visionPhotos } from "./visionPhotos";

it("keeps an uploaded screenshot alongside its processed garment views", () => {
  const photos = ["ai", "cutout", "preview", "screenshot"];
  expect(visionPhotos(photos, "screenshot")).toEqual(["ai", "cutout", "screenshot"]);
  expect(visionPhotos(photos, "cutout")).toEqual(photos.slice(0, 3));
  expect(visionPhotos(photos, "unvalidated")).toEqual(photos.slice(0, 3));
  expect(visionPhotos(["only"], "only")).toEqual(["only"]);
  expect(photos[2]).toBe("preview");
});
