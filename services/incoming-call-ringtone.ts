import { createAudioPlayer, setAudioModeAsync } from "expo-audio";

// Keep one native player for the lifetime of the app. This avoids racing a
// component-owned player's automatic release while an incoming screen closes.
const trustedEyesCallSound = require("../assets/sounds/trusted_eyes_call.wav");
const ringtonePlayer = createAudioPlayer(trustedEyesCallSound);
let operation = 0;

ringtonePlayer.loop = true;

export async function startIncomingCallRingtone() {
  const currentOperation = ++operation;
  try {
    await setAudioModeAsync({
      interruptionMode: "doNotMix",
      playsInSilentMode: true,
      shouldPlayInBackground: true,
    });
    if (currentOperation !== operation) return;
    ringtonePlayer.pause();
    await ringtonePlayer.seekTo(0);
    if (currentOperation !== operation) return;
    ringtonePlayer.play();
  } catch (error) {
    if (currentOperation === operation) {
      console.warn("TrustedEyes ringtone unavailable", error);
    }
  }
}

export async function stopIncomingCallRingtone() {
  ++operation;
  try {
    ringtonePlayer.pause();
    await ringtonePlayer.seekTo(0);
  } catch (error) {
    console.warn("Could not stop TrustedEyes ringtone", error);
  }
}
