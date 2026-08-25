import React, { useCallback, useEffect, useRef, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import {
  AccessibilityInfo,
  ActivityIndicator,
  AppState,
  Image,
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  AccessibilityHidden,
  AppScreen,
  BottomNav,
  Button,
  IconButton,
  ScreenHeader,
  StatusBanner,
} from "@/components/design-system";
import { useExperience } from "@/context/ExperienceContext";
import {
  isApiError,
  streamTrustedAi,
  transcribeTrustedAiAudio,
  type TrustedAiMessage,
} from "@/lib/api";
import { radii, spacing, type } from "@/lib/theme";

type Phase = "camera" | "analysing" | "conversation";
type ConversationMessage = TrustedAiMessage & { id: string };
type PreparedImage = {
  dataUrl: string;
  uri: string;
  metadata: {
    width: number;
    height: number;
    bytes: number;
    processingMs: number;
    profile: "overview" | "detail";
  };
};

const OVERVIEW_MAX_EDGE = 1536;
const DETAIL_MAX_EDGE = 2048;
const DETAIL_REQUEST = /\b(read|say|says|written|writing|word|words|letter|text|label|sign|document|receipt|menu|medicine|medication|expiry|serial|small print|number|price|amount|barcode|qr)\b/i;

const INITIAL_QUESTION =
  "Describe this image for a blind or low-vision person. Start with the most important objects, text, people, and hazards you can clearly see.";

function base64ByteLength(value: string) {
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor(value.length * 3 / 4) - padding);
}

async function prepareImage(
  source: { uri: string; width: number; height: number },
  profile: "overview" | "detail",
): Promise<PreparedImage> {
  const startedAt = performance.now();
  const maxEdge = profile === "detail" ? DETAIL_MAX_EDGE : OVERVIEW_MAX_EDGE;
  const context = ImageManipulator.manipulate(source.uri);
  if (Math.max(source.width, source.height) > maxEdge) {
    if (source.width >= source.height) context.resize({ width: maxEdge, height: null });
    else context.resize({ width: null, height: maxEdge });
  }
  const rendered = await context.renderAsync();
  const result = await rendered.saveAsync({
    base64: true,
    compress: profile === "detail" ? 0.86 : 0.8,
    format: SaveFormat.JPEG,
  });
  context.release();
  rendered.release();
  if (!result.base64) throw new Error("The prepared image is missing data.");
  return {
    dataUrl: `data:image/jpeg;base64,${result.base64}`,
    uri: result.uri,
    metadata: {
      width: result.width,
      height: result.height,
      bytes: base64ByteLength(result.base64),
      processingMs: Math.round(performance.now() - startedAt),
      profile,
    },
  };
}

