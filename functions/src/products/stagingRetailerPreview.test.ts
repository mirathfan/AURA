import { buildUrlCandidatePreview } from "../shared/auraUrlCandidatePreview";
import * as candidates from "../shared/auraCandidatePreview";

it("builds an editable preview from validated, server-extracted retailer evidence without AI", async () => {
  const url = "https://retailer.example/tee.png";
  const check = jest.spyOn(candidates, "filterReachableProductImageUrls").mockResolvedValue({ urls: [url], summary: { candidateCount: 1, attemptedCount: 1, reachableCount: 1, validationRejectedCount: 0, fetchFailedCount: 0, failureReasons: [] } });
  try {
    const result = await buildUrlCandidatePreview({ stagingRetailerMetadata: true, client: () => { throw Error("Unexpected provider dispatch"); },
      metadata: { sourceUrl: "https://retailer.example/tee", title: "Example T-Shirt", imageUrl: url, imageUrls: [url], description: "Cotton t-shirt", extractionSource: "structured_data" } });
    expect(check).toHaveBeenCalled(); expect(result.candidate.primaryImageUrl).toBe(url); expect(result.selectedImageReason).toBe("structured_retailer_metadata");
  } finally { check.mockRestore(); }
});
