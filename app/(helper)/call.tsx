import React, { useMemo, useState, useEffect } from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { RTCView } from "react-native-webrtc";
import Screen from "@/components/Screen";
import { useCall } from "@/hooks/useCall";
import { colors, radii, spacing } from "@/lib/theme";
import { getMe } from "@/lib/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import { getSocket } from "@/lib/signaling";

export default function HelperCall() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const r = useRouter();
  const socket = getSocket();
  const [meId, setMeId] = useState<string | undefined>(undefined);
  const { remoteStream, endCall, calling, connected } = useCall(meId);

  useEffect(() => {
    (async () => {
      const res = await getMe().catch(() => ({ me: null }));
      setMeId(res?.me?.id);
    })();
  }, []);

  // Let server know helper's call UI is mounted; caller can now send offer
  useEffect(() => {
    const callerId = (from as string) || "";
    if (!callerId) return;
    socket.emit("call:helper-ready", { from: callerId });
  }, [socket, from]);

  const remoteUrl = useMemo(() => {
    // @ts-ignore
    return remoteStream?.toURL?.();
  }, [remoteStream]);

  // Navigate back to helper home when call ends (locally or remotely)
  const hadActivityRef = React.useRef(false);
  useEffect(() => {
    if (calling || remoteStream) hadActivityRef.current = true;
    if (hadActivityRef.current && !calling && !remoteStream) {
      r.replace("/(helper)/home");
    }
  }, [calling, remoteStream, r]);

  const callerLabel = useMemo(() => {
    if (!from) return "Unknown caller";
    const trimmed = String(from).trim();
    if (trimmed.length <= 10) return trimmed;
    return `${trimmed.slice(0, 4)}…${trimmed.slice(-3)}`;
  }, [from]);

  const statusPill = useMemo(() => {
    if (remoteStream) return "Live session";
    if (calling) return "Connecting";
    return "Standby";
  }, [remoteStream, calling]);

  const headerTitle = useMemo(() => {
    if (remoteStream) return "You’re live with the caller";
    if (calling) return "Connecting you with a caller";
    return "Stay ready to assist";
  }, [remoteStream, calling]);

  const headerSubtitle = useMemo(() => {
    if (remoteStream)
      return "Describe every detail slowly so the blind user can follow along.";
    if (calling)
      return "Keep your device steady — we’re preparing the live video.";
    return "We’ll alert you the moment someone needs your help.";
  }, [remoteStream, calling]);

  const sessionStatus = useMemo(() => {
    if (remoteStream) return "Live video";
    if (calling) return "Awaiting video";
    return "No video yet";
  }, [remoteStream, calling]);

  const connectionStatus = connected ? "Secure" : "Negotiating";

  return (
    <Screen safeAreaStyle={styles.safeArea} style={styles.screen}>
      <View style={styles.wrap}>
        <View style={styles.header}>
          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>{statusPill}</Text>
          </View>
          <Text style={styles.title}>{headerTitle}</Text>
          <Text style={styles.subtitle}>{headerSubtitle}</Text>
        </View>

        <View style={styles.videoCard}>
          {remoteUrl ? (
            <RTCView
              key={remoteUrl || "remote"}
              streamURL={remoteUrl}
              style={styles.remoteVideo}
              objectFit="cover"
            />
          ) : (
            <View style={styles.remotePlaceholder}>
              <View style={styles.cameraIcon}>
                <Text style={styles.cameraIconText}>●</Text>
              </View>
              <Text style={styles.placeholderTitle}>Waiting for video feed</Text>
              <Text style={styles.placeholderSubtitle}>
                The caller will share their camera once they are ready.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.detailsCard}>
          <Text style={styles.detailsTitle}>Call details</Text>
          <View style={styles.detailsRow}>
            <Text style={styles.detailLabel}>Caller ID</Text>
            <Text style={styles.detailValue}>{callerLabel}</Text>
          </View>
          <View style={styles.detailsRow}>
            <Text style={styles.detailLabel}>Session</Text>
            <Text style={styles.detailValue}>{sessionStatus}</Text>
          </View>
          <View style={[styles.detailsRow, styles.detailsRowLast]}>
            <Text style={styles.detailLabel}>Connection</Text>
            <Text style={styles.detailValue}>{connectionStatus}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            endCall();
            r.replace("/(helper)/home");
          }}
          style={styles.hangup}
          accessibilityLabel="End call"
        >
          <Text style={styles.hangupText}>End call</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.canvas },
  screen: { backgroundColor: colors.canvas },
  wrap: {
    flex: 1,
    gap: spacing(2),
    paddingVertical: spacing(2),
  },
  header: { alignItems: "center", gap: spacing(1) },
  statusPill: {
    backgroundColor: colors.card,
    paddingHorizontal: spacing(1.5),
    paddingVertical: spacing(0.5),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
  },
  statusPillText: { color: colors.sub, fontWeight: "600" },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  subtitle: {
    textAlign: "center",
    color: colors.sub,
    fontSize: 16,
    lineHeight: 22,
    paddingHorizontal: spacing(2),
  },
  videoCard: {
    flex: 1,
    borderRadius: radii.lg,
    overflow: "hidden",
    backgroundColor: "#000814",
    borderWidth: 1,
    borderColor: "#09112c",
    shadowColor: "#0b1021",
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  remoteVideo: { flex: 1 },
  remotePlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing(3),
    gap: spacing(1),
  },
  placeholderTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  placeholderSubtitle: {
    color: "#B9C3D5",
    textAlign: "center",
    lineHeight: 20,
  },
  cameraIcon: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center", backgroundColor: "#17253D" },
  cameraIconText: { color: colors.success, fontSize: 24 },
  detailsCard: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: spacing(2),
    borderWidth: 1,
    borderColor: colors.line,
    gap: spacing(1.5),
  },
  detailsTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  detailsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing(0.5),
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  detailsRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  detailLabel: { color: colors.sub },
  detailValue: { color: colors.text, fontWeight: "600" },
  hangup: {
    alignSelf: "stretch",
    backgroundColor: colors.danger,
    paddingVertical: spacing(1.25),
    borderRadius: radii.lg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing(1),
  },
  hangupText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
