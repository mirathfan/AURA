import React, { useState } from "react";
import { Alert, View } from "react-native";
import {
  ACQUISITION_TYPES,
  type AcquisitionType,
  type PurchaseRecord,
} from "../../../shared/wardrobeFinancial";
import {
  purchaseCurrency,
  purchaseInput,
  purchaseMinor,
} from "../../../shared/wardrobeMoney";
import { financialAction } from "../../lib/wardrobeFinancial";
import {
  FinancialButton as Button,
  FinancialField as Field,
  FinancialText as Text,
} from "./FinancialControls";
export default function PurchaseEditor({
  uid,
  itemId,
  record,
  onClose,
}: {
  uid: string;
  itemId: string;
  record: PurchaseRecord | null;
  onClose: () => void;
}) {
  const [currency, setCurrency] = useState(record?.currency || "USD"),
    [amount, setAmount] = useState(
      record ? purchaseInput(record.amountMinor, record.currency) : "",
    );
  const [confirmation, setConfirmation] = useState<
      PurchaseRecord["confirmation"]
    >(record?.confirmation || "unknown"),
    [acquisition, setAcquisition] = useState<AcquisitionType>(
      record?.acquisition || "purchased",
    );
  const [date, setDate] = useState(record?.purchaseDate || ""),
    [retailer, setRetailer] = useState(record?.retailer || ""),
    [notes, setNotes] = useState(record?.notes || "");
  const [retail, setRetail] = useState(
      record ? purchaseInput(record.originalRetailMinor, record.currency) : "",
    ),
    [refund, setRefund] = useState(
      record ? purchaseInput(record.refundedMinor, record.currency) : "",
    ),
    [refundDate, setRefundDate] = useState(record?.refundDate || "");
  const [returned, setReturned] = useState(record?.returned || false),
    [target, setTarget] = useState(
      record ? purchaseInput(record.targetCpwMinor, record.currency) : "",
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save() {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const code = purchaseCurrency(currency);
      await financialAction(
        {
          op: "purchase",
          itemId,
          expectedRevision: record?.revision || 0,
          purchase: {
            currency: code,
            confirmation,
            acquisition,
            amountMinor:
              confirmation === "unknown" ? null : purchaseMinor(amount, code),
            purchaseDate: date || null,
            retailer,
            notes,
            originalRetailMinor: purchaseMinor(retail, code),
            refundedMinor: purchaseMinor(refund, code) || 0,
            refundDate: refundDate || null,
            returned,
            targetCpwMinor: purchaseMinor(target, code),
          },
        },
        uid,
      );
      onClose();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to save. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function remove() {
    Alert.alert(
      "Permanently remove purchase details?",
      "The garment and recorded wears remain. Its paid amount, refunds and purchase notes will be removed.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove purchase details",
          style: "destructive",
          onPress: () => {
            setBusy(true);
            void financialAction({ op: "deletePurchase", itemId }, uid)
              .then(onClose)
              .catch(() =>
                setError(
                  "Unable to remove purchase details. Please try again.",
                ),
              )
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <Text>
        Optional and private. A listed product price is not an amount you paid.
        Leave unknown amounts empty; zero means you paid nothing.
      </Text>
      <Text>Cost type: {confirmation}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["confirmed", "estimated", "unknown"] as const).map((c) => (
          <Button
            key={c}
            label={
              c === "confirmed"
                ? "Actual amount paid"
                : c === "estimated"
                  ? "Estimated value"
                  : "Unknown cost"
            }
            disabled={busy || confirmation === c}
            onPress={() => setConfirmation(c)}
          />
        ))}
      </View>
      <Field
        label="Purchase currency"
        value={currency}
        autoCapitalize="characters"
        maxLength={3}
        onChangeText={setCurrency}
        editable={!busy}
      />
      {confirmation !== "unknown" && (
        <Field
          label={
            confirmation === "confirmed"
              ? "Actual amount paid"
              : "Estimated value amount"
          }
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          editable={!busy}
          placeholder="0.00"
        />
      )}
      <Text>
        Use a decimal point without grouping. Changing currency reinterprets
        these entered amounts; AURA does not convert them.
      </Text>
      <Text>Acquisition: {acquisition}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {ACQUISITION_TYPES.map((a) => (
          <Button
            key={a}
            label={`Acquisition ${a}`}
            disabled={busy || acquisition === a}
            onPress={() => {
              setAcquisition(a);
              if (a === "free" || a === "gift") {
                setAmount("0");
                setConfirmation("confirmed");
              }
            }}
          />
        ))}
      </View>
      <Field
        label="Purchase date (YYYY-MM-DD, optional)"
        value={date}
        onChangeText={setDate}
        editable={!busy}
      />
      <Field
        label="Retailer (optional)"
        value={retailer}
        onChangeText={setRetailer}
        editable={!busy}
        maxLength={160}
      />
      <Field
        label="Original retail price (optional)"
        value={retail}
        onChangeText={setRetail}
        keyboardType="decimal-pad"
        editable={!busy}
      />
      <Field
        label="Total refunded amount (optional)"
        value={refund}
        onChangeText={setRefund}
        keyboardType="decimal-pad"
        editable={!busy}
      />
      <Field
        label="Refund date (YYYY-MM-DD, optional)"
        value={refundDate}
        onChangeText={setRefundDate}
        editable={!busy}
      />
      <Button
        label={
          returned
            ? "Returned · tap to mark kept"
            : "Kept · tap to mark returned"
        }
        disabled={busy}
        onPress={() => setReturned(!returned)}
      />
      <Text>
        A return excludes this garment from current wardrobe value and new wear
        logging. Refunds revise its original purchase cost; they are not moved
        to the refund month.
      </Text>
      <Field
        label="Target cost per wear (optional)"
        value={target}
        onChangeText={setTarget}
        keyboardType="decimal-pad"
        editable={!busy}
      />
      <Field
        label="Private purchase notes (optional)"
        value={notes}
        onChangeText={setNotes}
        editable={!busy}
        multiline
        maxLength={1000}
      />
      {!!error && <Text>{error}</Text>}
      <Button
        label={busy ? "Saving purchase details…" : "Save purchase details"}
        disabled={busy}
        onPress={() => void save()}
      />
      <Button label="Cancel purchase edit" disabled={busy} onPress={onClose} />
      {record && (
        <Button
          label="Delete purchase record"
          disabled={busy}
          onPress={remove}
        />
      )}
    </View>
  );
}
