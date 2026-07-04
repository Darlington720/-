import React, { useEffect, useMemo, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import Screen from "@/components/Screen";
import { getMe } from "@/lib/api";
import { getSocket, setPresenceOnline } from "@/lib/signaling";
import { colors, radii, spacing } from "@/lib/theme";

export default function HelperHome() {
  const router = useRouter();
  const socket = useMemo(() => getSocket(), []);
  const [me, setMe] = useState<any>(null);
  const [online, setOnline] = useState(socket.connected);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMe()
      .then(({ me: profile }) => {
        setMe(profile);
        if (profile?.id) {
          setPresenceOnline({ userId: profile.id, role: "HELPER", language: profile.language });
        }
      })
      .catch((err) => setError(err?.message || "We could not load your profile."));
  }, []);

  useEffect(() => {
    const handleConnect = () => {
      setOnline(true);
      if (me?.id) setPresenceOnline({ userId: me.id, role: "HELPER", language: me.language });
    };
    const handleDisconnect = () => setOnline(false);
    const handleRing = ({ from }: { from: string }) => {
      router.push(("/(helper)/ring?from=" + encodeURIComponent(from)) as any);
    };
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("call:ring", handleRing);
    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("call:ring", handleRing);
    };
  }, [socket, router, me]);

  const firstName = String(me?.name || "Volunteer").trim().split(/\s+/)[0];
  const language = ({ en: "English", lg: "Luganda", nyn: "Lunyankole", sw: "Kiswahili" } as Record<string, string>)[me?.language] || "your language";

  return (
    <Screen safeAreaStyle={styles.safeArea} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>VOLUNTEER HOME</Text>
            <Text accessibilityRole="header" style={styles.title}>Hi, {firstName}</Text>
          </View>
          <View style={[styles.statusPill, !online && styles.statusPillOffline]}>
            <View style={[styles.statusDot, !online && styles.statusDotOffline]} />
            <Text style={[styles.statusText, !online && styles.statusTextOffline]}>
              {online ? "On duty" : "Reconnecting"}
            </Text>
          </View>
        </View>

        <View style={styles.waitingPanel}>
          <View style={styles.pulseOuter}>
            <View style={styles.pulseInner}>
              <MaterialCommunityIcons name="ear-hearing" size={42} color={colors.bg} />
            </View>
          </View>
          <Text style={styles.waitingTitle}>{online ? "Listening for requests" : "Restoring your connection"}</Text>
          <Text style={styles.waitingCopy}>
            {online
              ? "Keep the app open. An incoming request will appear here with accept and decline controls."
              : "We will put you back on duty automatically when the connection returns."}
          </Text>
          <View style={styles.languagePill}>
            <MaterialCommunityIcons name="translate" size={18} color={colors.primaryDark} />
            <Text style={styles.languageText}>Matching calls in {language}</Text>
          </View>
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <View style={styles.guide}>
          <Text style={styles.guideTitle}>When a call arrives</Text>
          {[
            ["1", "Find a quiet place before accepting."],
            ["2", "Ask what the caller wants to identify."],
            ["3", "Describe clearly; never guess or make safety decisions for them."],
          ].map(([number, copy]) => (
            <View key={number} style={styles.guideRow}>
              <View style={styles.guideNumber}><Text style={styles.guideNumberText}>{number}</Text></View>
              <Text style={styles.guideCopy}>{copy}</Text>
            </View>
          ))}
        </View>

        <View style={styles.privacyNote}>
          <MaterialCommunityIcons name="shield-account-outline" size={24} color={colors.success} />
          <Text style={styles.privacyText}>Respect privacy. Do not record, screenshot, or request personal information.</Text>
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
  title: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: "800", marginTop: 2 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.successSoft },
  statusPillOffline: { backgroundColor: colors.dangerSoft },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  statusDotOffline: { backgroundColor: colors.danger },
  statusText: { color: colors.success, fontSize: 12, fontWeight: "800" },
  statusTextOffline: { color: colors.danger },
  waitingPanel: { alignItems: "center", backgroundColor: colors.primaryDark, borderRadius: radii.xl, padding: spacing(3), gap: spacing(1) },
  pulseOuter: { width: 116, height: 116, borderRadius: 58, backgroundColor: "rgba(255,255,255,0.10)", alignItems: "center", justifyContent: "center", marginBottom: spacing(1) },
  pulseInner: { width: 78, height: 78, borderRadius: 39, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  waitingTitle: { color: colors.bg, fontSize: 25, lineHeight: 31, fontWeight: "800", textAlign: "center" },
  waitingCopy: { color: "#DCE6FF", fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 380 },
  languagePill: { flexDirection: "row", gap: 7, alignItems: "center", backgroundColor: colors.bg, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, marginTop: spacing(1) },
  languageText: { color: colors.primaryDark, fontSize: 13, fontWeight: "800" },
  error: { color: colors.danger, textAlign: "center", fontWeight: "700" },
  guide: { gap: spacing(1.25) },
  guideTitle: { color: colors.text, fontSize: 18, fontWeight: "800" },
  guideRow: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: spacing(1.25), backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: radii.md, padding: spacing(1.25) },
  guideNumber: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  guideNumberText: { color: colors.primaryDark, fontWeight: "900" },
  guideCopy: { flex: 1, color: colors.sub, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  privacyNote: { flexDirection: "row", alignItems: "center", gap: spacing(1), paddingHorizontal: spacing(1) },
  privacyText: { flex: 1, color: colors.sub, fontSize: 13, lineHeight: 18 },
});
