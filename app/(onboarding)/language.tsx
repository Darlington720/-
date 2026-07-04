import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
import Screen from "@/components/Screen";
import { colors, radii, spacing } from "@/lib/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { updateMe } from "@/lib/api";

const LANGUAGES = [
  {
    label: "Luganda",
    code: "lg",
    description: "Most common in central Uganda.",
  },
  {
    label: "Lunyankole",
    code: "nyn",
    description: "Great for western districts.",
  },
  {
    label: "Kiswahili",
    code: "sw",
    description: "East African cross-border support.",
  },
  {
    label: "English",
    code: "en",
    description: "Pairs you with international helpers.",
    recommended: true,
  },
];

export default function ChooseLanguage() {
  const r = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const select = async (code: string) => {
    setError(null);
    setLoadingCode(code);
    try {
      await updateMe({ language: code });
      r.replace(((next as string) || "/(tabs)/index") as any);
    } catch (e: any) {
      setError(e?.message || "Failed to save language. Please try again.");
    }
    setLoadingCode(null);
  };

  return (
    <Screen
      safeAreaStyle={styles.safeArea}
      style={{ flex: 1, backgroundColor: "#f7f9ff" }}
    >
      <View style={styles.container}>
        <View style={styles.heroCard}>
          <Text style={styles.eyebrow}>Step 2 of 2</Text>
          <Text style={styles.title}>Choose your language</Text>
          <Text style={styles.sub}>
            We use this to match you with helpers who can communicate clearly.
            Pick the language you are most comfortable speaking.
          </Text>
        </View>

        <View style={styles.list}>
          {LANGUAGES.map((language) => {
            const busy = loadingCode === language.code;
            return (
              <Pressable
                key={language.code}
                style={[styles.langCard, busy && styles.langCardDisabled]}
                accessibilityRole="button"
                accessibilityLabel={`Select ${language.label}`}
                accessibilityHint={language.description}
                disabled={!!loadingCode && !busy}
                onPress={() => select(language.code)}
              >
                <View style={styles.langTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.langLabel}>{language.label}</Text>
                    <Text style={styles.langDescription}>
                      {language.description}
                    </Text>
                  </View>
                  {busy ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : language.recommended ? (
                    <View style={styles.recommendedPill}>
                      <Text style={styles.recommendedText}>Popular</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.langHelper}>
                  Tap to pair with helpers who speak {language.label}.
                </Text>
              </Pressable>
            );
          })}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: "#f7f9ff" },
  container: {
    flex: 1,
    gap: spacing(2),
    paddingVertical: spacing(2),
  },
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: spacing(2.5),
    shadowColor: colors.primary,
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  eyebrow: {
    color: "#cfdcff",
    textTransform: "uppercase",
    fontSize: 12,
    letterSpacing: 1,
    fontWeight: "700",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginTop: spacing(1),
  },
  sub: {
    fontSize: 15,
    color: "#eef4ff",
    marginTop: spacing(1),
    lineHeight: 22,
  },
  list: { gap: spacing(1.25) },
  langCard: {
    backgroundColor: colors.bg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing(1.5),
    gap: spacing(0.75),
    shadowColor: "#0b1021",
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 1,
  },
  langCardDisabled: { opacity: 0.7 },
  langTop: { flexDirection: "row", alignItems: "center", gap: spacing(1) },
  langLabel: { fontSize: 18, fontWeight: "600", color: colors.text },
  langDescription: { color: colors.sub, marginTop: spacing(0.25) },
  langHelper: { color: colors.sub, fontSize: 13 },
  recommendedPill: {
    backgroundColor: "#e8f0ff",
    paddingHorizontal: spacing(1),
    paddingVertical: spacing(0.25),
    borderRadius: 999,
  },
  recommendedText: { color: colors.primaryDark, fontSize: 12, fontWeight: "600" },
  error: {
    color: colors.danger,
    textAlign: "center",
    marginTop: spacing(1),
  },
});
