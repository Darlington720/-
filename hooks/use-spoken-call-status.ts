import { useEffect } from "react";
import { AccessibilityInfo } from "react-native";
import * as Speech from "expo-speech";
import { prepareSpeechGuidanceAudio } from "@/utils/speech-guidance";

export type AssistanceCallStatus =
  | "requesting-permissions"
  | "permission-denied"
  | "connecting"
  | "rematching"
  | "connected"
  | "rejected"
  | "failed";

export const CALL_STATUS_LABELS: Record<AssistanceCallStatus, string> = {
  "requesting-permissions": "Preparing camera and microphone",
  "permission-denied": "Camera and microphone access needed",
  connecting: "Connecting to a volunteer",
  rematching: "Finding another volunteer",
  connected: "Volunteer connected",
  rejected: "No volunteers available",
  failed: "Connection failed",
};

const SPOKEN_STATUS: Partial<Record<AssistanceCallStatus, string>> = {
  "permission-denied": "Camera and microphone access is needed to call a volunteer.",
  connecting: "Connecting to a volunteer.",
  rematching: "The volunteer could not connect. Finding another volunteer.",
  connected: "Volunteer connected.",
  rejected: "We couldn't find any available volunteers right now. Please try again later.",
  failed: "Connection failed.",
};

export function useSpokenCallStatus(
  status: AssistanceCallStatus,
  announceForScreenReader: (message: string) => void,
  enabled = true,
) {
  useEffect(() => {
    const message = SPOKEN_STATUS[status];
    if (!enabled || !message) return;

    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const speakWithRetry = (attempt = 0) => {
      if (!active) return;

      Speech.speak(message, {
        rate: 0.9,
        pitch: 1,
        volume: 1,
        onStopped: () => {
          // iOS may interrupt the first utterance as its permission sheet closes.
          if (active && attempt === 0) {
            retryTimer = setTimeout(() => speakWithRetry(1), 350);
          }
        },
        onError: () => {
          if (active && attempt === 0) {
            retryTimer = setTimeout(() => speakWithRetry(1), 350);
          }
        },
      });
    };

    const speak = async () => {
      await Speech.stop();
      if (!active) return;

      const screenReaderEnabled = await AccessibilityInfo.isScreenReaderEnabled();
      if (!active) return;

      if (screenReaderEnabled) {
        // Wait until VoiceOver has finished handling the native permission sheet.
        retryTimer = setTimeout(() => {
          if (active) announceForScreenReader(message);
        }, 250);
      } else {
        try {
          await prepareSpeechGuidanceAudio();
        } catch {
          // Speech can still work with the system's current audio session.
        }
        if (!active) return;

        // Let the native permission sheet finish dismissing before speaking.
        retryTimer = setTimeout(() => speakWithRetry(), 250);
      }
    };

    void speak();
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      void Speech.stop();
    };
  }, [announceForScreenReader, enabled, status]);
}
