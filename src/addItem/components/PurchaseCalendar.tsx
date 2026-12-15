import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "../../hooks/useAppTheme";
import { toDayKey } from "../../utils/date";

export function purchaseMonth(year: number, month: number) {
  const offset = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: offset + count }, (_, i) => i < offset ? null : new Date(year, month, i - offset + 1));
}

export function PurchaseCalendar({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const { colors } = useAppTheme();
  const today = new Date();
  const [cursor, setCursor] = useState(() => {
    const initial = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + "T12:00:00") : today;
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const month = cursor.getMonth(), year = cursor.getFullYear();
  const move = (offset: number) => setCursor(new Date(year, month + offset, 1));
  const canAdvance = new Date(year, month + 1, 1) <= today;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable accessibilityLabel="Previous month" accessibilityRole="button" style={{padding: 12}} onPress={() => move(-1)}>
          <Ionicons name="chevron-back" color={colors.text} size={18} />
        </Pressable>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</Text>
        <Pressable accessibilityLabel="Next month" accessibilityRole="button" disabled={!canAdvance} style={{padding: 12, opacity: canAdvance ? 1 : 0.3}} onPress={() => move(1)}>
          <Ionicons name="chevron-forward" color={colors.text} size={18} />
        </Pressable>
      </View>
      <View style={{flexDirection: "row", flexWrap: "wrap"}}>
        {["Su","Mo","Tu","We","Th","Fr","Sa"].map(day => (
          <Text key={day} style={{width: "14.28%", color: colors.textMuted, textAlign: "center"}}>{day}</Text>
        ))}
        {purchaseMonth(year, month).map((day, i) => {
          if (!day) return <View key={i} style={{ width: "14.28%" }} />;
          const key = toDayKey(day), selected = key === value;
          return (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={key} accessibilityState={{selected, disabled: day > today}}
              disabled={day > today} onPress={() => onChange(key)}
              style={{width: "14.28%", minHeight: 44, justifyContent: "center", alignItems: "center", opacity: day > today ? 0.35 : 1,
                borderRadius: 16, backgroundColor: selected ? colors.purpleSurface : "transparent"}}>
              <Text style={{color: selected ? colors.ctaCream : colors.text}}>{day.getDate()}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
