import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioProfileType,
  AudioScenarioType,
  CameraDirection,
  ChannelProfileType,
  ClientRoleType,
  ConnectionStateType,
  createAgoraRtcEngine,
  type IRtcEngine,
} from "react-native-agora";
import { type AgoraSession, markAssistanceCallActive, refreshAgoraToken } from "@/lib/api";

export type AgoraCallState = "idle" | "joining" | "waiting" | "connected" | "reconnecting" | "failed";

export function useAgoraCall({
  requestId,
  session,
  perspective,
}: {
  requestId: string | null;
  session: AgoraSession | null;
  perspective: "blind" | "volunteer";
}) {
  const engineRef = useRef<IRtcEngine | null>(null);
  const [state, setState] = useState<AgoraCallState>(session ? "joining" : "idle");
  const [remoteUid, setRemoteUid] = useState(0);
  const [muted, setMuted] = useState(false);
  const appId = session?.appId;
  const channelName = session?.channelName;
  const token = session?.token;
  const uid = session?.uid;
  const tokenRef = useRef(token);
  tokenRef.current = token;

  useEffect(() => {
    const joinToken = tokenRef.current;
    if (!appId || !channelName || !joinToken || !uid || !requestId) return;
    let active = true;
    let joined = false;
    let initialized = false;
    const fail = (stage: string, code?: number, detail?: string) => {
      console.warn(`[Agora] ${stage} failed`, { code, detail, channelName, uid, perspective });
      if (active) setState("failed");
    };
    const engine = createAgoraRtcEngine();

    const onJoin = () => {
      joined = true;
      const speakerResult = engine.setEnableSpeakerphone(true);
      if (speakerResult < 0) console.warn("[Agora] setEnableSpeakerphone(true) failed", { code: speakerResult });
      console.info("[Agora] joined channel", { channelName, uid, perspective });
      if (active) setState((current) => current === "connected" ? current : "waiting");
    };
    const onRemoteJoin = (_connection: unknown, uid: number) => {
      if (!active) return;
      setRemoteUid(uid);
      setState("connected");
      void markAssistanceCallActive(requestId).catch(() => undefined);
    };
    const onRemoteOffline = (_connection: unknown, uid: number) => {
      if (!active) return;
      setRemoteUid((current) => current === uid ? 0 : current);
      setState("reconnecting");
    };
    const onConnectionStateChanged = (_connection: unknown, connectionState: ConnectionStateType, reason: number) => {
      if (!active) return;
      console.info("[Agora] connection state changed", { connectionState, reason, channelName, uid, perspective });
      if (connectionState === ConnectionStateType.ConnectionStateReconnecting) setState("reconnecting");
      if (connectionState === ConnectionStateType.ConnectionStateFailed) setState("failed");
    };
    const onLocalVideoStateChanged = (source: number, videoState: number, reason: number) => {
      console.info("[Agora] local video state changed", { source, videoState, reason, perspective });
      if (active && perspective === "blind" && videoState === 3) setState("failed");
    };
    const onLocalAudioStateChanged = (_connection: unknown, audioState: number, reason: number) => {
      console.info("[Agora] local audio state changed", { audioState, reason, perspective });
      if (active && audioState === 3) fail("local audio", reason);
    };
    const onRemoteAudioStateChanged = (
      _connection: unknown,
      remoteAudioUid: number,
      audioState: number,
      reason: number,
    ) => {
      console.info("[Agora] remote audio state changed", { remoteAudioUid, audioState, reason, perspective });
    };
    const onFirstRemoteAudioFrame = (_connection: unknown, remoteAudioUid: number) => {
      console.info("[Agora] first remote audio frame", { remoteAudioUid, perspective });
    };
    const onTokenWillExpire = async () => {
      try {
        const next = await refreshAgoraToken(requestId);
        const result = engine.renewToken(next.token);
        if (result < 0) fail("renewToken", result);
      } catch {
        fail("refreshAgoraToken");
      }
    };
    const onError = (code: number, message: string) => fail("runtime", code, message);

    engine.addListener("onJoinChannelSuccess", onJoin);
    engine.addListener("onUserJoined", onRemoteJoin);
    engine.addListener("onUserOffline", onRemoteOffline);
    engine.addListener("onConnectionStateChanged", onConnectionStateChanged);
    engine.addListener("onLocalVideoStateChanged", onLocalVideoStateChanged);
    engine.addListener("onLocalAudioStateChanged", onLocalAudioStateChanged);
    engine.addListener("onRemoteAudioStateChanged", onRemoteAudioStateChanged);
    engine.addListener("onFirstRemoteAudioFrame", onFirstRemoteAudioFrame);
    engine.addListener("onTokenPrivilegeWillExpire", onTokenWillExpire);
    engine.addListener("onError", onError);
    engineRef.current = engine;

    let setupTimer: ReturnType<typeof setTimeout> | null = null;
    const cleanup = () => {
      active = false;
      if (setupTimer) clearTimeout(setupTimer);
      try {
        if (initialized && perspective === "blind") engine.stopPreview();
        if (initialized && joined) engine.leaveChannel();
        engine.removeAllListeners();
        if (initialized) engine.release();
      } catch (error) {
        console.warn("[Agora] cleanup failed", error);
      }
      engineRef.current = null;
    };

    const setup = () => {
      if (!active) return;
      try {
        const initializeResult = engine.initialize({ appId, channelProfile: ChannelProfileType.ChannelProfileLiveBroadcasting });
        if (initializeResult < 0) {
          fail("initialize", initializeResult);
          return;
        }
        initialized = true;
        const audioResult = engine.enableAudio();
        const videoResult = engine.enableVideo();
        if (audioResult < 0 || videoResult < 0) {
          fail("enable media", audioResult < 0 ? audioResult : videoResult);
          return;
        }
        const audioProfileResult = engine.setAudioProfile(
          AudioProfileType.AudioProfileSpeechStandard,
          AudioScenarioType.AudioScenarioMeeting,
        );
        const localAudioResult = engine.enableLocalAudio(true);
        const publishAudioResult = engine.muteLocalAudioStream(false);
        const subscribeAudioResult = engine.muteAllRemoteAudioStreams(false);
        const defaultRouteResult = engine.setDefaultAudioRouteToSpeakerphone(true);
        if (localAudioResult < 0) {
          fail("enable microphone", localAudioResult);
          return;
        }
        const optionalAudioResults = {
          audioProfileResult,
          publishAudioResult,
          subscribeAudioResult,
          defaultRouteResult,
        };
        Object.entries(optionalAudioResults).forEach(([setting, result]) => {
          if (result < 0) console.warn(`[Agora] ${setting} failed`, { code: result, perspective });
        });
        if (perspective === "blind") {
          const cameraResult = engine.setCameraCapturerConfiguration({
            cameraDirection: CameraDirection.CameraRear,
            followEncodeDimensionRatio: true,
          });
          if (cameraResult < 0) {
            fail("select rear camera", cameraResult);
            return;
          }
          const localVideoResult = engine.enableLocalVideo(true);
          if (localVideoResult < 0) console.warn("[Agora] enableLocalVideo(true) failed", { code: localVideoResult });
          const previewResult = engine.startPreview();
          if (previewResult < 0) console.warn("[Agora] startPreview failed", { code: previewResult });
        } else {
          const localVideoResult = engine.enableLocalVideo(false);
          if (localVideoResult < 0) console.warn("[Agora] enableLocalVideo(false) failed", { code: localVideoResult });
        }

        setState("joining");
        const joinResult = engine.joinChannel(joinToken, channelName, uid, {
          clientRoleType: ClientRoleType.ClientRoleBroadcaster,
          channelProfile: ChannelProfileType.ChannelProfileLiveBroadcasting,
          publishCameraTrack: perspective === "blind",
          publishMicrophoneTrack: true,
          autoSubscribeAudio: true,
          autoSubscribeVideo: perspective === "volunteer",
        });
        console.info("[Agora] joinChannel requested", { joinResult, channelName, uid, perspective });
        if (joinResult < 0) fail("joinChannel", joinResult);
      } catch (error) {
        fail("setup", undefined, error instanceof Error ? error.message : String(error));
      }
    };

    // Expo Camera owns the Android camera while a caller is waiting. Give its
    // native view time to release the camera after the Agora session appears.
    setupTimer = setTimeout(setup, perspective === "blind" ? 450 : 0);

    return cleanup;
  }, [appId, channelName, perspective, requestId, uid]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    if ((engineRef.current?.muteLocalAudioStream(next) ?? -1) >= 0) setMuted(next);
  }, [muted]);

  return { state, remoteUid, muted, toggleMute };
}
