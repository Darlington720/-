import React, { useEffect, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CameraView } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import { RenderModeType, RtcSurfaceView, RtcTextureView, VideoSourceType } from "react-native-agora";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { AppScreen, Button, Card, Field, IconName, Pill, ProgressSteps, ScreenHeader, Section, StatusBanner } from "@/components/design-system";
import { useExperience } from "@/context/ExperienceContext";
import { useCallPermissions } from "@/hooks/use-call-permissions";
import { useAgoraCall } from "@/hooks/use-agora-call";
import { useIncomingCallRingtone } from "@/hooks/use-incoming-call-ringtone";
import { AssistanceCallStatus, CALL_STATUS_LABELS, useSpokenCallStatus } from "@/hooks/use-spoken-call-status";
import { radii, spacing, type } from "@/lib/theme";
import { VOLUNTEER_INCOMING_CALL_COPY } from "@/services/assistance-copy";
import { languageNameFromCode } from "@/services/languages";
import { dismissAssistanceNotifications } from "@/services/call-notifications";
import { cancelNativeIncomingCall } from "@/services/native-call-notifications";
import {
  acceptAssistanceRequest,
  cancelAssistanceRequest,
  declineAssistanceRequest,
  endAssistanceCall,
  getAssistanceRequest,
  isApiError,
  startAssistanceRequest,
  type AssistanceRequest,
} from "@/lib/api";

const requestTypes: [IconName, string, string][] = [
  ["text-recognition", "Read text", "Labels, signs, letters"],
  ["magnify-scan", "Identify something", "Objects, colours, products"],
  ["map-marker-path", "Find or navigate", "Entrances, rooms, landmarks"],
  ["dots-horizontal-circle-outline", "Something else", "Describe it in your own words"],
];

const LocalAgoraVideo = React.memo(function LocalAgoraVideo({ sessionKey }: { sessionKey: string }) {
  const canvas = {
    uid: 0,
    sourceType: VideoSourceType.VideoSourceCamera,
    renderMode: RenderModeType.RenderModeHidden,
  };

  // Agora documents RtcSurfaceView as the cross-platform local renderer.
  // The component is mounted only after startPreview has initialized below.
  return <RtcSurfaceView
    key={sessionKey}
    accessible={false}
    style={StyleSheet.absoluteFill}
    canvas={canvas}
    zOrderOnTop={false}
    zOrderMediaOverlay
  />;
});

const RemoteAgoraVideo = React.memo(function RemoteAgoraVideo({ uid }: { uid: number }) {
  const canvas = {
    uid,
    sourceType: VideoSourceType.VideoSourceRemote,
    renderMode: RenderModeType.RenderModeHidden,
  };

  // SurfaceView owns a nested Android view. TextureView is a leaf native view,
  // which avoids Fabric trying to attach that child twice during the placeholder
  // to remote-video transition. iOS does not support RtcTextureView.
  if (Platform.OS === "android") {
    return <RtcTextureView accessible={false} style={StyleSheet.absoluteFill} canvas={canvas} />;
  }

  return <RtcSurfaceView accessible={false} style={StyleSheet.absoluteFill} canvas={canvas} />;
});

