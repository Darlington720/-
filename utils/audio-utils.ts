import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from "expo-av";

export const initializeAudioSession = async () => {
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      interruptionModeIOS: InterruptionModeIOS.DoNotMix,
      interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
      playThroughEarpieceAndroid: false,
    });
    return true;
  } catch (error) {
    console.warn("Failed to initialize audio session", error);
    return false;
  }
};

export const enableSpeakerphone = async () => {
  try {
    await Audio.setAudioModeAsync({
      playThroughEarpieceAndroid: false,
    });
    return true;
  } catch (error) {
    console.warn("Failed to enable speakerphone", error);
    return false;
  }
};

export const disableSpeakerphone = async () => {
  try {
    await Audio.setAudioModeAsync({
      playThroughEarpieceAndroid: true,
    });
    return true;
  } catch (error) {
    console.warn("Failed to disable speakerphone", error);
    return false;
  }
};

export const reinforceSpeakerphone = async () => {
  enableSpeakerphone();
};

export const stopAudioSession = async () => {
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
    });
    return true;
  } catch (error) {
    console.warn("Failed to stop audio session", error);
    return false;
  }
};
