import React, { useState } from "react";
import { View } from "react-native";
import { hypotheticalCostPerWear } from "../../../shared/wardrobeFinancial";
import {
  purchaseMinor,
  purchaseMoney,
  wearsToTarget,
} from "../../../shared/wardrobeMoney";
import {
  FinancialButton as Button,
  FinancialField as Field,
  FinancialText as Text,
} from "./FinancialControls";
export default function HypotheticalWearCost({
  amountMinor,
  currency,
}: {
  amountMinor: number | null;
  currency: string;
}) {
  const [open, setOpen] = useState(false),
    [target, setTarget] = useState("");
  let scenarios: ReturnType<typeof hypotheticalCostPerWear> = [],
    result: ReturnType<typeof wearsToTarget> = null,
    error = "";
  try {
    scenarios = hypotheticalCostPerWear(amountMinor, currency);
    const value = purchaseMinor(target, currency);
    if (value !== null) {
      if (value === 0) throw new Error("Choose a target above zero.");
      result = wearsToTarget(amountMinor, value, 0);
    }
  } catch (e) {
    error = e instanceof Error ? e.message : "Review the target amount.";
  }
  return (
    <View style={{ gap: 8 }}>
      <Button
        label={
          open
            ? "Hide cost-per-wear scenario"
            : "Explore cost-per-wear scenario"
        }
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Text>
            Hypothetical use of the listed price, excluding tax and shipping.
            Future use is not guaranteed; this does not establish a need to buy.
          </Text>
          {scenarios.map((s) => (
            <Text key={s.wears}>
              {s.wears} future wears: {purchaseMoney(s.costMinor, currency)} per
              wear
            </Text>
          ))}
          {!scenarios.length && (
            <Text>
              No usable advertised price is available. AURA has not made a
              product request for this calculation.
            </Text>
          )}
          <Field
            label="Hypothetical target per wear"
            value={target}
            onChangeText={setTarget}
            keyboardType="decimal-pad"
          />
          {result && (
            <Text>
              {result.required} future wears to reach this target, if the
              assumed price and use hold.
            </Text>
          )}
          {!!error && <Text>{error}</Text>}
          <Text>
            Consider fit, budget and how the piece works with what you own
            before buying.
          </Text>
        </>
      )}
    </View>
  );
}