export function RequestPreparationScreen() {
  const router = useRouter();
  const { colors, language } = useExperience();
  const [type, setType] = useState("Read text");
  return <AppScreen bottom={<Button label="Continue request" size="large" trailingIcon="arrow-right" onPress={() => router.push("/demo/request-details" as never)} />}>
    <ScreenHeader eyebrow="Volunteer assistance" title="What do you need help with?" subtitle="This summary helps the right volunteer answer quickly." />
    <ProgressSteps current={1} total={3} />
    <StatusBanner icon="translate" title={`Preferred language: ${language}`} message="Automatic translation is available if a same-language volunteer is unavailable." action={{ label: "Change", onPress: () => router.push("/demo/language-settings" as never) }} />
    <View accessibilityRole="radiogroup" style={styles.typeGrid}>{requestTypes.map(([icon,label,note]) => { const selected = type === label; return <Pressable accessible key={label} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${label}. ${note}`} onPress={() => setType(label)} style={({ pressed }) => [styles.typeCard, { backgroundColor: selected ? colors.primary : colors.surface, borderColor: selected ? colors.primary : colors.line, opacity: pressed ? .82 : 1 }]}><MaterialCommunityIcons accessible={false} name={icon} size={30} color={selected ? colors.onPrimary : colors.primary} /><Text style={[styles.typeTitle, { color: selected ? colors.onPrimary : colors.text }]}>{label}</Text><Text style={[styles.typeNote, { color: selected ? colors.onPrimary : colors.muted }]}>{note}</Text></Pressable>; })}</View>
    <Card tone="soft"><View style={styles.inline}><MaterialCommunityIcons name="camera-rear" size={24} color={colors.primary} /><Text style={[styles.copy, { color: colors.sub, flex: 1 }]}>Your rear camera starts only after you accept the matched volunteer.</Text></View></Card>
  </AppScreen>;
}

export function RequestDetailsScreen() {
  const router = useRouter();
  const { colors } = useExperience();
  const [recording, setRecording] = useState(false);
  return <AppScreen bottom={<Button label="Review request" size="large" onPress={() => router.push("/demo/request-review" as never)} />}>
    <ScreenHeader title="Tell the volunteer what you need" subtitle="A short description lets them begin helping as soon as the call connects." />
    <ProgressSteps current={2} total={3} />
    <Pressable accessible accessibilityRole="button" accessibilityLabel={recording ? "Stop voice description" : "Record voice description"} onPress={() => setRecording(!recording)} style={[styles.record, { backgroundColor: recording ? colors.accent : colors.primary }]}><MaterialCommunityIcons accessible={false} name={recording ? "stop" : "microphone-outline"} size={40} color={colors.onPrimary} /><Text style={[styles.recordTitle, { color: colors.onPrimary }]}>{recording ? "Recording… tap to stop" : "Describe it by voice"}</Text><Text style={[styles.recordHint, { color: colors.onPrimary }]}>{recording ? "0:08 · Audio is shared only with the matched volunteer" : "Usually faster than typing"}</Text></Pressable>
    <Field label="Or type a short description" defaultValue="Please help me read the dosage and expiry date on a medicine bottle." multiline />
    <Section title="Before the call"><Card tone="warning"><View style={styles.inline}><MaterialCommunityIcons name="shield-alert-outline" size={24} color={colors.warning} /><Text style={[styles.copy, { color: colors.text, flex: 1 }]}>For medicine, money, road crossings, or emergencies, volunteers can describe but cannot make decisions for you.</Text></View></Card></Section>
  </AppScreen>;
}

export function RequestReviewScreen() {
  const router = useRouter();
  const { colors, language, offline } = useExperience();
  return <AppScreen bottom={<Button label="Find a volunteer" size="large" icon="account-search-outline" disabled={offline} onPress={() => router.push("/demo/blind-call" as never)} />}>
    <ScreenHeader title="Ready to request help?" subtitle="Check the details before we notify available volunteers." />
    <ProgressSteps current={3} total={3} />
    {offline ? <StatusBanner tone="danger" title="No internet connection" message="Volunteer calls need a connection. Try AI offline history or contact a trusted person." action={{ label: "Retry", onPress: () => {} }} /> : null}
    <Card tone="primary"><Pill label="Read text" icon="text-recognition" tone="accent" /><Text style={[styles.reviewTitle, { color: colors.onPrimary }]}>Medicine bottle label</Text><Text style={[styles.reviewCopy, { color: colors.onPrimary }]}>“Please help me read the dosage and expiry date on a medicine bottle.”</Text></Card>
    <Card><ReviewRow icon="translate" label="Call language" value={language} /><ReviewRow icon="translate-variant" label="Auto-translation" value="Allowed" /><ReviewRow icon="camera-rear" label="Camera" value="Rear camera" /><ReviewRow icon="shield-lock-outline" label="Privacy" value="Not recorded" /></Card>
    <Button label="Edit request" variant="secondary" icon="pencil-outline" onPress={() => router.back()} />
  </AppScreen>;
}

export function VolunteerSearchingScreen() {
  return <LiveCallScreen perspective="blind" />;
}

export function NoVolunteerScreen() {
  const router = useRouter();
  const { colors } = useExperience();
  return <AppScreen><ScreenHeader title="No volunteer is free right now" subtitle="Your request was not shared with anyone. You still have a few options." /><View style={styles.centerVisual}><View style={[styles.stateIcon, { backgroundColor: colors.warningSoft }]}><MaterialCommunityIcons name="account-clock-outline" size={56} color={colors.warning} /></View></View><Button label="Try again" size="large" icon="refresh" onPress={() => router.replace("/demo/blind-call" as never)} /><Button label="Use Trusted AI camera" variant="secondary" icon="camera-outline" onPress={() => router.replace("/demo/ai-camera" as never)} /><StatusBanner tone="warning" title="If this is urgent" message="TrustedEyes is not an emergency service. Use Emergency Help for local options." action={{ label: "Emergency", onPress: () => router.push("/demo/emergency" as never) }} /></AppScreen>;
}

export function VolunteerFoundScreen() {
  const router = useRouter();
  const { colors, announce } = useExperience();
  return <AppScreen bottom={<><Button label="Start anonymous call" size="large" icon="video-outline" onPress={() => { announce("Connecting call"); router.push("/demo/blind-call" as never); }} /><Button label="Decline match" variant="ghost" onPress={() => router.replace("/demo/home-blind" as never)} /></>}>
    <ScreenHeader eyebrow="Volunteer found" title="A volunteer is ready to help" subtitle="Review the match, then start when you are comfortable." />
    <View style={[styles.matchAvatar, { backgroundColor: colors.primarySoft }]}><MaterialCommunityIcons name="account-heart-outline" size={68} color={colors.primary} /><View style={[styles.verified, { backgroundColor: colors.success }]}><MaterialCommunityIcons name="check" size={20} color={colors.onPrimary} /></View></View>
    <View style={styles.matchName}><Text style={[styles.matchTitle, { color: colors.text }]}>Anonymous volunteer</Text><Pill label="Verified volunteer" icon="check-decagram-outline" tone="success" /></View>
    <Card><ReviewRow icon="star-outline" label="Volunteer rating" value="4.9 · 128 calls" /><ReviewRow icon="translate" label="Speaks" value="English, Luganda" /><ReviewRow icon="translate-variant" label="Translation" value="Ready" /><ReviewRow icon="clock-outline" label="Expected wait" value="Less than 10 sec" /></Card>
    <StatusBanner title="Your rear camera will turn on" message="The volunteer sees your surroundings, not your identity. The camera stops when the call ends." />
  </AppScreen>;
}

export function VolunteerIncomingScreen() {
  const router = useRouter();
  const { announce } = useExperience();
  const { requestId } = useLocalSearchParams<{ requestId?: string }>();
  const [responding, setResponding] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  useIncomingCallRingtone(!responding && !unavailable);
  useEffect(() => {
    if (requestId) void cancelNativeIncomingCall(requestId);
  }, [requestId]);
  useEffect(() => {
    if (!requestId) return;
    let active = true;
    let announced = false;
    const verifyAvailability = async () => {
      try {
        const request = await getAssistanceRequest(requestId);
        if (!active || request.status === "SEARCHING") return;
        setUnavailable(true);
        await dismissAssistanceNotifications(requestId);
        if (!announced) {
          announced = true;
          announce("Another volunteer has already accepted this request.");
        }
      } catch {
        if (active) setUnavailable(true);
      }
    };
    void verifyAvailability();
    const timer = setInterval(() => void verifyAvailability(), 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [announce, requestId]);

  const accept = async () => {
    if (!requestId) {
      router.replace("/volunteer-call" as never);
      return;
    }
    setResponding(true);
    try {
      await acceptAssistanceRequest(requestId);
      await dismissAssistanceNotifications(requestId);
      router.replace(`/volunteer-call?requestId=${encodeURIComponent(requestId)}` as never);
    } catch (error) {
      if (isApiError(error) && (["REQUEST_TAKEN", "ALREADY_CLAIMED", "NOT_FOUND"].includes(error.code ?? ""))) setUnavailable(true);
      else setUnavailable(true);
      await dismissAssistanceNotifications(requestId);
      announce("Another volunteer has already accepted this request.");
      setResponding(false);
    }
  };
  const decline = async () => {
    setResponding(true);
    if (requestId) {
      await declineAssistanceRequest(requestId).catch(() => undefined);
      await dismissAssistanceNotifications(requestId);
    }
    router.replace("/demo/home-volunteer" as never);
  };
  return <AppScreen scroll={false} background="#07100B" testID="volunteer-incoming-call">
    <View style={styles.incomingSimpleRoot}>
      <View style={styles.incomingSimpleCenter}>
        <View style={styles.incomingAnonymousIcon}><MaterialCommunityIcons name="account-outline" size={72} color="#DDE7E0" /></View>
        <Text accessibilityRole="header" accessibilityLiveRegion="assertive" style={styles.incomingSimpleTitle}>{unavailable ? "This call was answered" : VOLUNTEER_INCOMING_CALL_COPY.title}</Text>
      </View>
      {unavailable ? <Button label="Return home" onPress={() => router.replace("/demo/home-volunteer" as never)} /> : <View style={[styles.incomingIconActions, { opacity: responding ? .5 : 1 }]} pointerEvents={responding ? "none" : "auto"}>
        <IncomingCallAction icon="phone-hangup" label="Decline call" color="#D92D20" onPress={() => void decline()} />
        <IncomingCallAction icon="phone" label="Accept call" color="#20B86A" onPress={() => void accept()} />
      </View>}
    </View>
  </AppScreen>;
}

type ProviderCallStatus = Extract<AssistanceCallStatus, "connecting" | "connected" | "rejected" | "failed">;

export function LiveCallScreen({
  perspective,
  providerStatus = "connecting",
}: {
  perspective: "blind" | "volunteer";
  providerStatus?: ProviderCallStatus;
}) {
  const router = useRouter();
  const { requestId: routeRequestId } = useLocalSearchParams<{ requestId?: string }>();
  const x = useExperience();
  const blind = perspective === "blind";
  const permissions = useCallPermissions(true, blind);
  const [callStatus, setCallStatus] = useState<AssistanceCallStatus>(blind ? "requesting-permissions" : "connected");
  const [request, setRequest] = useState<AssistanceRequest | null>(null);
  const requestStarted = React.useRef(false);
  const hadAssignedVolunteer = React.useRef(false);
  const activeRequestId = request?.id ?? routeRequestId ?? null;
  const pollingRequestId = request?.id;
  const pollingRequestStatus = request?.status;
  const agora = useAgoraCall({ requestId: activeRequestId, session: request?.rtcSession ?? null, perspective });

  useEffect(() => {
    if (permissions.state === "checking" || permissions.state === "requesting") setCallStatus("requesting-permissions");
    if (permissions.state === "denied") setCallStatus("permission-denied");
    if (permissions.state === "error") setCallStatus("failed");
    if (permissions.state === "granted" && blind && !request) setCallStatus(providerStatus);
    if (permissions.state === "granted" && !blind && !routeRequestId) setCallStatus("connected");
  }, [blind, permissions.state, providerStatus, request, routeRequestId]);

  useEffect(() => {
    if (permissions.state !== "granted" || requestStarted.current) return;
    requestStarted.current = true;
    if (blind) {
      setCallStatus("connecting");
      void startAssistanceRequest().then(setRequest).catch((error) => {
        console.warn("[Call] start assistance request failed", error);
        setCallStatus("failed");
      });
      return;
    }
    if (routeRequestId) void getAssistanceRequest(routeRequestId).then(setRequest).catch((error) => {
      console.warn("[Call] load assistance request failed", error);
      setCallStatus("failed");
    });
  }, [blind, permissions.state, routeRequestId]);

  useEffect(() => {
    if (!pollingRequestId || !pollingRequestStatus || !["SEARCHING", "MATCHED", "CONNECTING", "ACTIVE"].includes(pollingRequestStatus)) return;
    const poll = setInterval(() => void getAssistanceRequest(pollingRequestId).then((next) => {
      // The backend rotates the room when rematching. Never retain credentials
      // from the previous assignment after the authoritative state changes.
      setRequest(next);
    }).catch((error) => {
      console.warn("[Call] assistance request polling failed", error);
      setCallStatus("failed");
    }), 1000);
    return () => clearInterval(poll);
  }, [pollingRequestId, pollingRequestStatus]);

  useEffect(() => {
    if (!request) return;
    if (["MATCHED", "CONNECTING", "ACTIVE"].includes(request.status)) hadAssignedVolunteer.current = true;
    if (request.status === "COMPLETED") {
      router.replace(`/demo/call-ended?requestId=${encodeURIComponent(request.id)}` as never);
      return;
    }
    if (request.status === "NO_HELPERS" || request.status === "EXPIRED" || request.status === "CANCELLED") setCallStatus("rejected");
    else if (request.status === "FAILED") setCallStatus("failed");
    else if (request.status === "SEARCHING" && hadAssignedVolunteer.current) setCallStatus("rematching");
    else if ((request.status === "MATCHED" || request.status === "CONNECTING" || request.status === "ACTIVE") && !request.rtcSession) setCallStatus("failed");
    else if (agora.state === "connected") setCallStatus("connected");
    else if (agora.state === "failed") setCallStatus("failed");
    else setCallStatus("connecting");
  }, [agora.state, request, router]);

  useSpokenCallStatus(callStatus, x.announce, blind);

  useEffect(() => {
    if (!blind || callStatus !== "rejected") return;
    const timer = setTimeout(() => router.replace("/demo/home-blind" as never), 6500);
    return () => clearTimeout(timer);
  }, [blind, callStatus, router]);

  if (permissions.state !== "granted") {
    const denied = permissions.state === "denied";
    const failed = permissions.state === "error";
    return <AppScreen scroll={false} flush background="#07100B" testID="call-permission-screen">
      <View style={styles.permissionState}>
        <View style={styles.permissionIcon}>
          {permissions.state === "checking" || permissions.state === "requesting"
            ? <ActivityIndicator size="large" color="#7CFFB2" />
            : <MaterialCommunityIcons name={failed ? "camera-off-outline" : "shield-lock-outline"} size={58} color="#fff" />}
        </View>
        <Text accessibilityRole="header" accessibilityLiveRegion="assertive" style={styles.permissionTitle}>{CALL_STATUS_LABELS[callStatus]}</Text>
        {denied || failed ? <Button
          label={denied && !permissions.canAskAgain ? "Open settings" : "Try again"}
          size="large"
          icon={denied && !permissions.canAskAgain ? "cog-outline" : "refresh"}
          onPress={() => denied && !permissions.canAskAgain ? void Linking.openSettings() : void permissions.requestPermissions()}
          style={styles.permissionButton}
        /> : null}
        <Button label="Cancel" variant="secondary" onPress={() => router.replace(blind ? "/demo/home-blind" as never : "/demo/home-volunteer" as never)} />
      </View>
    </AppScreen>;
  }

  const end = async () => {
    if (activeRequestId) {
      if (blind && callStatus !== "connected") {
        await cancelAssistanceRequest(activeRequestId).catch(() => undefined);
        router.replace("/demo/home-blind" as never);
        return;
      }
      await endAssistanceCall(activeRequestId).catch(() => undefined);
      router.replace(`/demo/call-ended?requestId=${encodeURIComponent(activeRequestId)}` as never);
      return;
    }
    router.replace(blind ? "/demo/home-blind" as never : "/demo/call-ended" as never);
  };
  const toggleVolunteerMute = () => {
    agora.toggleMute();
    x.announce(agora.muted ? "Microphone on" : "Microphone muted");
  };
  return <AppScreen scroll={false} flush background="#07100B" testID={blind ? "blind-live-call" : "volunteer-live-call"}>
    <View style={styles.callCanvas} accessibilityLabel={blind ? "Your rear camera preview" : "Caller’s rear camera video"}>
      {blind
        ? (request?.rtcSession
          ? (agora.state === "idle"
            ? null
            : <LocalAgoraVideo sessionKey={request.rtcSession.channelName} />)
          : <CameraView
            accessible={false}
            active
            style={StyleSheet.absoluteFill}
            facing="back"
            mode="picture"
            onCameraReady={() => console.info("[Camera] waiting preview ready")}
            onMountError={(error) => {
              console.warn("[Camera] waiting preview failed", error);
            }}
          />)
        : (agora.remoteUid
          ? <RemoteAgoraVideo uid={agora.remoteUid} />
          : <MaterialCommunityIcons name="video-outline" size={124} color="rgba(255,255,255,.54)" />)}
      {!blind ? <View style={styles.callTopOverlay}>
        <View accessibilityRole="text" accessibilityLiveRegion="polite" style={styles.callGuidance}><View style={[styles.callDot, { backgroundColor: callStatus === "connected" ? "#7CFFB2" : "#FFD35C" }]} /><Text style={styles.callGuidanceText}>{CALL_STATUS_LABELS[callStatus]}</Text></View>
      </View> : null}
      <View style={styles.callBottomOverlay}>
        {blind ? <View accessibilityRole="text" accessibilityLiveRegion="assertive" style={styles.callGuidance}><View style={[styles.callDot, { backgroundColor: callStatus === "connected" ? "#7CFFB2" : callStatus === "failed" || callStatus === "rejected" ? "#FF9A8F" : "#FFD35C" }]} /><Text style={styles.callGuidanceText}>{CALL_STATUS_LABELS[callStatus]}</Text></View> : null}
        <View style={styles.callControls}>
          {!blind ? <Pressable accessibilityRole="button" accessibilityLabel={agora.muted ? "Unmute microphone" : "Mute microphone"} accessibilityHint={agora.muted ? "Turns your microphone back on" : "Stops the caller from hearing you"} accessibilityState={{ selected: agora.muted }} onPress={toggleVolunteerMute} style={({ pressed }) => [styles.callMuteCircle, agora.muted && styles.callMuteCircleSelected, { transform: [{ scale: pressed ? .92 : 1 }] }]}><MaterialCommunityIcons name={agora.muted ? "microphone-off" : "microphone"} size={34} color="#fff" /></Pressable> : null}
          <Pressable accessibilityRole="button" accessibilityLabel="End call" accessibilityHint={blind && callStatus !== "connected" ? "Stops connecting and returns to Get Support" : "Ends the assistance call"} onPress={() => void end()} style={({ pressed }) => [styles.callEndCircle, { backgroundColor: x.colors.danger, transform: [{ scale: pressed ? .92 : 1 }] }]}><MaterialCommunityIcons name="phone-hangup" size={38} color="#fff" /></Pressable>
        </View>
      </View>
    </View>
  </AppScreen>;
}

export function ConnectionStateScreen({ state }: { state: "reconnecting" | "failed" }) {
  const router = useRouter(); const { colors, announce } = useExperience(); const reconnecting = state === "reconnecting";
  useEffect(() => { announce(reconnecting ? "Call reconnecting" : "Call failed"); }, [announce, reconnecting]);
  return <AppScreen scroll={false} background="#07100B"><View style={styles.connectionState}><View style={[styles.connectionIcon, { backgroundColor: reconnecting ? colors.warningSoft : colors.dangerSoft }]}>{reconnecting ? <ActivityIndicator size="large" color={colors.warning} /> : <MaterialCommunityIcons name="phone-alert-outline" size={58} color={colors.danger} />}</View><Text accessibilityRole="header" style={styles.connectionTitle}>{reconnecting ? "Reconnecting your call" : "The call ended unexpectedly"}</Text><Text style={styles.connectionText}>{reconnecting ? "Keep the app open. We’re protecting the audio connection first." : "No video or audio is being shared. You can reconnect or request another volunteer."}</Text>{reconnecting ? <><Pill label="Audio reconnecting" icon="microphone" tone="warning" /><Button label="Return to call preview" variant="secondary" onPress={() => router.replace("/demo/blind-call" as never)} /><Button label="End call" variant="danger" onPress={() => router.replace("/demo/call-ended" as never)} /></> : <><Button label="Reconnect call" size="large" icon="phone-dial-outline" onPress={() => router.replace("/demo/blind-call" as never)} /><Button label="Find another volunteer" variant="secondary" onPress={() => router.replace("/demo/blind-call" as never)} /><Button label="Return home" variant="ghost" onPress={() => router.replace("/demo/home-blind" as never)} /></>}</View></AppScreen>;
}

export function CallEndedScreen() {
  const router = useRouter();
  const { requestId } = useLocalSearchParams<{ requestId?: string }>();
  const { colors, role } = useExperience();
  const [request, setRequest] = useState<AssistanceRequest | null>(null);

  useEffect(() => {
    if (!requestId) return;
    let active = true;
    void getAssistanceRequest(requestId).then((next) => {
      if (active) setRequest(next);
    }).catch((error) => console.warn("[Call] load completed call statistics failed", error));
    return () => { active = false; };
  }, [requestId]);

  const duration = formatCallDuration(request?.startedAt, request?.endedAt);
  return <AppScreen><View style={styles.centerVisual}><View style={[styles.stateIcon, { backgroundColor: colors.successSoft }]}><MaterialCommunityIcons name="check" size={58} color={colors.success} /></View></View><View style={styles.centerText}><Text accessibilityRole="header" style={[styles.stateTitle, { color: colors.text }]}>Call complete</Text><Text accessibilityLiveRegion="polite" style={[styles.stateText, { color: colors.sub }]}>{requestId && !request ? "Loading call details…" : duration ? `You were connected for ${duration}.` : "Your assistance call has ended."}</Text></View><Card><ReviewRow icon="clock-outline" label="Duration" value={duration ?? "Unavailable"} /><ReviewRow icon="translate" label="Language" value={request ? languageNameFromCode(request.language) : "Loading…"} /><ReviewRow icon="video-outline" label="Call type" value="Visual assistance" /><ReviewRow icon="shield-lock-outline" label="Recording" value="Not recorded" /></Card><Button label="Share feedback" size="large" onPress={() => router.push("/demo/call-feedback" as never)} /><Button label="Skip and return home" variant="ghost" onPress={() => router.replace(role === "blind" ? "/demo/home-blind" as never : "/demo/home-volunteer" as never)} /></AppScreen>;
}

function formatCallDuration(startedAt?: string | null, endedAt?: string | null) {
  if (!startedAt || !endedAt) return null;
  const seconds = Math.max(0, Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000));
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder ? `${minutes} min ${remainder} sec` : `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export function FeedbackScreen() {
  const router = useRouter(); const { colors, role, announce } = useExperience(); const [score, setScore] = useState(0);
  return <AppScreen bottom={<Button label="Submit feedback" size="large" disabled={!score} onPress={() => { announce("Feedback submitted. Thank you."); router.replace(role === "blind" ? "/demo/home-blind" as never : "/demo/home-volunteer" as never); }} />}><ScreenHeader title="How was the assistance?" subtitle="Your feedback helps keep TrustedEyes useful and safe." /><View accessibilityRole="radiogroup" style={styles.ratingRow}>{[1,2,3,4,5].map(value => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${value} star${value === 1 ? "" : "s"}`} accessibilityState={{ checked: score === value }} onPress={() => setScore(value)} style={[styles.rating, { backgroundColor: score >= value ? colors.warningSoft : colors.surface, borderColor: score === value ? colors.warning : colors.line }]}><MaterialCommunityIcons name={score >= value ? "star" : "star-outline"} size={31} color={colors.warning} /></Pressable>)}</View><Text style={[styles.ratingPrompt, { color: colors.text }]}>{score ? ["","Not helpful","Needs improvement","Okay","Helpful","Excellent"][score] : "Select a rating"}</Text><Field label="What went well or could improve? (optional)" placeholder="Add a short note" multiline /><Section title="Quick feedback"><View style={styles.feedbackChips}>{["Clear guidance","Kind and respectful","Good audio","Translation helped","Connection problems"].map(label => <Pill key={label} label={label} />)}</View></Section><Button label="Report a safety concern" variant="secondary" icon="shield-alert-outline" onPress={() => router.push("/demo/report" as never)} /></AppScreen>;
}

export function ReportScreen() { const router = useRouter(); const { colors } = useExperience(); return <AppScreen bottom={<Button label="Submit report" size="large" variant="danger" onPress={() => router.replace("/demo/report-success" as never)} />}><ScreenHeader title="Report a concern" subtitle="Choose what happened. Reports are private and reviewed by the safety team." /><StatusBanner tone="danger" title="Are you in immediate danger?" message="Leave the app and contact local emergency services or a trusted person." /><View style={styles.reportList}>{["Unsafe or harmful advice","Disrespectful behaviour","Asked for personal information","Inappropriate content","Technical or connection issue","Something else"].map(label => <Pressable key={label} style={({ pressed }) => [styles.reportRow, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? .8 : 1 }]}><Text style={[styles.reportText, { color: colors.text }]}>{label}</Text><MaterialCommunityIcons name="chevron-right" size={23} color={colors.muted} /></Pressable>)}</View><Field label="Additional details (optional)" placeholder="Do not include passwords or sensitive information" multiline /></AppScreen>; }
export function ReportSuccessScreen() { const router = useRouter(); const { colors, role } = useExperience(); return <AppScreen><View style={styles.successState}><View style={[styles.stateIcon, { backgroundColor: colors.successSoft }]}><MaterialCommunityIcons name="shield-check-outline" size={58} color={colors.success} /></View><Text accessibilityRole="header" style={[styles.stateTitle, { color: colors.text }]}>Report received</Text><Text style={[styles.stateText, { color: colors.sub }]}>Reference TE-1048. The safety team will review it. The other person cannot see your report.</Text><Button label="Return home" size="large" onPress={() => router.replace(role === "blind" ? "/demo/home-blind" as never : "/demo/home-volunteer" as never)} /></View></AppScreen>; }

function ReviewRow({ icon, label, value }: { icon: IconName; label: string; value: string }) { const { colors } = useExperience(); return <View style={styles.reviewRow}><MaterialCommunityIcons name={icon} size={22} color={colors.primary} /><Text style={[styles.reviewLabel, { color: colors.sub }]}>{label}</Text><Text style={[styles.reviewValue, { color: colors.text }]}>{value}</Text></View>; }
function IncomingCallAction({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress: () => void }) { return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={label === "Accept call" ? "Answers this assistance call" : "Declines this assistance call"} onPress={onPress} style={({ pressed }) => [styles.incomingIconButton, { backgroundColor: color, transform: [{ scale: pressed ? .92 : 1 }] }]}><MaterialCommunityIcons name={icon} size={38} color="#fff" /></Pressable>; }

const styles = StyleSheet.create({
  typeGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing(1) }, typeCard: { width: "48.5%", minHeight: 150, borderRadius: radii.lg, borderWidth: 1.5, padding: spacing(1.5), gap: 6 }, typeTitle: { fontSize: 16, lineHeight: 22, fontWeight: "800" }, typeNote: { fontSize: 12, lineHeight: 17, fontWeight: "500" }, inline: { flexDirection: "row", alignItems: "center", gap: spacing(1) }, copy: { ...type.small },
  record: { minHeight: 190, borderRadius: radii.xl, alignItems: "center", justifyContent: "center", gap: 8, padding: spacing(2) }, recordTitle: { fontSize: 20, lineHeight: 26, fontWeight: "800", textAlign: "center" }, recordHint: { fontSize: 13, lineHeight: 19, fontWeight: "600", opacity: .84, textAlign: "center" },
  reviewTitle: { fontSize: 23, lineHeight: 29, fontWeight: "800" }, reviewCopy: { ...type.body, opacity: .9 }, reviewRow: { minHeight: 43, flexDirection: "row", alignItems: "center", gap: 9 }, reviewLabel: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: "600" }, reviewValue: { fontSize: 14, lineHeight: 19, fontWeight: "800", textAlign: "right", maxWidth: "45%" },
  searchState: { flex: 1, justifyContent: "center", alignItems: "center", gap: spacing(1.5), paddingHorizontal: spacing(1) }, searchRings: { width: 190, height: 190, borderRadius: 95, borderWidth: 16, alignItems: "center", justifyContent: "center" }, searchRingsMid: { width: 138, height: 138, borderRadius: 69, borderWidth: 12, alignItems: "center", justifyContent: "center" }, searchCore: { width: 92, height: 92, borderRadius: 46, alignItems: "center", justifyContent: "center" }, stateTitle: { fontSize: 27, lineHeight: 34, fontWeight: "800", textAlign: "center" }, stateText: { ...type.body, textAlign: "center", maxWidth: 400 }, searchMeta: { flexDirection: "row", gap: 7, flexWrap: "wrap", justifyContent: "center" }, centerVisual: { alignItems: "center", paddingTop: spacing(2) }, stateIcon: { width: 130, height: 130, borderRadius: 42, alignItems: "center", justifyContent: "center" }, centerText: { alignItems: "center", gap: 5 },
  matchAvatar: { width: 160, height: 160, borderRadius: 52, alignSelf: "center", alignItems: "center", justifyContent: "center" }, verified: { position: "absolute", right: 8, bottom: 8, width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff" }, matchName: { alignItems: "center", gap: 7 }, matchTitle: { fontSize: 27, lineHeight: 34, fontWeight: "800" },
  incomingSimpleRoot: { flex: 1, justifyContent: "space-between", alignItems: "center", paddingTop: spacing(7), paddingBottom: spacing(4) }, incomingSimpleCenter: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing(1) }, incomingAnonymousIcon: { width: 148, height: 148, borderRadius: 74, backgroundColor: "#18342C", alignItems: "center", justifyContent: "center", marginBottom: spacing(2) }, incomingSimpleTitle: { color: "#fff", fontSize: 29, lineHeight: 36, fontWeight: "800", textAlign: "center", letterSpacing: -.4, maxWidth: 320 }, incomingIconActions: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing(4) }, incomingIconButton: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center" },
  permissionState: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing(2), paddingHorizontal: spacing(3) }, permissionIcon: { width: 126, height: 126, borderRadius: 42, backgroundColor: "#18342C", alignItems: "center", justifyContent: "center" }, permissionTitle: { color: "#fff", fontSize: 25, lineHeight: 32, fontWeight: "800", textAlign: "center" }, permissionButton: { width: "100%", maxWidth: 420 },
  callCanvas: { flex: 1, backgroundColor: "#18271E", alignItems: "center", justifyContent: "center", overflow: "hidden" }, callDot: { width: 10, height: 10, borderRadius: 5 }, callTopOverlay: { position: "absolute", top: spacing(2), left: spacing(2), right: spacing(2), alignItems: "center" }, callBottomOverlay: { position: "absolute", left: spacing(2), right: spacing(2), bottom: spacing(3), alignItems: "center", gap: spacing(2) }, callGuidance: { minHeight: 48, maxWidth: 340, borderRadius: radii.full, backgroundColor: "rgba(2,12,8,.78)", paddingHorizontal: spacing(2), paddingVertical: spacing(1), flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing(1) }, callGuidanceText: { color: "#fff", fontSize: 15, lineHeight: 21, fontWeight: "800", textAlign: "center" }, callControls: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing(2) }, callMuteCircle: { width: 78, height: 78, borderRadius: 39, backgroundColor: "rgba(2,12,8,.82)", borderWidth: 1.5, borderColor: "rgba(255,255,255,.28)", alignItems: "center", justifyContent: "center" }, callMuteCircleSelected: { backgroundColor: "#526058", borderColor: "#fff" }, callEndCircle: { width: 86, height: 86, borderRadius: 43, alignItems: "center", justifyContent: "center" },
  connectionState: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing(1.5), paddingHorizontal: spacing(2) }, connectionIcon: { width: 132, height: 132, borderRadius: 43, alignItems: "center", justifyContent: "center" }, connectionTitle: { color: "#fff", fontSize: 27, lineHeight: 34, fontWeight: "800", textAlign: "center" }, connectionText: { color: "#C8D5CD", ...type.body, textAlign: "center", maxWidth: 390 },
  ratingRow: { flexDirection: "row", gap: 7, justifyContent: "center" }, rating: { flex: 1, maxWidth: 66, height: 62, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center" }, ratingPrompt: { fontSize: 18, lineHeight: 24, fontWeight: "800", textAlign: "center" }, feedbackChips: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, reportList: { gap: spacing(1) }, reportRow: { minHeight: 62, borderRadius: radii.md, borderWidth: 1, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing(1.5), gap: spacing(1) }, reportText: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: "700" }, successState: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing(1.5) },
});
