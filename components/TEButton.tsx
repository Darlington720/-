import React from "react";
import {
  Pressable,
  Text,
  StyleSheet,
  View,
  ViewStyle,
  StyleProp,
  ActivityIndicator,
} from "react-native";
import { colors, radii, spacing } from "@/lib/theme";

type Props = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  description?: string; // Optional subtext shown under the title
  loading?: boolean;
  disabled?: boolean;
};
export default function TEButton({
  title,
  onPress,
  variant = "primary",
  style,
  accessibilityLabel,
  description,
  loading = false,
  disabled = false,
}: Props) {
  const bg =
    variant === "secondary"
      ? colors.card
      : variant === "danger"
      ? colors.danger
      : colors.primary;
  const fg = variant === "secondary" ? colors.text : "#fff";
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel || (description ? `${title}. ${description}` : title)
      }
      accessibilityHint={description}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          opacity: disabled || loading ? 0.6 : pressed ? 0.9 : 1,
        },
        style,
      ]}
    >
      <View accessible={false} accessibilityElementsHidden collapsable={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.rowCenter}>
        {loading ? (
          <ActivityIndicator
            color={variant === "secondary" ? colors.text : "#fff"}
            style={{ marginRight: 8 }}
          />
        ) : null}
        {description ? (
          <View style={styles.stack}>
            <Text style={[styles.txt, { color: fg }]}>{title}</Text>
            <Text
              style={[
                styles.desc,
                {
                  color: variant === "secondary" ? colors.sub : "#eef",
                  alignSelf: "center",
                },
              ]}
            >
              {description}
            </Text>
          </View>
        ) : (
          <Text style={[styles.txt, { color: fg }]}>{title}</Text>
        )}
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  btn: {
    minHeight: 58,
    paddingVertical: spacing(1.25),
    paddingHorizontal: spacing(2),
    borderRadius: radii.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  rowCenter: { flexDirection: "row", alignItems: "center" },
  stack: { gap: spacing(0.5) },
  txt: { fontSize: 18, lineHeight: 23, fontWeight: "700", textAlign: "center" },
  desc: { fontSize: 14, lineHeight: 19, fontWeight: "500", textAlign: "center" },
});
