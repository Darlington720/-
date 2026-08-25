import React from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import Screen from "@/components/Screen";
import { setAuthToken, setStoredAuthProfile } from "@/lib/api";
import { colors, radii, spacing } from "@/lib/theme";
import { clearGoogleSignIn } from "@/services/google-auth";

type Props = { homeRoute: "/(tabs)/index" | "/(helper)/home" };

export default function SettingsView({ homeRoute }: Props) {
  const router = useRouter();
  const logOut = async () => {
    await Promise.all([setAuthToken(null), setStoredAuthProfile(null), clearGoogleSignIn()]);
    router.replace("/");
  };

  return (
    <Screen safeAreaStyle={styles.safeArea} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View>
          <Text style={styles.eyebrow}>PREFERENCES</Text>
          <Text accessibilityRole="header" style={styles.title}>Settings</Text>
          <Text style={styles.subtitle}>Keep the app comfortable, clear, and ready for your next call.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Call preferences</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Language"
            accessibilityHint="Choose the language used to match calls"
            onPress={() => router.push(("/(onboarding)/language?next=" + encodeURIComponent(homeRoute)) as any)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowIcon}><MaterialCommunityIcons name="translate" size={24} color={colors.primary} /></View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Language</Text>
              <Text style={styles.rowSubtitle}>Change your call-matching language</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={25} color={colors.muted} />
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Help and safety</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => Alert.alert("Contact support", "Email support@trustedeyes.org for account, safety, or technical help.")}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowIcon}><MaterialCommunityIcons name="lifebuoy" size={24} color={colors.primary} /></View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Contact support</Text>
              <Text style={styles.rowSubtitle}>Account, safety, or technical help</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={25} color={colors.muted} />
          </Pressable>
          <View style={styles.divider} />
          <View style={styles.row} accessible accessibilityLabel="Privacy. Calls are private and are not recorded by Trusted Eyes.">
            <View style={styles.rowIcon}><MaterialCommunityIcons name="shield-lock-outline" size={24} color={colors.success} /></View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Privacy</Text>
              <Text style={styles.rowSubtitle}>Calls are private and not recorded</Text>
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log out"
          onPress={() => void logOut()}
          style={({ pressed }) => [styles.logout, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="logout" size={22} color={colors.danger} />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
        <Text style={styles.version}>Trusted Eyes · Version 1.0</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.canvas },
  screen: { backgroundColor: colors.canvas },
  content: { paddingVertical: spacing(2), paddingBottom: spacing(4), gap: spacing(3) },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: "900", letterSpacing: 1.2 },
  title: { color: colors.text, fontSize: 31, lineHeight: 38, fontWeight: "800", marginTop: 2 },
  subtitle: { color: colors.sub, fontSize: 15, lineHeight: 22, marginTop: 4 },
  section: { gap: spacing(1) },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: "800" },
  row: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: spacing(1.25), padding: spacing(1.5), backgroundColor: colors.bg, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line },
  rowIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: "800" },
  rowSubtitle: { color: colors.sub, fontSize: 13, lineHeight: 18 },
  divider: { height: 1, backgroundColor: colors.line, marginHorizontal: spacing(2) },
  logout: { minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing(1), backgroundColor: colors.dangerSoft, borderRadius: radii.lg },
  logoutText: { color: colors.danger, fontSize: 17, fontWeight: "800" },
  version: { color: colors.muted, fontSize: 12, textAlign: "center" },
  pressed: { opacity: 0.75 },
});
