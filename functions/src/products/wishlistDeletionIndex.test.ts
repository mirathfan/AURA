import { readFileSync } from "node:fs";
import { resolve } from "node:path";

it("ships the collection-group owner index required by durable subscription cleanup", () => {
  const manifest = JSON.parse(readFileSync(resolve(__dirname, "../../../firestore.indexes.json"), "utf8"));
  expect(manifest.fieldOverrides).toContainEqual(expect.objectContaining({
    collectionGroup: "subscribers", fieldPath: "ownerId",
    indexes: expect.arrayContaining([{ order: "ASCENDING", queryScope: "COLLECTION_GROUP" }]),
  }));
});
