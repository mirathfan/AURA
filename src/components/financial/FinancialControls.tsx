import React from "react";
import {
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import AuraPressable from "../aura/AuraPressable";
import AuraGlassCard from "../aura/AuraGlassCard";
import {
  auraButtonStyle,
  auraButtonTextStyle,
  auraTypography,
} from "../ui/auraStylePrimitives";
import { useAppTheme } from "../../hooks/useAppTheme";
export function FinancialText({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <Text
      style={[auraTypography.bodySecondary, { color: colors.textSecondary }]}
    >
      {children}
    </Text>
  );
}
export function FinancialCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <AuraGlassCard contentStyle={styles.card}>
      <Text style={[auraTypography.sectionTitle, { color: colors.text }]}>
        {title}
      </Text>
      {children}
    </AuraGlassCard>
  );
}
export function FinancialButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <AuraPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        auraButtonStyle(colors, "secondary"),
        styles.button,
        { opacity: disabled ? 0.5 : 1 },
      ]}
    >
      <Text style={auraButtonTextStyle(colors, "secondary")}>{label}</Text>
    </AuraPressable>
  );
}
export function FinancialField({
  label,
  ...props
}: TextInputProps & { label: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: 6 }}>
      <FinancialText>{label}</FinancialText>
      <TextInput
        clearButtonMode="while-editing"
        returnKeyType="done"
        onSubmitEditing={() => { if (!props.multiline) Keyboard.dismiss(); }}
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            color: colors.text,
            borderColor: colors.textMuted,
            backgroundColor: colors.surface,
          },
          props.style,
        ]}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  card: { padding: 18, gap: 12 },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignSelf: "flex-start",
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
  },
});
