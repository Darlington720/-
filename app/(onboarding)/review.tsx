import React from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Screen from "@/components/Screen";
import { colors, radii, spacing } from "@/lib/theme";

export default function ReviewCall() {
  const router = useRouter();
  const done = () => router.replace("/(tabs)");

  return (
    <Screen safeAreaStyle={styles.safeArea} style={styles.screen}>
      <View style={styles.wrap}>
        <View style={styles.iconWrap}>
          <MaterialCommunityIcons name="check" size={42} color={colors.success} />
        </View>
        <View style={styles.headingGroup}>
          <Text style={styles.eyebrow}>CALL ENDED</Text>
          <Text accessibilityRole="header" style={styles.heading}>Did you get the help you needed?</Text>
          <Text style={styles.sub}>Your answer helps us improve volunteer matching and call quality.</Text>
        </View>

        <View style={styles.options}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Yes, the call was helpful"
            onPress={done}
            style={({ pressed }) => [styles.option, styles.optionPositive, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="thumb-up-outline" size={30} color={colors.bg} />
            <View style={styles.optionCopy}>
              <Text style={[styles.optionTitle, styles.optionTitlePositive]}>Yes, it was helpful</Text>
              <Text style={styles.optionSubPositive}>I got the information I needed</Text>
            </View>
            <MaterialCommunityIcons name="arrow-right" size={24} color={colors.bg} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="No, something went wrong"
            onPress={done}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="alert-circle-outline" size={30} color={colors.danger} />
            <View style={styles.optionCopy}>
              <Text style={styles.optionTitle}>Something went wrong</Text>
              <Text style={styles.optionSub}>Report a call or technical problem</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={24} color={colors.muted} />
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" onPress={done} style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
          <Text style={styles.skipText}>Skip for now</Text>
        </Pressable>
        <View style={styles.privacyRow}>
          <MaterialCommunityIcons name="shield-check-outline" size={19} color={colors.success} />
          <Text style={styles.privacyText}>Feedback is private and helps keep the community safe.</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.canvas },
  screen: { backgroundColor: colors.canvas },
  wrap: { flex: 1, justifyContent: "center", gap: spacing(2.5), paddingVertical: spacing(3) },
  iconWrap: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  headingGroup: { alignItems: "center", gap: spacing(0.75) },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: "900", letterSpacing: 1.2 },
  heading: { color: colors.text, fontSize: 29, lineHeight: 36, fontWeight: "800", letterSpacing: -0.5, textAlign: "center" },
  sub: { color: colors.sub, fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 420 },
  options: { gap: spacing(1.25) },
  option: { minHeight: 84, flexDirection: "row", alignItems: "center", gap: spacing(1.25), padding: spacing(1.5), borderRadius: radii.lg, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
  optionPositive: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionCopy: { flex: 1, gap: 2 },
  optionTitle: { color: colors.text, fontSize: 16, fontWeight: "800" },
  optionTitlePositive: { color: colors.bg },
  optionSub: { color: colors.sub, fontSize: 13, lineHeight: 18 },
  optionSubPositive: { color: "#E1E9FF", fontSize: 13, lineHeight: 18 },
  skip: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  skipText: { color: colors.primary, fontSize: 16, fontWeight: "800" },
  privacyRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing(0.75) },
  privacyText: { color: colors.muted, fontSize: 12, lineHeight: 17, textAlign: "center" },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
});
