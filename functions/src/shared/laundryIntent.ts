import type { Firestore } from "firebase-admin/firestore";
import { laundryRevision } from "../../../shared/auraAvailability";

export type LaundryStatus = "clean" | "needs_wash" | "in_laundry";
type WardrobeItem = Record<string, unknown> & { id: string };

function tokens(value: string) {
  return value.toLowerCase().split(/[^a-z0-9]+/).filter(t => t && !/^(?:my|these|those|that|this|the|as|to|in|a|pair|of)$/.test(t));
}

function itemLabel(item: WardrobeItem) {
  return String(
    item.name ||
      [item.primaryColor, item.colorLabel, item.brand, item.subCategory, item.category]
        .filter(Boolean)
        .join(" ")
  ).trim();
}

function itemTokens(item: WardrobeItem) {
  return tokens(
    [
      item.name,
      item.brand,
      item.category,
      item.subCategory,
      item.primaryColor,
      item.colorLabel,
      Array.isArray(item.colors) ? item.colors.join(" ") : "",
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function requestedChange(message: string) {
  const text = message.trim().toLowerCase().replace(/[’]/g, "'").replace(/[.!]$/, "");
  if (/\b(?:not|don't|never|instead|except|or|and|yet|other|actually)\b|[?,;]/.test(text)) return null;
  const match = /^(?:please )?(?:put|move|mark|set) (.{1,100}?) (?:as |to |in )?(?:the )?(laundry|wash|clean|dirty|needs wash)$/.exec(text);
  if (!match) return null;
  const status: LaundryStatus = match[2] === "clean" ? "clean" : /dirty|needs/.test(match[2]) ? "needs_wash" : "in_laundry";
  return {words: tokens(match[1]),status};
}

function responseBase(reply: string) {
  return {
    presentation: "chat" as const,
    title: "Laundry",
    reply,
    reason: "",
    outfitItems: [],
    ownedPieces: [],
    recommendedAdditions: [],
    swapSuggestion: "",
    missingPieces: [],
    upgradeSuggestions: [],
    upgradeSuggestionItems: [],
    chips: [],
    look: null,
    lookOptions: [],
  };
}

export async function handleLaundryIntent(params: {
  db: Firestore;
  uid: string;
  message: string;
  items: WardrobeItem[];
}) {
  const change = requestedChange(params.message);
  if (!change) return null;
  const matches = params.items.filter(item => {
    if (!item.id || item.id.includes("/") || (item.userId && item.userId !== params.uid) ||
        (item.ownerId && item.ownerId !== params.uid) || item.deletedAt) return false;
    const words = new Set(itemTokens(item));
    return change.words.length > 0 && change.words.every(word => words.has(word));
  });
  if (!matches.length || matches.length > 6) {
    return responseBase("Which closet piece do you mean? Give its name and color. I haven’t changed anything.");
  }
  const label = change.status === "clean" ? "clean" : change.status === "in_laundry" ? "in laundry" : "needing a wash";
  return {
    ...responseBase("Select the exact item to mark it " + label + ". Nothing has changed yet."),
    presentation: "laundry_confirmation" as const,
    laundryAction: {
      targetStatus: change.status,
      matches: matches.map(item => ({
        itemId: item.id, label: itemLabel(item), revision: laundryRevision(item),
        subtitle: [item.brand, item.primaryColor || item.colorLabel, item.category, matches.length > 1 ? "#" + item.id.slice(-6) : ""].filter(Boolean).join(" · "),
      })),
    },
  };
}
