import React from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import Screen from "@/components/Screen";
import { colors, radii, spacing } from "@/lib/theme";

type RoleCardProps = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  description: string;
  emphasized?: boolean;
  onPress: () => void;
};

function RoleCard({ icon, title, description, emphasized, onPress }: RoleCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={onPress}
      style={({ pressed }) => [
        styles.roleCard,
        emphasized && styles.roleCardPrimary,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.roleIcon, emphasized && styles.roleIconPrimary]}>
        <MaterialCommunityIcons
          name={icon}
          size={30}
          color={emphasized ? colors.bg : colors.primary}
        />
      </View>
      <View style={styles.roleCopy}>
        <Text style={[styles.roleTitle, emphasized && styles.roleTitlePrimary]}>{title}</Text>
        <Text style={[styles.roleDescription, emphasized && styles.roleDescriptionPrimary]}>
          {description}
        </Text>
      </View>
      <MaterialCommunityIcons
        name="arrow-right"
        size={24}
        color={emphasized ? colors.bg : colors.primary}
      />
    </Pressable>
  );
}

export default function Join() {
  const router = useRouter();

  return (
    <Screen safeAreaStyle={styles.safeArea} style={styles.screen}>
      <StatusBar style="dark" backgroundColor={colors.canvas} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandRow}>
          <View style={styles.logoMark}>
            <MaterialCommunityIcons name="eye" size={26} color={colors.bg} />
          </View>
          <Text style={styles.brand}>Trusted Eyes</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.connectionVisual} accessible={false}>
            <View style={styles.personCircle}>
              <MaterialCommunityIcons name="account" size={42} color={colors.primaryDark} />
            </View>
            <View style={styles.connectionLine}>
              <View style={styles.connectionDot} />
            </View>
            <View style={[styles.personCircle, styles.personCircleDark]}>
              <MaterialCommunityIcons name="hand-wave" size={38} color={colors.bg} />
            </View>
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            Visual help from a real person, when you need it.
          </Text>
          <Text style={styles.subtitle}>
            Start a private video call with a trusted volunteer, or lend your sight to someone nearby.
          </Text>
        </View>

        <View style={styles.roleSection}>
          <Text style={styles.sectionLabel}>How would you like to use Trusted Eyes?</Text>
          <RoleCard
            icon="video-outline"
            title="I need visual assistance"
            description="Connect with a volunteer for live guidance."
            emphasized
            onPress={() => router.push("/(onboarding)/register?role=USER")}
          />
          <RoleCard
            icon="heart-outline"
            title="I want to volunteer"
            description="Answer calls and describe what you see."
            onPress={() => router.push("/(onboarding)/register?role=HELPER")}
          />
        </View>

        <Pressable
          accessibilityRole="link"
          onPress={() => router.push("/(onboarding)/login")}
          style={({ pressed }) => [styles.signIn, pressed && styles.pressed]}
        >
          <Text style={styles.signInText}>Already have an account? </Text>
          <Text style={styles.signInLink}>Log in</Text>
        </Pressable>

        <View style={styles.trustRow}>
          <MaterialCommunityIcons name="shield-check-outline" size={20} color={colors.success} />
          <Text style={styles.trustText}>Private calls · Trusted community · No cost</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.canvas },
  screen: { backgroundColor: colors.canvas },
  content: { paddingTop: spacing(2), paddingBottom: spacing(4), gap: spacing(3) },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing(1.25) },
  logoMark: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: { color: colors.text, fontSize: 19, fontWeight: "800", letterSpacing: -0.2 },
  hero: { gap: spacing(1.5) },
  connectionVisual: { flexDirection: "row", alignItems: "center", marginVertical: spacing(1) },
  personCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "#C5D4FA",
    alignItems: "center",
    justifyContent: "center",
  },
  personCircleDark: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  connectionLine: { flex: 1, height: 3, backgroundColor: "#B9C9ED", justifyContent: "center" },
  connectionDot: {
    alignSelf: "center",
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.canvas,
  },
  title: { color: colors.text, fontSize: 34, lineHeight: 40, fontWeight: "800", letterSpacing: -0.8 },
  subtitle: { color: colors.sub, fontSize: 17, lineHeight: 25 },
  roleSection: { gap: spacing(1.25) },
  sectionLabel: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: "700" },
  roleCard: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(1.5),
    padding: spacing(1.5),
    borderRadius: radii.lg,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  roleCardPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  roleIconPrimary: { backgroundColor: "rgba(255,255,255,0.16)" },
  roleCopy: { flex: 1, gap: 3 },
  roleTitle: { color: colors.text, fontSize: 17, lineHeight: 22, fontWeight: "800" },
  roleTitlePrimary: { color: colors.bg },
  roleDescription: { color: colors.sub, fontSize: 14, lineHeight: 19 },
  roleDescriptionPrimary: { color: "#E5ECFF" },
  signIn: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  signInText: { color: colors.sub, fontSize: 16 },
  signInLink: { color: colors.primary, fontSize: 16, fontWeight: "800" },
  trustRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing(0.75) },
  trustText: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
});