export function AiCameraScreen() {
  const router = useRouter();
  const x = useExperience();
  const cameraRef = useRef<CameraView | null>(null);
  const conversationRef = useRef<ScrollView | null>(null);
  const appStateRef = useRef(AppState.currentState);
  const sourcePhotoRef = useRef<{ uri: string; width: number; height: number } | null>(null);
  const detailImageRef = useRef<PreparedImage | null>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 250);
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>("camera");
  const [cameraReady, setCameraReady] = useState(false);
  const [flash, setFlash] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageId, setImageId] = useState<string | null>(null);
  const [imageMetadata, setImageMetadata] = useState<PreparedImage["metadata"] | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setScreenReaderEnabled);
    const subscription = AccessibilityInfo.addEventListener("screenReaderChanged", setScreenReaderEnabled);
    return () => subscription.remove();
  }, []);

  useEffect(() => () => {
    void Speech.stop();
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      appStateRef.current = nextState;
      if (nextState !== "active") void Speech.stop();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    const id = setTimeout(() => conversationRef.current?.scrollToEnd({ animated: !x.reducedMotion }), 50);
    return () => clearTimeout(id);
  }, [messages, x.reducedMotion]);

  const readAloud = useCallback((text: string) => {
    if (appStateRef.current !== "active") return;
    void Speech.stop();
    if (screenReaderEnabled) {
      x.announce(`Trusted AI. ${text}`);
      return;
    }
    Speech.speak(text.slice(0, Speech.maxSpeechInputLength), {
      rate: 0.92,
    });
  }, [screenReaderEnabled, x]);

  const speakCue = useCallback(async (text: string) => {
    if (appStateRef.current !== "active") return;
    void Speech.stop();
    if (screenReaderEnabled) {
      x.announce(text);
      await new Promise((resolve) => setTimeout(resolve, Math.max(900, text.length * 42)));
      return;
    }
    await new Promise<void>((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        resolve();
      };
      Speech.speak(text, {
        rate: 1,
        onDone: finish,
        onStopped: finish,
        onError: finish,
      });
      setTimeout(finish, 4_000);
    });
  }, [screenReaderEnabled, x]);

  const describeImage = useCallback(async (prepared: PreparedImage) => {
    setError(null);
    setPhase("analysing");
    setSending(true);
    const captureCue = speakCue("Picture taken. Trusted AI is describing it now.");
    const assistantId = `assistant-${Date.now()}`;
    let started = false;
    try {
      const result = await streamTrustedAi(
        { imageDataUrl: prepared.dataUrl, imageMetadata: prepared.metadata, question: INITIAL_QUESTION },
        (delta) => {
          if (!started) {
            started = true;
            setMessages([{ id: assistantId, role: "assistant", content: delta }]);
            setPhase("conversation");
            return;
          }
          setMessages((current) => current.map((message) => message.id === assistantId
            ? { ...message, content: message.content + delta }
            : message));
        },
      );
      if (result.imageId) setImageId(result.imageId);
      if (!started) setPhase("conversation");
      await captureCue;
      if (x.voiceGuidance || screenReaderEnabled) readAloud(result.answer);
    } catch (requestError) {
      const message = isApiError(requestError)
        ? requestError.message
        : "Trusted AI could not describe this picture. Please try again.";
      setError(message);
      setPhase("conversation");
      await captureCue;
      x.announce(message);
    } finally {
      setSending(false);
    }
  }, [readAloud, screenReaderEnabled, speakCue, x]);

  const capture = async () => {
    if (x.offline) {
      const message = "You are offline. Connect to the internet and try again.";
      setError(message);
      x.announce(message);
      return;
    }
    if (!cameraReady || !cameraRef.current) {
      x.announce("The camera is still getting ready.");
      return;
    }

    setError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9, skipProcessing: false });
      if (!photo?.uri || !photo.width || !photo.height) throw new Error("The camera did not return a usable image.");
      const source = { uri: photo.uri, width: photo.width, height: photo.height };
      sourcePhotoRef.current = source;
      detailImageRef.current = null;
      const prepared = await prepareImage(source, "overview");
      setPhotoUri(prepared.uri);
      setImageDataUrl(prepared.dataUrl);
      setImageMetadata(prepared.metadata);
      await describeImage(prepared);
    } catch {
      const message = "The picture could not be captured. Hold the phone steady and try again.";
      setError(message);
      x.announce(message);
    }
  };

  const askFollowUp = async (prompt = question) => {
    const cleanQuestion = prompt.trim();
    if (!cleanQuestion || !imageDataUrl || sending) return;
    if (x.offline) {
      const message = "You are offline. Connect to the internet and try again.";
      setError(message);
      x.announce(message);
      return;
    }

    const priorHistory = messages.map(({ role, content }) => ({ role, content }));
    const userMessage: ConversationMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: cleanQuestion,
    };
    setQuestion("");
    setError(null);
    setSending(true);
    setMessages((current) => [...current, userMessage]);
    x.announce("Question sent. Trusted AI is checking the picture.");
    const assistantId = `assistant-${Date.now()}`;
    let started = false;

    try {
      let requestImageDataUrl = imageDataUrl;
      let requestImageId = imageId ?? undefined;
      let requestImageMetadata = imageMetadata ?? undefined;
      if (DETAIL_REQUEST.test(cleanQuestion) && sourcePhotoRef.current) {
        const detailed = detailImageRef.current ?? await prepareImage(sourcePhotoRef.current, "detail");
        detailImageRef.current = detailed;
        if (detailed.dataUrl !== imageDataUrl) requestImageId = undefined;
        requestImageDataUrl = detailed.dataUrl;
        requestImageMetadata = detailed.metadata;
        setImageDataUrl(detailed.dataUrl);
        setImageMetadata(detailed.metadata);
      }
      const result = await streamTrustedAi(
        { imageDataUrl: requestImageDataUrl, imageId: requestImageId, imageMetadata: requestImageMetadata, question: cleanQuestion, history: priorHistory },
        (delta) => {
          if (!started) {
            started = true;
            setMessages((current) => [...current, { id: assistantId, role: "assistant", content: delta }]);
            return;
          }
          setMessages((current) => current.map((message) => message.id === assistantId
            ? { ...message, content: message.content + delta }
            : message));
        },
      );
      if (result.imageId) setImageId(result.imageId);
      if (x.voiceGuidance || screenReaderEnabled) readAloud(result.answer);
    } catch (requestError) {
      const message = isApiError(requestError)
        ? requestError.message
        : "Trusted AI could not answer that question. Please try again.";
      setError(message);
      x.announce(message);
    } finally {
      setSending(false);
    }
  };

  const startOver = () => {
    void Speech.stop();
    setPhotoUri(null);
    setImageDataUrl(null);
    setImageId(null);
    setImageMetadata(null);
    sourcePhotoRef.current = null;
    detailImageRef.current = null;
    setMessages([]);
    setQuestion("");
    setError(null);
    setCameraReady(false);
    setPhase("camera");
    x.announce("Camera ready. Point it at what you want described.");
  };

  const startVoiceInput = async () => {
    if (sending || transcribing || recorderState.isRecording) return;
    setError(null);
    try {
      const permissionResult = await AudioModule.requestRecordingPermissionsAsync();
      if (!permissionResult.granted) {
        const message = "Microphone access is needed to ask a question by voice.";
        setError(message);
        await speakCue(message);
        return;
      }
      await speakCue("Recording starts now.");
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
    } catch {
      const message = "Voice recording could not start. Please try again.";
      setError(message);
      await speakCue(message);
    }
  };

  const finishVoiceInput = useCallback(async () => {
    if (!recorderState.isRecording || transcribing) return;
    setTranscribing(true);
    setError(null);
    try {
      await audioRecorder.stop();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      await speakCue("Recording stopped. Transcribing your question.");
      const uri = audioRecorder.uri;
      if (!uri) throw new Error("Recording URI is unavailable");
      const audioBase64 = await new File(uri).base64();
      const mimeType = uri.toLowerCase().includes(".webm") ? "audio/webm" as const : "audio/m4a" as const;
      const result = await transcribeTrustedAiAudio({ audioBase64, mimeType });
      setQuestion(result.text);
      await speakCue(`Voice question ready. ${result.text}`);
    } catch (transcriptionError) {
      const message = isApiError(transcriptionError)
        ? transcriptionError.message
        : "The voice question could not be transcribed. Please try again.";
      setError(message);
      await speakCue(message);
    } finally {
      setTranscribing(false);
      void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    }
  }, [audioRecorder, recorderState.isRecording, speakCue, transcribing]);

  const toggleVoiceInput = () => {
    if (recorderState.isRecording) void finishVoiceInput();
    else void startVoiceInput();
  };

  useEffect(() => {
    if (!recorderState.isRecording || recorderState.durationMillis < 30_000) return;
    void finishVoiceInput();
  }, [finishVoiceInput, recorderState.durationMillis, recorderState.isRecording]);

  if (!permission) {
    return <AppScreen scroll={false} bottom={<BottomNav active="ai" />}>
      <View accessibilityLiveRegion="polite" style={styles.centerState}>
        <ActivityIndicator size="large" color={x.colors.primary} />
        <Text style={[styles.stateTitle, { color: x.colors.text }]}>Getting the camera ready…</Text>
      </View>
    </AppScreen>;
  }

  if (!permission.granted) {
    const canAsk = permission.canAskAgain;
    return <AppScreen bottom={<BottomNav active="ai" />}>
      <ScreenHeader
        eyebrow="Trusted AI"
        title="Allow camera access"
        subtitle="TrustedEyes uses the rear camera only when you choose to describe a picture. The photo is not saved to your gallery."
      />
      <View style={styles.permissionVisual}>
        <View style={[styles.permissionIcon, { backgroundColor: x.colors.primarySoft }]}>
          <MaterialCommunityIcons name="camera-lock-outline" size={64} color={x.colors.primary} />
        </View>
      </View>
      <Button
        label={canAsk ? "Allow camera" : "Open device settings"}
        size="large"
        icon="camera-outline"
        onPress={() => void (canAsk ? requestPermission() : Linking.openSettings())}
      />
      <StatusBanner
        title="Why the camera is needed"
        message="Trusted AI sends only the picture you take for description."
      />
    </AppScreen>;
  }

  if (phase === "camera") {
    return <AppScreen scroll={false} flush background="#07120C" bottom={<BottomNav active="ai" />} testID="ai-camera-screen">
      <View style={styles.cameraScreen}>
        <CameraView
          ref={cameraRef}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          active
          animateShutter={!x.reducedMotion}
          facing="back"
          enableTorch={flash}
          flash="off"
          mode="picture"
          onCameraReady={() => {
            setCameraReady(true);
            x.announce("Camera ready. Point it at what you want described.");
          }}
          onMountError={() => setError("The camera could not start. Close TrustedEyes and try again.")}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={styles.cameraShade} />
        <View style={styles.cameraTop}>
          <IconButton icon="close" label="Close Trusted AI" tone="light" onPress={() => router.replace("/demo/home-blind" as never)} />
          <IconButton
            icon={flash ? "flashlight" : "flashlight-off"}
            label={flash ? "Turn flashlight off" : "Turn flashlight on"}
            tone="light"
            selected={flash}
            onPress={() => setFlash((current) => !current)}
          />
        </View>
        <View style={styles.captureArea}>
          {error ? <View style={styles.cameraError}><Text accessibilityRole="alert" style={styles.cameraErrorText}>{error}</Text></View> : null}
          <Text style={styles.captureInstruction}>Point at anything, then tap once to hear a description</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Take picture and describe it"
            accessibilityHint="Captures one picture, describes it, and reads the answer aloud"
            accessibilityState={{ disabled: !cameraReady }}
            disabled={!cameraReady}
            onPress={() => void capture()}
            style={({ pressed }) => [styles.captureButton, { opacity: cameraReady ? 1 : 0.5, transform: [{ scale: pressed && !x.reducedMotion ? 0.97 : 1 }] }]}
          >
            <AccessibilityHidden><View style={styles.captureCore}><MaterialCommunityIcons name="image-search-outline" size={34} color="#0E3A28" /></View></AccessibilityHidden>
          </Pressable>
        </View>
      </View>
    </AppScreen>;
  }

  if (phase === "analysing") {
    return <AppScreen scroll={false} flush background="#07120C" testID="ai-analysing-screen">
      <View style={styles.analysisScreen}>
        {photoUri ? <Image source={{ uri: photoUri }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
        <View style={styles.analysisShade} />
        <View accessibilityRole="progressbar" accessibilityLiveRegion="assertive" style={styles.analysisCard}>
          <ActivityIndicator size="large" color="#7CFFB2" />
          <Text accessibilityRole="header" style={styles.analysisTitle}>Describing your picture…</Text>
          <Text style={styles.analysisText}>Trusted AI is checking objects, visible text, and possible hazards.</Text>
        </View>
      </View>
    </AppScreen>;
  }

  const inputBusy = sending || transcribing || recorderState.isRecording;
  return <AppScreen
    scroll={false}
    testID="ai-conversation-screen"
    bottom={<View style={styles.bottomArea}>
      {recorderState.isRecording || transcribing ? <View accessibilityLiveRegion="assertive" style={styles.voiceStatus}>
        {transcribing ? <ActivityIndicator size="small" color={x.colors.primary} /> : <View style={[styles.recordingDot, { backgroundColor: x.colors.danger }]} />}
        <Text style={[styles.voiceStatusText, { color: x.colors.text }]}>
          {transcribing ? "Turning your voice into text…" : `Listening · ${Math.floor(recorderState.durationMillis / 1000)} seconds`}
        </Text>
      </View> : null}
      <View style={styles.composerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recorderState.isRecording ? "Stop recording and transcribe" : "Ask by voice"}
          accessibilityHint={recorderState.isRecording ? "Stops the recording and places the words in the question field" : "Starts recording a spoken question"}
          accessibilityState={{ selected: recorderState.isRecording, busy: transcribing, disabled: sending || transcribing }}
          disabled={sending || transcribing}
          onPress={toggleVoiceInput}
          style={({ pressed }) => [styles.voiceButton, {
            backgroundColor: recorderState.isRecording ? x.colors.danger : x.colors.surface,
            borderColor: recorderState.isRecording ? x.colors.danger : x.colors.line,
            opacity: sending || transcribing ? 0.5 : pressed ? 0.8 : 1,
            transform: [{ scale: pressed && !x.reducedMotion ? 0.97 : 1 }],
          }]}
        >
          <AccessibilityHidden>
            {transcribing
              ? <ActivityIndicator color={x.colors.primary} />
              : <MaterialCommunityIcons name={recorderState.isRecording ? "stop" : "microphone"} size={26} color={recorderState.isRecording ? x.colors.onPrimary : x.colors.primary} />}
          </AccessibilityHidden>
        </Pressable>
        <TextInput
          accessibilityLabel="Ask another question about this picture"
          accessibilityHint="Type a question or use the microphone, then use the send button"
          editable={!inputBusy}
          multiline
          placeholder={recorderState.isRecording ? "Listening…" : transcribing ? "Transcribing…" : "Message Trusted AI…"}
          placeholderTextColor={x.colors.muted}
          value={question}
          onChangeText={setQuestion}
          onFocus={() => setKeyboardVisible(true)}
          onBlur={() => setKeyboardVisible(false)}
          style={[styles.composerInput, { color: x.colors.text, backgroundColor: x.colors.surface, borderColor: x.colors.line, fontSize: 16 * x.textScale }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send question"
          accessibilityState={{ disabled: !question.trim() || inputBusy, busy: sending }}
          disabled={!question.trim() || inputBusy}
          onPress={() => void askFollowUp()}
          style={({ pressed }) => [styles.sendButton, { backgroundColor: x.colors.primary, opacity: !question.trim() || inputBusy ? 0.45 : pressed ? 0.84 : 1, transform: [{ scale: pressed && !x.reducedMotion ? 0.97 : 1 }] }]}
        >
          <AccessibilityHidden>
            {sending ? <ActivityIndicator color={x.colors.onPrimary} /> : <MaterialCommunityIcons name="send" size={25} color={x.colors.onPrimary} />}
          </AccessibilityHidden>
        </Pressable>
      </View>
      {!keyboardVisible ? <BottomNav active="ai" /> : null}
    </View>}
  >
    <View style={styles.resultHeader}>
      <IconButton icon="close" label="Close Trusted AI" onPress={() => router.replace("/demo/home-blind" as never)} />
      <View style={styles.resultTitleWrap}>
        <Text accessibilityRole="header" style={[styles.resultTitle, { color: x.colors.text }]}>Trusted AI</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.resultStatus, { color: x.colors.sub }]}>{sending ? "Answering…" : "Response"}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Take a new picture"
        onPress={startOver}
        style={({ pressed }) => [styles.thumbnailButton, { opacity: pressed ? 0.76 : 1 }]}
      >
        <AccessibilityHidden>
          {photoUri ? <Image source={{ uri: photoUri }} style={styles.thumbnail} /> : <View style={styles.thumbnail} />}
          <View style={styles.thumbnailBadge}><MaterialCommunityIcons name="camera-retake-outline" size={15} color="#fff" /></View>
        </AccessibilityHidden>
      </Pressable>
    </View>
    <ScrollView ref={conversationRef} contentContainerStyle={styles.conversation} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {error ? <StatusBanner
        tone="danger"
        title="Trusted AI could not answer"
        message={error}
        action={imageDataUrl && imageMetadata && messages.length === 0 ? { label: "Retry", onPress: () => void describeImage({ dataUrl: imageDataUrl, uri: photoUri ?? "", metadata: imageMetadata }) } : undefined}
      /> : null}
      {messages.length === 0 && !error ? <View style={styles.emptyResult} accessibilityLiveRegion="polite"><ActivityIndicator color={x.colors.primary} /><Text style={{ color: x.colors.sub }}>Preparing the description…</Text></View> : null}
      {messages.map((message) => <ChatBubble key={message.id} message={message} />)}
      {sending && messages[messages.length - 1]?.role !== "assistant" ? <TypingBubble /> : null}
    </ScrollView>
  </AppScreen>;
}

function ChatBubble({ message }: { message: ConversationMessage }) {
  const x = useExperience();
  const mine = message.role === "user";
  return <View
    accessible
    accessibilityLabel={mine ? `You asked: ${message.content}` : `Trusted AI says: ${message.content}`}
    style={[styles.bubbleRow, mine ? styles.userBubbleRow : styles.aiBubbleRow]}
  >
    {!mine ? <AccessibilityHidden><View style={[styles.aiAvatar, { backgroundColor: x.colors.primarySoft }]}><MaterialCommunityIcons name="creation-outline" size={18} color={x.colors.primary} /></View></AccessibilityHidden> : null}
    <View style={[styles.bubble, mine ? styles.userBubble : styles.aiBubble, { backgroundColor: mine ? x.colors.primary : x.colors.surface, borderColor: mine ? x.colors.primary : x.colors.line }]}> 
      <Text style={[styles.bubbleText, { color: mine ? x.colors.onPrimary : x.colors.text, fontSize: 16 * x.textScale }]}>{message.content}</Text>
    </View>
  </View>;
}

function TypingBubble() {
  const x = useExperience();
  return <View accessible accessibilityLabel="Trusted AI is preparing an answer" accessibilityLiveRegion="polite" style={[styles.bubbleRow, styles.aiBubbleRow]}>
    <AccessibilityHidden><View style={[styles.aiAvatar, { backgroundColor: x.colors.primarySoft }]}><MaterialCommunityIcons name="creation-outline" size={18} color={x.colors.primary} /></View></AccessibilityHidden>
    <View style={[styles.typingBubble, { backgroundColor: x.colors.surface, borderColor: x.colors.line }]}> 
      <ActivityIndicator size="small" color={x.colors.primary} />
      <Text style={[styles.typingText, { color: x.colors.sub }]}>Thinking…</Text>
    </View>
  </View>;
}

// Older prototype links now converge on the working, single-screen experience.
export function AiIntroScreen() { return <AiCameraScreen />; }
export function AiPermissionScreen() { return <AiCameraScreen />; }
export function AiQuestionScreen() { return <AiCameraScreen />; }
export function AiAnalysingScreen() { return <AiCameraScreen />; }
export function AiResultScreen() { return <AiCameraScreen />; }
export function AiConversationScreen() { return <AiCameraScreen />; }

const styles = StyleSheet.create({
  centerState: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing(1.5), padding: spacing(3) },
  stateTitle: { ...type.h3, textAlign: "center" },
  permissionVisual: { alignItems: "center", paddingVertical: spacing(2) },
  permissionIcon: { width: 150, height: 150, borderRadius: 48, alignItems: "center", justifyContent: "center" },
  cameraScreen: { flex: 1, backgroundColor: "#07120C", overflow: "hidden" },
  cameraShade: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,.08)" },
  cameraTop: { position: "absolute", zIndex: 3, left: spacing(1.25), right: spacing(1.25), top: spacing(1.25), flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  captureArea: { position: "absolute", left: spacing(2), right: spacing(2), bottom: spacing(2), alignItems: "center", gap: 9 },
  captureInstruction: { color: "#fff", fontSize: 16, lineHeight: 22, fontWeight: "700", textAlign: "center", backgroundColor: "rgba(0,0,0,.68)", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, overflow: "hidden" },
  captureButton: { width: 94, height: 94, borderRadius: 47, borderWidth: 4, borderColor: "#fff", backgroundColor: "rgba(0,0,0,.24)", alignItems: "center", justifyContent: "center" },
  captureCore: { width: 74, height: 74, borderRadius: 37, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  cameraError: { maxWidth: 430, borderRadius: 14, backgroundColor: "rgba(130,25,20,.92)", paddingHorizontal: 14, paddingVertical: 10 },
  cameraErrorText: { color: "#fff", fontSize: 14, lineHeight: 20, fontWeight: "700", textAlign: "center" },
  analysisScreen: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden", backgroundColor: "#07120C" },
  analysisShade: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(3,13,8,.76)" },
  analysisCard: { margin: spacing(2), maxWidth: 430, borderRadius: radii.xl, backgroundColor: "rgba(3,13,8,.9)", padding: spacing(3), alignItems: "center", gap: spacing(1.25) },
  analysisTitle: { color: "#fff", fontSize: 25, lineHeight: 32, fontWeight: "800", textAlign: "center" },
  analysisText: { color: "#DDE7E0", fontSize: 16, lineHeight: 23, fontWeight: "600", textAlign: "center" },
  resultHeader: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: spacing(1) },
  resultTitleWrap: { flex: 1, gap: 1 },
  resultTitle: { fontSize: 21, lineHeight: 26, fontWeight: "900" },
  resultStatus: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  thumbnailButton: { width: 54, height: 54 },
  thumbnail: { width: 54, height: 54, borderRadius: 17, backgroundColor: "#D6DED8" },
  thumbnailBadge: { position: "absolute", right: -3, bottom: -3, width: 24, height: 24, borderRadius: 12, backgroundColor: "#15543B", borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  conversation: { gap: spacing(1.5), paddingBottom: spacing(2) },
  emptyResult: { minHeight: 180, alignItems: "center", justifyContent: "center", gap: spacing(1) },
  bubbleRow: { width: "100%", flexDirection: "row", alignItems: "flex-end", gap: 8 },
  aiBubbleRow: { justifyContent: "flex-start" },
  userBubbleRow: { justifyContent: "flex-end" },
  aiAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  bubble: { maxWidth: "82%", borderWidth: 1, paddingHorizontal: spacing(1.5), paddingVertical: spacing(1.25), borderRadius: 20 },
  aiBubble: { borderBottomLeftRadius: 6 },
  userBubble: { borderBottomRightRadius: 6 },
  bubbleText: { lineHeight: 26, fontWeight: "500" },
  typingBubble: { minHeight: 48, borderWidth: 1, paddingHorizontal: 16, borderRadius: 20, borderBottomLeftRadius: 6, flexDirection: "row", alignItems: "center", gap: 9 },
  typingText: { fontSize: 14, lineHeight: 19, fontWeight: "700" },
  bottomArea: { gap: spacing(1) },
  voiceStatus: { minHeight: 34, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  recordingDot: { width: 9, height: 9, borderRadius: 5 },
  voiceStatusText: { fontSize: 13, lineHeight: 18, fontWeight: "800" },
  composerRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  composerInput: { flex: 1, minHeight: 58, maxHeight: 118, borderWidth: 1, borderRadius: 19, paddingHorizontal: 15, paddingVertical: 14, fontWeight: "500", textAlignVertical: "top" },
  voiceButton: { width: 58, height: 58, borderRadius: 19, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  sendButton: { width: 58, height: 58, borderRadius: 19, alignItems: "center", justifyContent: "center" },
});
