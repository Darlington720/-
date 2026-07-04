import React, { useEffect, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import Screen from "@/components/Screen";
import { getMe } from "@/lib/api";
import { colors, radii, spacing } from "@/lib/theme";

export default function UserHome() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");

  useEffect(() => {
    getMe()
      .then(({ me }) => setFirstName(String(me?.name || "").trim().split(/\s+/)[0] || ""))
      .catch(() => {});
  }, []);

  return (
    <Screen safeAreaStyle={styles.safeArea} style={styles.screen}>
      <StatusBar style="dark" backgroundColor={colors.canvas} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>TRUSTED EYES</Text>
            <Text accessibilityRole="header" style={styles.greeting}>
              {firstName ? "Hi, " + firstName : "How can we help?"}
            </Text>
          </View>
          <View style={styles.readyPill} accessibilityLabel="Volunteers are available">
            <View style={styles.readyDot} />
            <Text style={styles.readyText}>Helpers ready</Text>
          </View>
        </View>

        <View style={styles.callPanel}>
          <Text style={styles.callTitle}>Need a pair of eyes?</Text>
          <Text style={styles.callDescription}>
            Start a live video call and tell the volunteer what you need help seeing.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Call a volunteer"
            accessibilityHint="Starts a private video call and may ask for camera and microphone access"
            onPress={() => router.push("/(onboarding)/call")}
            style={({ pressed }) => [styles.callButton, pressed && styles.callButtonPressed]}
          >
            <View style={styles.callIcon}>
              <MaterialCommunityIcons name="video" size={38} color={colors.primary} />
            </View>
            <Text style={styles.callButtonText}>Call a volunteer</Text>
            <Text style={styles.callButtonHint}>Camera and microphone are used only during the call</Text>
          </Pressable>
        </View>

        <View style={styles.guidance}>
          <Text style={styles.sectionTitle}>A better call in three steps</Text>
          <View style={styles.stepsRow}>
            {[
              ["message-processing-outline", "Say what you need"],
              ["cellphone-screenshot", "Point the camera"],
              ["account-voice", "Follow the guidance"],
            ].map(([icon, label], index) => (
              <View key={label} style={styles.step}>
                <View style={styles.stepIcon}>
                  <MaterialCommunityIcons
                    name={icon as keyof typeof MaterialCommunityIcons.glyphMap}
                    size={24}
                    color={colors.primaryDark}
                  />
                </View>
                <Text style={styles.stepNumber}>{index + 1}</Text>
                <Text style={styles.stepText}>{label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.safetyNote}>
          <MaterialCommunityIcons name="shield-check-outline" size={25} color={colors.success} />
          <View style={styles.safetyCopy}>
            <Text style={styles.safetyTitle}>You stay in control</Text>
            <Text style={styles.safetyText}>End the call at any time. Calls are not recorded.</Text>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.canvas },
  screen: { backgroundColor: colors.canvas },
  content: { paddingVertical: spacing(2), paddingBottom: spacing(4), gap: spacing(3) },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing(1) },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: "900", letterSpacing: 1.2 },
  greeting: { color: colors.text, fontSize: 27, lineHeight: 34, fontWeight: "800", marginTop: 2 },
  readyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing(1.25),
    paddingVertical: spacing(0.75),
    borderRadius: 999,
    backgroundColor: colors.successSoft,
  },
  readyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  readyText: { color: colors.success, fontSize: 12, fontWeight: "800" },
  callPanel: {
    backgroundColor: colors.primaryDark,
    borderRadius: radii.xl,
    padding: spacing(2.5),
    gap: spacing(1),
  },
  callTitle: { color: colors.bg, fontSize: 29, lineHeight: 35, fontWeight: "800", letterSpacing: -0.5 },
  callDescription: { color: "#DCE6FF", fontSize: 16, lineHeight: 23, marginBottom: spacing(1) },
  callButton: {
    minHeight: 188,
    backgroundColor: colors.bg,
    borderRadius: radii.lg,
    padding: spacing(2),
    alignItems: "center",
    justifyContent: "center",
    gap: spacing(0.75),
  },
  callButtonPressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  callIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing(0.5),
  },
  callButtonText: { color: colors.primaryDark, fontSize: 24, lineHeight: 30, fontWeight: "900" },
  callButtonHint: { color: colors.sub, fontSize: 13, lineHeight: 18, textAlign: "center", maxWidth: 290 },
  guidance: { gap: spacing(1.5) },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "800" },
  stepsRow: { flexDirection: "row", gap: spacing(1) },
  step: { flex: 1, alignItems: "center", gap: 5 },
  stepIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumber: { color: colors.primary, fontSize: 11, fontWeight: "900" },
  stepText: { color: colors.sub, fontSize: 13, lineHeight: 17, fontWeight: "600", textAlign: "center" },
  safetyNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(1.25),
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing(1.5),
  },
  safetyCopy: { flex: 1, gap: 2 },
  safetyTitle: { color: colors.text, fontSize: 15, fontWeight: "800" },
  safetyText: { color: colors.sub, fontSize: 13, lineHeight: 18 },
});
