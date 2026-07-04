import { Platform } from "react-native";
import { AudioMode, setAudioModeAsync } from "expo-audio";

type ModeOverrides = Partial<AudioMode>;

const iosDefaults: ModeOverrides = {
  playsInSilentMode: true,
  allowsRecording: true,
  interruptionMode: "doNotMix",
  shouldPlayInBackground: true,
};

const androidDefaults: ModeOverrides = {
  interruptionModeAndroid: "doNotMix",
  shouldPlayInBackground: true,
  shouldRouteThroughEarpiece: false,
};

const sanitizeForPlatform = (mode: ModeOverrides): ModeOverrides => {
  const next = { ...mode };
  if (Platform.OS === "ios") {
    delete next.interruptionModeAndroid;
    delete next.shouldRouteThroughEarpiece;
  } else {
    delete next.interruptionMode;
    delete next.playsInSilentMode;
    delete next.allowsRecording;
  }
  return next;
};

const applyAudioMode = async (overrides: ModeOverrides = {}) => {
  const base = Platform.OS === "ios" ? iosDefaults : androidDefaults;
  const sanitized = sanitizeForPlatform({ ...base, ...overrides });
  await setAudioModeAsync(sanitized);
};

export const initializeAudioSession = async () => {
  try {
    await applyAudioMode();
    return true;
  } catch (error) {
    console.warn("Failed to initialize audio session", error);
    return false;
  }
};

export const enableSpeakerphone = async () => {
  try {
    const overrides =
      Platform.OS === "android" ? { shouldRouteThroughEarpiece: false } : {};
    await applyAudioMode(overrides);
    return true;
  } catch (error) {
    console.warn("Failed to enable speakerphone", error);
    return false;
  }
};

export const disableSpeakerphone = async () => {
  try {
    const overrides =
      Platform.OS === "android" ? { shouldRouteThroughEarpiece: true } : {};
    await applyAudioMode(overrides);
    return true;
  } catch (error) {
    console.warn("Failed to disable speakerphone", error);
    return false;
  }
};

export const reinforceSpeakerphone = async () => {
  // Convenience helper to re-apply the preferred route without toggling state
  try {
    await enableSpeakerphone();
  } catch (error) {
    console.warn("Failed to re-apply speakerphone", error);
  }
};
