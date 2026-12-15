import { normalizeColorList, normalizeDisplayColorToDefault, normColor } from "./wardrobeColors";

export const occasions = ["casual", "work", "gym", "party", "date", "travel", "lounge", "formal_event", "streetwear"] as const;
export const garmentStyles = ["casual", "smart_casual", "formal", "athleisure", "streetwear", "workwear", "luxury", "minimal", "unknown"] as const;
export const seasons = ["spring", "summer", "fall", "winter", "all_season"] as const;
export function editableSeasons(tags: string[]) {
  const expanded = tags.flatMap(tag => tag === "spring_fall" ? ["spring", "fall"] : [tag]);
  return expanded.includes("all_season") ? ["all_season"] : [...new Set(expanded)];
}

export function toggleSeason(tags: string[], option: string) {
  const current = editableSeasons(tags);
  if (current.includes(option)) return current.filter(tag => tag !== option);
  return option === "all_season" ? [option] : [...current.filter(tag => tag !== "all_season"), option];
}

// Diagnostic pixels include labels and backgrounds. Never append them to a garment palette.
export function garmentPalette(colors: string[], shades: string[] = []) {
  const selected = [...new Set(colors.filter(Boolean).map(normColor).filter(Boolean))];
  const palette = selected.length ? selected : normalizeColorList(shades);
  const displayColors = palette.map(color =>
    shades.find(label => normalizeDisplayColorToDefault(label) === color && !/[,/&]/.test(label))?.trim() || color);
  return { colors: palette, primaryColor: palette[0] || null, colorLabel: displayColors.join(" / "),
    displayColor: displayColors[0] || null, displayColors };
}

export const garmentInstructions = [
  "Describe the garment exterior only. Ignore the page, background, shadows and interior label when choosing colors. Include real contrasting panels and patterns.",
  "Use null for a brand you cannot read. Do not infer a brand from the styling. Name the item by its visible color, distinguishing feature and type. Never infer a concealed closure or unseen pocket construction.",
  "Material and fit are suggestions. Keep faux leather and faux suede distinct from genuine materials. Use unknown when unsure.",
  "For a shopping screenshot only, copy a single legible current listed price as listedPriceText including currency. Ignore crossed-out, installment and unrelated prices. Use null for ambiguity. Never infer purchase or payment.",
].join(" ");

export function screenshotPrice(raw: unknown) {
  if (typeof raw !== "string") return null;
  const price = /^(USD|US\$|\$|EUR|€|GBP|£)\s*(\d{1,6}(?:\.\d{1,2})?)$/i.exec(raw.trim());
  if (!price || Number(price[2]) <= 0) return null;
  const currency = /^(EUR|€)$/i.test(price[1]) ? "EUR" : /^(GBP|£)$/i.test(price[1]) ? "GBP" : "USD";
  return { priceAmount: Number(price[2]), priceCurrency: currency, priceDisplay: raw.trim() };
}
