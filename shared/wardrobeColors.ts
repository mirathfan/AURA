/** Shared AURA palette normalization used by review, save and the item editor. */
const norm = (value: string) => (value || "").trim();

export const DEFAULT_COLORS = [
  "Black",
  "White",
  "Blue",
  "Grey",
  "Navy",
  "Brown",
  "Green",
  "Olive",
  "Red",
  "Gold",
  "Beige",
  "Tan",
  "Khaki",
  "Cream",
  "Silver",
];

export function normColor(s: string) {
  const t = norm(s);
  if (!t) return "";
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

export function normalizeDisplayColorToDefault(value: unknown) {
  const text = norm(String(value ?? ""))
    .toLowerCase()
    .replace(/[_-]+/g, " ");
  if (!text) return "";

  const aliases: [string, string][] = [
    ["off white", "Cream"],
    ["offwhite", "Cream"],
    ["ivory", "Cream"],
    ["cream", "Cream"],
    ["light blue", "Blue"],
    ["dark blue", "Navy"],
    ["navy", "Navy"],
    ["indigo", "Blue"],
    ["denim", "Blue"],
    ["grey", "Grey"],
    ["gray", "Grey"],
    ["charcoal", "Grey"],
    ["khaki", "Khaki"],
    ["camel", "Tan"],
    ["olive", "Olive"],
    ["tan", "Tan"],
    ["beige", "Beige"],
    ["chocolate", "Brown"],
    ["mocha", "Brown"],
    ["espresso", "Brown"],
    ["taupe", "Brown"],
    ["dark brown", "Brown"],
    ["brown", "Brown"],
    ["black", "Black"],
    ["white", "White"],
    ["green", "Green"],
    ["red", "Red"],
    ["gold", "Gold"],
    ["silver", "Silver"],
  ];

  const match = aliases.find(([needle]) => text.includes(needle));
  if (match) return match[1];

  const direct = DEFAULT_COLORS.find((color) => text.includes(color.toLowerCase()));
  return direct ? normColor(direct) : "";
}

export function normalizeColorList(values: unknown) {
  if (!Array.isArray(values)) return [] as string[];
  const allowed = new Set(DEFAULT_COLORS);
  const out: string[] = [];
  for (const value of values) {
    const normalized =
      normalizeDisplayColorToDefault(value) || normColor(String(value));
    if (!normalized || !allowed.has(normalized) || out.includes(normalized)) continue;
    out.push(normalized);
    if (out.length >= 2) break;
  }
  return out;
}

export function productLinkColorFields(value: {
  displayColor?: string | null; color?: string | null; displayColors?: string[] | null; colorFamily?: string | null;
}) {
  const labels = [value.displayColor || value.color, ...(value.displayColors ?? []), value.colorFamily]
    .filter((label): label is string => !!label).flatMap((label) => label.split(/[,/&]+/));
  const colors = normalizeColorList(labels);
  return { colors, primaryColor: colors[0] ?? null, colorFamily: colors[0]?.toLowerCase() ?? null };
}
