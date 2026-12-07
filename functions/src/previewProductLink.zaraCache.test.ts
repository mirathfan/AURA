import { extractProductFromUrl } from "./previewProductLink";
import { safeFetch } from "./shared/safeFetch";

jest.mock("./shared/rateLimit", () => ({
  ...jest.requireActual("./shared/rateLimit"), assertFunctionRateLimit: jest.fn(),
}));
jest.mock("./shared/aiConsent", () => ({
  ...jest.requireActual("./shared/aiConsent"), assertAiConsent: jest.fn(),
}));
jest.mock("./shared/env", () => ({ requireOpenAiApiKey: () => "synthetic-test-key" }));
jest.mock("./shared/safeFetch", () => ({
  ...jest.requireActual("./shared/safeFetch"),
  safeFetch: jest.fn(),
  validateSafeUrlForFetch: async (input: URL | string) => new URL(input),
}));
jest.mock("./shared/auraCandidatePreview", () => {
  const actual = jest.requireActual("./shared/auraCandidatePreview");
  return {
    ...actual,
    rankProductLinkImages: async ({ imageUrls }: { imageUrls: string[] }) =>
      Array.from(new Set(imageUrls)).map((url) => ({ url, reasons: [] })),
    extractImageCandidates: async ({ imageGroups }: { imageGroups: string[][] }) =>
      actual.fallbackImageCandidates(imageGroups),
  };
});

test("synthetic Zara fixture isolates cached colors and storefronts and rejects an unknown v1", async () => {
  const usListing = "https://www.zara.com/us/en/fixture-shirt-p00000999.html";
  const gbListing = usListing.replace("/us/", "/gb/");
  const image = (store: string, color: string) => `https://static.zara.net/photos/${store}-${color}.jpg`;
  const detailsRequests: string[] = [];
  jest.mocked(safeFetch).mockImplementation(async (input, { expectedKind }) => {
    const url = new URL(input);
    const storefront = url.pathname.split("/")[1];
    const isDetails = expectedKind === "json";
    const contentType = isDetails ? "application/json" : "text/html";
    const colors = [
      { productId: "111", name: "Blue", xmedia: [{ type: "image", url: image(storefront, "blue") }] },
      { productId: "222", name: "Green", xmedia: [{ type: "image", url: image(storefront, "green") }] },
    ];
    const body = isDetails
      ? JSON.stringify([{ name: "Fixture shirt", detail: { colors } }])
      : `<meta property="og:image" content="${image(storefront, "blue")}"><title>Fixture shirt</title>`;
    if (isDetails) detailsRequests.push(url.pathname + url.search);
    return {
      finalUrl: url, status: 200, ok: true, headers: new Headers({ "content-type": contentType }),
      contentType, text: body, bytes: Buffer.from(body),
    };
  });
  const preview = (url: string) =>
    extractProductFromUrl.run({ auth: { uid: "synthetic-qa" }, data: { url } } as never);
  async function expectVariant(listing: string, id: string, color: string, photo: string, tracking = "") {
    const sourceUrl = `${listing}?v1=${id}`;
    await expect(preview(sourceUrl + tracking)).resolves.toMatchObject({
      preview: {
        candidate: { title: "Fixture shirt", color, imageUrls: [photo], primaryImageUrl: photo },
        metadata: { productId: id, sourceUrl, canonicalUrl: sourceUrl },
      },
    });
  }

  await expectVariant(usListing, "111", "Blue", image("us", "blue"), "&utm_source=first");
  await expectVariant(usListing, "222", "Green", image("us", "green"));
  await expectVariant(usListing, "111", "Blue", image("us", "blue"), "&utm_source=second");
  await expectVariant(gbListing, "111", "Blue", image("gb", "blue"));
  await expect(preview(usListing + "?v1=333")).rejects.toMatchObject({
    details: { productLinkCode: "no_metadata", reason: "unverified_zara_variant" },
  });
  expect(detailsRequests).toEqual([
    "/us/en/products-details?productIds=111",
    "/us/en/products-details?productIds=222",
    "/gb/en/products-details?productIds=111",
    "/us/en/products-details?productIds=333",
  ]);
});
