import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "@/components/Screen";
import TEButton from "@/components/TEButton";
import { colors, radii, spacing } from "@/lib/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { getMe } from "@/lib/api";
import { getSocket } from "@/lib/signaling";
import { MaterialCommunityIcons } from "@expo/vector-icons";

export default function RingScreen() {
  const r = useRouter();
  const { from } = useLocalSearchParams<{ from: string }>();
  const socket = getSocket();
  const [me, setMe] = useState<any>(null);
  const [accepting, setAccepting] = useState(false);
  const callerId = String(from || "");

  useEffect(() => {
    (async () => {
      try {
        const res = await getMe();
        setMe(res.me);
      } catch {}
    })();
  }, []);

  const onAccept = () => {
    if (!callerId) return;
    setAccepting(true);
    socket.emit("call:accept", { from: callerId });
    // Navigate to helper call UI; it will signal readiness to server
    r.replace(`/(helper)/call?from=${encodeURIComponent(callerId)}`);
    setAccepting(false);
  };
  const onDecline = () => {
    if (!callerId) return;
    socket.emit("call:decline", { from: callerId });
    r.back();
    setAccepting(false);
  };

  const helperName = useMemo(() => {
    const name = (me?.name || "").trim();
    return name ? name.split(/\s+/)[0] : "Volunteer";
  }, [me]);

  return (
    <Screen
      safeAreaStyle={styles.safeArea}
      style={{ flex: 1, backgroundColor: "#f7f9ff" }}
    >
      <View style={styles.wrap}>
        <View style={styles.heroCard}>
          <Text style={styles.eyebrow}>Incoming request</Text>
          <Text style={styles.title}>Someone needs your eyes</Text>
          <Text style={styles.sub}>
            {helperName}, a blind user is calling for live guidance. Please be
            in a quiet place before answering.
          </Text>
        </View>

        <View style={styles.callCard}>
          <View style={styles.avatarRing}>
            <View style={styles.avatarCore}>
              <MaterialCommunityIcons name="account" size={40} color={colors.primary} />
            </View>
          </View>
          <Text style={styles.callerLabel}>Blind user</Text>
          <Text style={styles.callerHint}>Waiting for a helper</Text>
        </View>

        <View style={styles.ctaRow}>
          <TEButton
            title="Decline"
            variant="secondary"
            onPress={onDecline}
            style={styles.cta}
            accessibilityLabel="Decline the call"
          />
          <TEButton
            title="Accept"
            onPress={onAccept}
            loading={accepting}
            style={[styles.cta, styles.acceptBtn]}
            accessibilityLabel="Accept the call"
          />
        </View>
        <Text style={styles.hint}>
          By answering, you agree to describe what you see and keep any shared
          information private.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: "#f7f9ff" },
  wrap: { flex: 1, gap: spacing(2), paddingVertical: spacing(2) },
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: spacing(2.5),
    shadowColor: colors.primary,
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    gap: spacing(1),
  },
  eyebrow: {
    color: "#cfe0ff",
    textTransform: "uppercase",
    fontSize: 12,
    letterSpacing: 1,
    fontWeight: "700",
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#fff",
  },
  sub: { color: "#eef4ff", lineHeight: 22 },
  callCard: {
    backgroundColor: colors.bg,
    borderRadius: radii.lg,
    paddingVertical: spacing(3),
    alignItems: "center",
    gap: spacing(1),
    borderWidth: 1,
    borderColor: colors.line,
  },
  avatarRing: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarCore: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  callerLabel: { fontSize: 20, fontWeight: "600", color: colors.text },
  callerHint: { color: colors.sub },
  ctaRow: { flexDirection: "row", gap: spacing(1) },
  cta: { flex: 1 },
  acceptBtn: { backgroundColor: colors.success },
  hint: { color: colors.sub, textAlign: "center", paddingHorizontal: spacing(2) },
});
