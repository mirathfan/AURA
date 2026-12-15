// URL text can prefill a review. It cannot establish price, color or a verified SKU.
export function retailLinkHint(raw?: string | null) {
  if (!raw || raw.length > 4096) return null;
  try {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    const zara = /(^|\.)zara\.com$/i.test(url.hostname);
    url.hash = "";
    for (const key of Array.from(url.searchParams.keys())) {
      if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    }
    const parts = url.pathname.split("/").reverse();
    const slug = parts.find(part => /^[a-z][a-z0-9_-]{4,150}(?:\.html?)?$/i.test(part) && /[-_]/.test(part));
    const title = slug?.replace(/\.html?$/i, "").replace(/-p?\d{5,}$/i, "")
      .replace(/[-_]+/g, " ").trim().replace(/\b[a-z]/g, c => c.toUpperCase()) || "";
    return { url: url.toString(), title, brand: zara ? "Zara" : "" };
  } catch {
    return null;
  }
}
