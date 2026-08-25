import { setAudioModeAsync } from "expo-audio";

/**
 * Gives spoken guidance a playback-first audio session.
 * The eventual call provider can replace this mode when it starts capturing audio.
 */
export async function prepareSpeechGuidanceAudio() {
  await setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    shouldPlayInBackground: false,
    shouldRouteThroughEarpiece: false,
    interruptionMode: "duckOthers",
  });
}
