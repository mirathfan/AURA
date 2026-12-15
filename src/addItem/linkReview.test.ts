import { beginLinkReview, linkReviewForSession } from "./linkReview";
import { retailLinkHint } from "../../shared/retailLink";

const url = "https://www.zara.com/us/en/faux-leather-regular-fit-overshirt-p00155751.html?v1=605269342&utm_campaign=productShare&utm_medium=mobile_sharing_iOS&utm_source=red_social_movil";
test("a blocked shared link seeds only its owner's review and retains the exact variant", () => {
  const key = "create:" + beginLinkReview("owner", url) + ":";
  expect(linkReviewForSession("owner", key)).toEqual({ brand: "Zara", title: "Faux Leather Regular Fit Overshirt", url: url.split("&")[0] });
  expect(linkReviewForSession("other", key)).toBeNull();
  expect(linkReviewForSession("owner", "create:other:")).toBeNull();
  expect(retailLinkHint("https://notzara.com/products/test-shirt")?.brand).toBe("");
  expect(retailLinkHint("file:///private")).toBeNull();
});

test("preview-only products keep editable listing fields and never copy catalog media or payment", () => {
  const review = { title: "Leather effect jacket", brand: "Zara", color: "Brown", retailPrice: 119,
    currency: "USD", imageUrls: ["https://cdn.trychannel3.com/private"], purchasePrice: 99 };
  const key = "create:" + beginLinkReview("owner", url, review) + ":";
  expect(linkReviewForSession("owner", key)).toEqual({
    url: url.split("&")[0], title: "Leather effect jacket", brand: "Zara", color: "Brown", amount: 119, currency: "USD",
  });
});
