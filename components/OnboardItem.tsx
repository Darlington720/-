import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, spacing, radii } from "@/lib/theme";

type Props = {
  icon: string; // simple, cross‑platform emoji icon
  title: string;
  subtitle?: string;
};

export default function OnboardItem({ icon, title, subtitle }: Props) {
  return (
    <View style={styles.row} accessibilityRole="text">
      <View style={styles.iconWrap} accessibilityElementsHidden>
        <Text style={styles.icon}>{icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(1.5),
    paddingVertical: spacing(1.25),
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 20 },
  title: { fontSize: 16, fontWeight: "700", color: colors.text },
  sub: { fontSize: 14, color: colors.sub, marginTop: 2 },
});
