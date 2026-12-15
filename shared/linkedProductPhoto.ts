// A reviewed merchant link may reference one live CDN photo. Never accept
// arbitrary redirects, signed URLs, credentials or additional query fields.
export const LINKED_PHOTO_REASON = "selected_product_photo_link";
export function isLinkedProductPhoto(value: unknown): value is string {
  return typeof value === "string" && /^https:\/\/cdn\.trychannel3\.com\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}(?:\?aid=[\w-]{1,128}&mid=[\w-]{1,128})?$/i.test(value);
}
