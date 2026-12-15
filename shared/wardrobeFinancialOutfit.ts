import { record } from "./wardrobeEvidence";
import { purchaseMinor } from "./wardrobeMoney";
import type { OutfitValuePiece } from "./wardrobeFinancial";
export function financialOutfitPieces(raw: unknown): OutfitValuePiece[] {
  const outfit = record(raw);
  const rawItems = Array.isArray(outfit.items) ? outfit.items : [];
  if (!rawItems.length)
    return (Array.isArray(outfit.itemIds) ? outfit.itemIds : [])
      .filter((id): id is string => typeof id === "string")
      .map((id) => ({ id, source: "owned" }));
  return rawItems.flatMap((value): OutfitValuePiece[] => {
    const item = record(value),
      p = record(item.product),
      ref = record(item.productRef);
    const id = String(item.itemId || item.id || ref.productId || p.id || "");
    if (!id) return [];
    if (item.sourceType === "shopping" || item.productRef) {
      let amountMinor = null;
      const currency = String(p.currency || ref.currency || "");
      try {
        amountMinor = p.price == null ? null : purchaseMinor(p.price, currency);
      } catch {
        /* unavailable */
      }
      return [{ id, source: "suggested" as const, amountMinor, currency }];
    }
    return [{ id, source: "owned" as const }];
  });
}
