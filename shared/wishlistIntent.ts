export type WishlistIntent =
  | "list"
  | "dropped"
  | "target"
  | "under"
  | "evaluate"
  | "match"
  | "style"
  | "similar"
  | "cheaper";
export function wishlistIntent(query: string): WishlistIntent | null {
  const q = query.toLowerCase();
  const saved =
    /wishlist|saved (?:item|product|shoe|jacket|coat|trouser|pant|piece)|(?:jacket|shoe|product|item|coat) (?:i |i've )?saved/.test(
      q,
    );
  if (
    /has anything dropped in price|have.*saved.*dropped|wishlist.*drop|saved.*drop/.test(
      q,
    )
  )
    return "dropped";
  if (
    /products? (?:have )?reached my target|target price/.test(q) &&
    (saved || /products?/.test(q))
  )
    return "target";
  if (/^do i already own something similar\??$/.test(q)) return "similar";
  if (!saved && !/which product would improve my wardrobe most/.test(q))
    return null;
  if (/\bstyle\b|\boutfit\b|\bwear\b/.test(q)) return "style";
  if (/cheaper|less expensive/.test(q)) return "cheaper";
  if (/under\s*(?:\$|usd|eur|gbp)?\s*\d/.test(q)) return "under";
  if (/match|pair/.test(q)) return "match";
  if (/already own|similar/.test(q)) return "similar";
  if (
    /should i buy|should i purchase|improve.*wardrobe|worth|evaluate|best/.test(
      q,
    )
  )
    return "evaluate";
  return "list";
}
