import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { recordedOutfitValue } from "../../../shared/wardrobeFinancial";
import { financialOutfitPieces } from "../../../shared/wardrobeFinancialOutfit";
import { isAnalysisOwnedItem } from "../../../shared/wardrobeEvidence";
import { purchaseMoney } from "../../../shared/wardrobeMoney";
import { listenToItems } from "../../lib/items";
import { useFinancialState } from "../../lib/wardrobeFinancial";
import {
  FinancialButton as Button,
  FinancialText as Text,
} from "./FinancialControls";
export default function OutfitPurchaseValue({ outfit }: { outfit: unknown }) {
  const state = useFinancialState(),
    [open, setOpen] = useState(false),
    [owned, setOwned] = useState<{ uid: string; ids: string[] }>({
      uid: "",
      ids: [],
    });
  useEffect(() => {
    setOpen(false);
    setOwned({ uid: state.uid || "", ids: [] });
    if (!state.uid) return;
    const uid = state.uid;
    return listenToItems(
      uid,
      (items) =>
        setOwned({
          uid,
          ids: items
            .filter((i) => isAnalysisOwnedItem(i, uid))
            .map((i) => i.id),
        }),
      { status: "ALL", maxItems: 1000 },
    );
  }, [state.uid]);
  const value = useMemo(
    () =>
      recordedOutfitValue(
        financialOutfitPieces(outfit),
        state.purchases,
        state.uid || "",
        owned.uid === state.uid ? owned.ids : [],
      ),
    [outfit, state.purchases, state.uid, owned],
  );
  if (!outfit || state.hideMoney || !state.uid) return null;
  return (
    <View style={{ gap: 8 }}>
      <Button
        label={open ? "Hide outfit purchase values" : "Outfit purchase values"}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          {value.currencies.map((c) => (
            <Text key={c.currency}>
              {c.currency}: {c.confirmedOwned > 0
                ? `${purchaseMoney(c.ownedMinor, c.currency)} recorded owned value (${c.confirmedOwned} priced)`
                : "Owned purchase value unknown"}
              {" · "}
              {c.pricedSuggestions > 0
                ? `${purchaseMoney(c.additionalMinor, c.currency)} estimated additional purchase cost (${c.pricedSuggestions} priced)`
                : value.suggestedCount > 0
                  ? "Suggested purchase price unknown"
                  : "No suggested purchases"}
            </Text>
          ))}
          <Text>
            {value.unknownOwned} owned costs and {value.unknownSuggested}{" "}
            suggested prices unknown.{" "}
            {state.hasMore || state.loading
              ? "Purchase records are partial. "
              : ""}
            {value.note}
          </Text>
        </>
      )}
    </View>
  );
}
