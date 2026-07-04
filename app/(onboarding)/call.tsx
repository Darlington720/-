import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { RTCView } from "react-native-webrtc";

import { useCall } from "@/hooks/useCall";
import { getMe } from "@/lib/api";
import { getSocket } from "@/lib/signaling";
import { colors, radii, spacing } from "@/lib/theme";

export default function UserCall() {
  const router = useRouter();
  const socket = useMemo(() => getSocket(), []);
  const [meId, setMeId] = useState<string>();
  const [language, setLanguage] = useState("en");
  const [requested, setRequested] = useState(false);
  const [statusText, setStatusText] = useState("Finding an available volunteer");
  const { localStream, remoteStream, startCall, endCall, calling, error } =
    useCall(meId);
  const hadCallActivityRef = React.useRef(false);

  const localUrl = useMemo(() => localStream?.toURL?.(), [localStream]);

  useEffect(() => {
    getMe()
      .then(({ me }) => {
        setMeId(me?.id);
        setLanguage(me?.language || "en");
      })
      .catch(() => setStatusText("We could not load your account"));
  }, []);

  useEffect(() => {
    const onReady = ({ targetId }: { targetId: string }) => {
      setStatusText("Volunteer found. Starting video…");
      startCall(targetId);
    };
    const onNone = () => {
      Alert.alert("No volunteers available", "Please try again in a moment.");
      router.replace("/(onboarding)/review");
    };
    const onDeclined = () => {
      Alert.alert("Still searching", "That volunteer could not answer. Please try again.");
      router.replace("/(onboarding)/review");
    };
    socket.on("call:ready", onReady);
    socket.on("call:none", onNone);
    socket.on("call:declined", onDeclined);
    return () => {
      socket.off("call:ready", onReady);
      socket.off("call:none", onNone);
      socket.off("call:declined", onDeclined);
    };
  }, [socket, startCall, router]);

  useEffect(() => {
    if (remoteStream) setStatusText("Connected to a volunteer");
  }, [remoteStream]);

  useEffect(() => {
    if (calling || remoteStream) hadCallActivityRef.current = true;
    if (hadCallActivityRef.current && !calling && !remoteStream) {
      router.replace("/(onboarding)/review");
    }
  }, [calling, remoteStream, router]);

  useEffect(() => {
    if (!requested && meId) {
      setRequested(true);
      socket.emit("call:request", { language });
    }
  }, [requested, meId, language, socket]);

  const finish = () => {
    endCall();
    router.replace("/(onboarding)/review");
  };

  return (
    <View style={styles.wrap}>
      {localUrl ? (
        <RTCView key={localUrl} streamURL={localUrl} style={styles.video} objectFit="cover" />
      ) : (
        <View style={[styles.video, styles.placeholder]}>
          <MaterialCommunityIcons name="camera-outline" size={42} color="#AAB4C5" />
          <Text style={styles.placeholderTitle}>Your camera starts when a volunteer answers</Text>
          <Text style={styles.placeholderText}>Keep this screen open while we connect you.</Text>
        </View>
      )}

      <View style={styles.topBar}>
        <View style={styles.liveDot} />
        <Text style={styles.privateLabel}>Private assistance call</Text>
      </View>

      <View style={styles.bottomBar} pointerEvents="box-none">
        <View style={styles.statusPanel} accessibilityLiveRegion="polite">
          <Text style={styles.status}>{error ? "Could not connect" : statusText}</Text>
          <Text style={styles.statusHint}>
            {error || (remoteStream ? "Tell the volunteer what you need help identifying." : "This can take a few moments.")}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="End call"
          onPress={finish}
          style={({ pressed }) => [styles.hangup, pressed && styles.hangupPressed]}
        >
          <MaterialCommunityIcons name="phone-hangup" size={30} color="#fff" />
        </Pressable>
        <Text style={styles.endLabel}>End call</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#080D17" },
  video: { flex: 1 },
  placeholder: { alignItems: "center", justifyContent: "center", padding: spacing(4), gap: spacing(1), backgroundColor: "#0D1422" },
  placeholderTitle: { color: "#F8FAFC", fontSize: 19, lineHeight: 25, fontWeight: "800", textAlign: "center", maxWidth: 330 },
  placeholderText: { color: "#AAB4C5", fontSize: 15, lineHeight: 21, textAlign: "center" },
  topBar: { position: "absolute", top: spacing(6), left: spacing(2), right: spacing(2), minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing(0.75), backgroundColor: "rgba(8,13,23,0.76)", borderRadius: 999 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  privateLabel: { color: "#fff", fontSize: 14, fontWeight: "700" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: spacing(3), alignItems: "center", gap: spacing(1), paddingHorizontal: spacing(2) },
  statusPanel: { width: "100%", maxWidth: 440, backgroundColor: "rgba(8,13,23,0.84)", borderRadius: radii.lg, padding: spacing(1.5), alignItems: "center", gap: 3 },
  status: { color: "#fff", fontSize: 17, lineHeight: 22, fontWeight: "800", textAlign: "center" },
  statusHint: { color: "#D1D7E3", fontSize: 13, lineHeight: 18, textAlign: "center" },
  hangup: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger, shadowColor: "#000", shadowOpacity: 0.35, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12 },
  hangupPressed: { transform: [{ scale: 0.94 }] },
  endLabel: { color: "#fff", fontSize: 13, fontWeight: "700", textShadowColor: "#000", textShadowRadius: 4 },
});
