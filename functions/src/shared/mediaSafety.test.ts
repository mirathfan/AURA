import { assertMediaAttachable, assertProviderImageRetention, mediaPaths } from "./mediaSafety";
import { applyMediaPatch } from "../prepareMediaWrite";
import { MEDIA_SAFE_FIELDS, mediaProjection } from "../../../shared/mediaSafety";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
it.each([
  "users/u/items/a/p.jpg", "gs://bucket/users/u/items/a/p.jpg",
  "https://firebasestorage.googleapis.com/v0/b/bucket/o/users%2Fu%2Fitems%2Fa%2Fp.jpg?token=secret",
  "https://storage.googleapis.com/bucket/users/u/items/a/p.jpg?signature=secret",
  "https://bucket.storage.googleapis.com/users/u/items/a/p.jpg?signature=secret",
])("normalizes a storage reference without recording tokens", (url) => expect([...mediaPaths({ nested: [{ url }] })]).toEqual(["users/u/items/a/p.jpg"]));
it("ignores ordinary retailer URLs and covers arbitrary future nested media", () => expect([...mediaPaths({ future: { image: "users/u/items/a/p.jpg" }, retailer: "https://store.example/image.jpg" })]).toEqual(["users/u/items/a/p.jpg"]));
it("matches Firestore safe fields exactly and protects unknown fields", () => {
  const rules = readFileSync(resolve(__dirname, "../../../firestore.rules"), "utf8");
  const match = rules.match(/function mediaSafeFields\(\) \{ return (\[[^;]+\]);/);
  if (!match) throw new Error("Missing media field policy.");
  const fields = JSON.parse(match[1]);
  expect(fields).toEqual([...MEDIA_SAFE_FIELDS]);
  expect(mediaProjection({ updatedAt: 1, newPhoto: { url: "users/u/photo" } })).toEqual({ newPhoto: { url: "users/u/photo" } });
});
it("merges maps but replaces arrays, and handles dotted update paths", () => {
  const original = { photos: { primaryUrl: "a", thumbUrl: "b" }, images: ["a"] };
  expect(applyMediaPatch(original, { mode: "merge", data: { photos: { primaryUrl: "c" }, images: ["c"] } })).toEqual({ photos: { primaryUrl: "c", thumbUrl: "b" }, images: ["c"] });
  expect(applyMediaPatch(original, { mode: "update", data: { "photos.primaryUrl": "c" } })).toEqual({ photos: { primaryUrl: "c", thumbUrl: "b" }, images: ["a"] });
  expect(original.photos.primaryUrl).toBe("a");
});
it("rejects prototype mutation paths", () => expect(() => applyMediaPatch({}, { mode: "update", data: { "__proto__.polluted": true } })).toThrow());

it("blocks permanent Channel3 media references independently of client permission claims", async () => {
  process.env.CHANNEL3_IMAGE_RIGHTS_CONFIRMED = "false";
  const tx = { getAll: jest.fn(async () => []) } as any;
  try {
    for (const data of [
      { photos: { primaryUrl: "https://cdn.trychannel3.com/photo" } },
      { productIdentity: { provider: "channel3", imageRetentionAllowed: true } },
      { future: [{ url: "https://cdn.trychannel3.com/another" }] },
    ]) await expect(assertMediaAttachable(tx, "u", data)).rejects.toMatchObject({ details: { code: "PROVIDER_IMAGE_PREVIEW_ONLY" } });
    expect(() => assertProviderImageRetention({ photos: { primaryUrl: "users/u/items/authorized-fixture.png" } })).not.toThrow();
    process.env.CHANNEL3_IMAGE_RIGHTS_CONFIRMED = "true";
    await expect(assertMediaAttachable(tx, "u", { photos: { primaryUrl: "https://cdn.trychannel3.com/photo" } })).resolves.toBeUndefined();
  } finally { delete process.env.CHANNEL3_IMAGE_RIGHTS_CONFIRMED; }
});

test("allows exact image-free shopping references, while rejecting attached catalog snapshots",async()=>{
  const tx={getAll:jest.fn(async()=>[])} as never;
  const ref={provider:"channel3",productId:"fixture-shoe",merchant:"shop.example",currency:"USD",country:"US"};
  await expect(assertMediaAttachable(tx,"u",{items:[{sourceType:"shopping",productRef:ref,imageUrl:null}]})).resolves.toBeUndefined();
  await expect(assertMediaAttachable(tx,"u",{productRef:{...ref,imageUrl:"https://merchant.example/image.jpg"}})).rejects.toThrow(/preview only/);
  await expect(assertMediaAttachable(tx,"u",{productRef:{...ref,price:45}})).rejects.toThrow(/preview only/);
});

test("persists selected variant references without allowing media inside option metadata", async () => {
  const tx = { getAll: jest.fn(async () => []) } as never;
  const ref = { provider: "channel3", productId: "fixture-loafer", merchant: "shop.example", currency: "USD", country: "US",
    selectedOptions: [{ name: "Color", label: "Brown" }, { name: "Size", label: "L" }] };
  await expect(assertMediaAttachable(tx, "u", { agentResponse: { shoppingRefs: [ref] } })).resolves.toBeUndefined();
  for (const option of [
    { name: "Color", label: "Brown", imageUrl: "https://merchant.example/photo.jpg" },
    { name: "Color", label: "Brown", price: 89 },
    { name: "Color", label: { image: "https://merchant.example/photo.jpg" } },
  ]) {
    await expect(assertMediaAttachable(tx, "u", { productRef: { ...ref, selectedOptions: [option] } })).rejects.toThrow(/preview only/);
  }
});
