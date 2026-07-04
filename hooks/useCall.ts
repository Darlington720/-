import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  mediaDevices,
  MediaStream,
  MediaStreamTrack,
  RTCPeerConnection,
  RTCRtpSender,
} from "react-native-webrtc";
import { AppState, AppStateStatus, Platform } from "react-native";
import * as Device from "expo-device";
import { getSocket } from "@/lib/signaling";
import { ICE_SERVERS } from "@/lib/config";
import {
  enableSpeakerphone,
  initializeAudioSession,
} from "@/utils/audio-utils";

type Maybe<T> = T | null;

export type UseCallState = {
  connected: boolean;
  calling: boolean;
  localStream: Maybe<MediaStream>;
  remoteStream: Maybe<MediaStream>;
  error: Maybe<string>;
};

export type CallStats = {
  localAudio: boolean;
  remoteAudio: boolean;
  inboundAudioBytes?: number;
  outboundAudioBytes?: number;
  remoteAudioLevel?: number;
};

type AdjustableAudioTrack = MediaStreamTrack & {
  _setVolume?: (value: number) => void;
};

const clampGain = (value: number) => Math.min(10, Math.max(0.1, value));
const LOCAL_AUDIO_GAIN = clampGain(
  Platform.select({ ios: 2.4, android: 3.6, default: 1 }) ?? 1
);
const REMOTE_AUDIO_GAIN = clampGain(
  Platform.select({ ios: 2.0, android: 3.0, default: 1 }) ?? 1
);
const VIDEO_CONSTRAINTS = {
  facingMode: "environment",
  width: { ideal: 640 },
  height: { ideal: 480 },
  frameRate: { ideal: 15, max: 24 },
} as const;
const AUDIO_CONSTRAINTS = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
} as const;
let cameraAvailableAfter = 0;

const createCallId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const boostTrackVolume = (track?: MediaStreamTrack | null, gain = 1) => {
  if (!track || track.kind !== "audio" || !Number.isFinite(gain)) return;
  const maybeSetVolume = (track as AdjustableAudioTrack)._setVolume;
  if (typeof maybeSetVolume === "function") {
    try {
      maybeSetVolume(clampGain(gain));
    } catch (err) {
      console.warn("Failed to adjust track volume", err);
    }
  }
};

const boostStreamAudio = (stream?: MediaStream | null, gain = 1) => {
  stream?.getAudioTracks?.().forEach((track) => boostTrackVolume(track, gain));
};

const releaseMediaStream = (stream?: MediaStream | null) => {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {}
  });
  try {
    stream.release();
    cameraAvailableAfter = Math.max(cameraAvailableAfter, Date.now() + 750);
  } catch (err) {
    console.warn("Failed to release local media stream", err);
  }
};

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export function useCall(myUserId: string | undefined) {
  const socket = useMemo(() => getSocket(), []);
  const speakerOnRef = useRef(false);
  const skipAudioSession =
    Platform.OS === "android" && Device.isDevice === false;

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const videoSenderRef = useRef<RTCRtpSender | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const callIdRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const cleaningUpRef = useRef(false);
  const mediaRequestRef = useRef<Promise<MediaStream> | null>(null);
  const mediaGenerationRef = useRef(0);
  const cameraRestartingRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const foregroundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [state, setState] = useState<UseCallState>({
    connected: false,
    calling: false,
    localStream: null,
    remoteStream: null,
    error: null,
  });
  const [pcEpoch, setPcEpoch] = useState(0);

  useEffect(() => {
    if (skipAudioSession) return;
    let cancelled = false;
    const configure = async () => {
      try {
        await initializeAudioSession();
        if (cancelled) return;
        const success = await enableSpeakerphone();
        if (!cancelled) speakerOnRef.current = success;
      } catch (err) {
        console.warn("Audio configuration failed", err);
      }
    };
    configure();

    const interval = setInterval(() => {
      if (speakerOnRef.current) {
        enableSpeakerphone().catch((err) =>
          console.debug("Re-applying speakerphone failed", err)
        );
      }
    }, 1500);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [skipAudioSession]);

  useEffect(() => {
    if (!state.remoteStream || skipAudioSession) return;
    enableSpeakerphone().catch((err) =>
      console.debug("Speaker reinforcement error", err)
    );
  }, [state.remoteStream, skipAudioSession]);

  // Prepare RTCPeerConnection (lazy)
  const ensurePeer = useCallback(() => {
    if (pcRef.current) return pcRef.current;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    const assignUnsafeHandler = (key: string, handler: any) => {
      try {
        (pc as any)[key] = handler;
      } catch {}
    };

    assignUnsafeHandler("onconnectionstatechange", () => {
      setState((s) => ({
        ...s,
        connected: pc.connectionState === "connected",
      }));
    });

    assignUnsafeHandler("oniceconnectionstatechange", () => {
      const st = pc.iceConnectionState;
      if (st === "failed") {
        console.warn("ICE connection failed; consider restarting call");
      }
    });

    assignUnsafeHandler("onnegotiationneeded", () => {
      console.log("PeerConnection negotiation needed");
    });

    assignUnsafeHandler("onicecandidate", (e: any) => {
      // We will emit candidates when we know the target in startCall/offer handler
      // The emission itself is handled by startCall/answer flows.
    });

    assignUnsafeHandler("ontrack", (event: any) => {
      // Some platforms provide empty streams array; construct one if needed
      let stream = event.streams && event.streams[0];
      boostTrackVolume(event.track, REMOTE_AUDIO_GAIN);
      if (!stream) {
        try {
          const ms = new MediaStream();
          // @ts-ignore addTrack signature
          ms.addTrack(event.track);
          stream = ms;
        } catch {}
      }
      if (stream) {
        boostStreamAudio(stream, REMOTE_AUDIO_GAIN);
        remoteStreamRef.current = stream;
        setState((s) => ({ ...s, remoteStream: stream }));
      }
    });

    pcRef.current = pc;
    try {
      setPcEpoch((e) => e + 1);
    } catch {}
    return pc;
  }, []);

  // Acquire media
  const getMedia = useCallback(async () => {
    if (localStreamRef.current) return localStreamRef.current;
    if (mediaRequestRef.current) return mediaRequestRef.current;

    const generation = mediaGenerationRef.current;
    const request = (async () => {
      try {
        const cameraDelay = cameraAvailableAfter - Date.now();
        if (cameraDelay > 0) await wait(cameraDelay);

        let stream: MediaStream;
        try {
          stream = await mediaDevices.getUserMedia({
            video: VIDEO_CONSTRAINTS,
            audio: AUDIO_CONSTRAINTS as any,
          });
        } catch (error) {
          if (Device.isDevice !== false) throw error;
          stream = await mediaDevices.getUserMedia({
            video: false,
            audio: AUDIO_CONSTRAINTS as any,
          });
        }

        if (
          generation !== mediaGenerationRef.current ||
          cleaningUpRef.current
        ) {
          releaseMediaStream(stream);
          throw new Error("Camera request was cancelled");
        }

        boostStreamAudio(stream, LOCAL_AUDIO_GAIN);
        localStreamRef.current = stream;
        if (mountedRef.current) {
          setState((s) => ({ ...s, localStream: stream }));
        }
        return stream;
      } finally {
        if (mediaGenerationRef.current === generation) {
          mediaRequestRef.current = null;
        }
      }
    })();

    mediaRequestRef.current = request;
    return request;
  }, []);

  // const addLocalTracks = useCallback(
  //   async (pc: RTCPeerConnection) => {
  //     const stream = localStreamRef.current ?? (await getMedia());
  //     stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  //   },
  //   [getMedia]
  // );

  const addLocalTracks = useCallback(
    async (pc: RTCPeerConnection) => {
      const stream = localStreamRef.current ?? (await getMedia());
      boostStreamAudio(stream, LOCAL_AUDIO_GAIN);
      console.log(
        "Stream tracks added:",
        stream.getTracks().map((t) => ({
          kind: t.kind,
          enabled: t.enabled,
          readyState: t.readyState,
        }))
      ); // Check for video track
      stream.getTracks().forEach((t) => {
        console.log("Adding track:", t.kind);
        pc.addTrack(t, stream);
      });
      videoSenderRef.current =
        pc.getSenders().find((sender) => sender.track?.kind === "video") ??
        null;
      console.log(
        "PC senders after add:",
        pc.getSenders().map((s) => s.track?.kind)
      ); // Verify added

      // Nudge audio encoding parameters for better audibility where supported
      try {
        const audioSender = pc
          .getSenders()
          .find((s) => s.track?.kind === "audio");
        // Some platforms expose getParameters()/setParameters
        const params: any = audioSender?.getParameters?.();
        if (audioSender && params) {
          const enc = (
            params.encodings && params.encodings.length
              ? params.encodings
              : [{}]
          ) as any[];
          // Modest bump — many mobile networks are fine with 32–64 kbps for Opus
          enc[0] = { ...(enc[0] || {}), maxBitrate: 64000 };
          params.encodings = enc;
          await audioSender.setParameters?.(params);
        }
      } catch {}
    },
    [getMedia]
  );

  // Start a call (send offer)
  const startCall = useCallback(
    async (targetId: string) => {
      console.log("starting call to:", targetId);
      if (!myUserId) return;
      try {
        setState((s) => ({ ...s, calling: true, error: null }));
        const pc = ensurePeer();
        const callId = createCallId();
        callIdRef.current = callId;

        await addLocalTracks(pc);

        // Wire ICE emission with targetId context
        (pc as any).onicecandidate = (e: any) => {
          if (e.candidate)
            socket.emit("call:ice", {
              targetId,
              callId,
              candidate: e.candidate,
            });
        };

        peerIdRef.current = targetId;
        // Make sure we indicate we want to receive remote media as well
        // (helps certain platforms)
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        socket.emit("call:init", { targetId, callId, sdp: offer });
      } catch (e: any) {
        setState((s) => ({
          ...s,
          calling: false,
          error: String(e?.message || e),
        }));
      }
    },
    [addLocalTracks, ensurePeer, myUserId, socket]
  );

  const restartLocalVideo = useCallback(async () => {
    const pc = pcRef.current;
    const stream = localStreamRef.current;
    if (!pc || !stream || cameraRestartingRef.current) return;

    const oldTrack = stream.getVideoTracks()[0];
    const videoSender =
      videoSenderRef.current ??
      pc.getSenders().find((sender) => sender.track?.kind === "video");
    if (!videoSender) return;
    videoSenderRef.current = videoSender;

    const generation = mediaGenerationRef.current;
    cameraRestartingRef.current = true;
    let cameraStream: MediaStream | null = null;
    try {
      await videoSender.replaceTrack(null);
      if (oldTrack) {
        stream.removeTrack(oldTrack);
        oldTrack.stop();
        oldTrack.release();
      }

      // Give the native camera session time to finish before opening it again.
      await wait(250);
      try {
        cameraStream = await mediaDevices.getUserMedia({
          video: VIDEO_CONSTRAINTS,
          audio: false,
        });
      } catch {
        await wait(500);
        cameraStream = await mediaDevices.getUserMedia({
          video: VIDEO_CONSTRAINTS,
          audio: false,
        });
      }

      const freshTrack = cameraStream.getVideoTracks()[0];
      if (!freshTrack) throw new Error("Camera returned no video track");
      if (
        generation !== mediaGenerationRef.current ||
        pcRef.current !== pc ||
        cleaningUpRef.current
      ) {
        releaseMediaStream(cameraStream);
        cameraStream = null;
        return;
      }

      await videoSender.replaceTrack(freshTrack);
      stream.addTrack(freshTrack);
      cameraStream.removeTrack(freshTrack);
      cameraStream.release(false);
      cameraStream = null;

      if (mountedRef.current) {
        setState((s) => ({ ...s, localStream: stream, error: null }));
      }
    } catch (error) {
      releaseMediaStream(cameraStream);
      if (mountedRef.current) {
        setState((s) => ({
          ...s,
          error: `Unable to resume camera: ${String(
            (error as any)?.message || error
          )}`,
        }));
      }
    } finally {
      if (generation === mediaGenerationRef.current) {
        cameraRestartingRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const previousState = appStateRef.current;
      appStateRef.current = nextState;

      if (nextState === "background" || nextState === "inactive") {
        localStreamRef.current?.getVideoTracks().forEach((track) => {
          track.enabled = false;
        });
        return;
      }

      if (
        nextState === "active" &&
        (previousState === "background" || previousState === "inactive") &&
        pcRef.current &&
        localStreamRef.current
      ) {
        if (foregroundTimerRef.current) {
          clearTimeout(foregroundTimerRef.current);
        }
        foregroundTimerRef.current = setTimeout(() => {
          foregroundTimerRef.current = null;
          restartLocalVideo();
        }, 300);
      }
    });

    return () => subscription.remove();
  }, [restartLocalVideo]);

  const notifyRemoteEnd = useCallback(
    (targetId: string, callId: string | null) => {
      socket.timeout(4000).emit(
        "call:end",
        { targetId, callId },
        (error: Error | null, result?: { delivered?: number }) => {
          if (error || !result?.delivered) {
            console.warn("Remote hangup was not acknowledged", error);
          }
        }
      );
    },
    [socket]
  );

  const cleanupCall = useCallback(
    (notifyRemote: boolean) => {
      if (cleaningUpRef.current) return;
      cleaningUpRef.current = true;
      mediaGenerationRef.current += 1;
      mediaRequestRef.current = null;
      cameraRestartingRef.current = false;
      if (foregroundTimerRef.current) {
        clearTimeout(foregroundTimerRef.current);
        foregroundTimerRef.current = null;
      }
      if (disconnectTimerRef.current) {
        clearTimeout(disconnectTimerRef.current);
        disconnectTimerRef.current = null;
      }

      const peerId = peerIdRef.current;
      const callId = callIdRef.current;
      peerIdRef.current = null;
      callIdRef.current = null;
      if (notifyRemote && peerId) {
        notifyRemoteEnd(peerId, callId);
      }

      const pc = pcRef.current;
      pcRef.current = null;
      videoSenderRef.current = null;
      const localStream = localStreamRef.current;
      localStreamRef.current = null;
      remoteStreamRef.current = null;
      if (pc) {
        try {
          pc.getSenders().forEach((sender) => {
            try {
              pc.removeTrack(sender);
            } catch {}
          });
          // @ts-ignore react-native-webrtc event handler properties accept null
          pc.onicecandidate = null;
          // @ts-ignore react-native-webrtc event handler properties accept null
          pc.ontrack = null;
          // @ts-ignore react-native-webrtc event handler properties accept null
          pc.onconnectionstatechange = null;
          // @ts-ignore react-native-webrtc event handler properties accept null
          pc.oniceconnectionstatechange = null;
        } catch (err) {
          console.warn("Failed to detach peer connection tracks", err);
        }
      }

      releaseMediaStream(localStream);
      if (pc) {
        try {
          pc.close();
        } catch (err) {
          console.warn("Failed to close peer connection", err);
        }
      }

      if (mountedRef.current) {
        setState((s) => ({
          ...s,
          calling: false,
          connected: false,
          localStream: null,
          remoteStream: null,
          error: null,
        }));
      }
      cleaningUpRef.current = false;
    },
    [notifyRemoteEnd]
  );

  // Cleanup and end call
  const endCall = useCallback(() => {
    cleanupCall(true);
  }, [cleanupCall]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupCall(true);
    };
  }, [cleanupCall]);

  // Lightweight stats snapshot to help debug audio flow
  const getStatsSnapshot = useCallback(async (): Promise<CallStats> => {
    const pc = pcRef.current;
    const out: CallStats = {
      localAudio: !!localStreamRef.current?.getAudioTracks?.().length,
      remoteAudio: !!remoteStreamRef.current?.getAudioTracks?.().length,
    };
    if (!pc?.getStats) return out;
    try {
      // Some platforms return a Map-like; normalize by iterating values()
      const stats: any = await pc.getStats();
      const values: any[] = Array.from(stats.values ? stats.values() : stats);
      for (const r of values) {
        if (
          (r.type === "inbound-rtp" ||
            r.type === "track" ||
            r.type === "media-source") &&
          (r.kind === "audio" || r.mediaType === "audio")
        ) {
          if (r.bytesReceived != null) out.inboundAudioBytes = r.bytesReceived;
          if (r.audioLevel != null) out.remoteAudioLevel = r.audioLevel;
          if (r.totalAudioEnergy != null && out.remoteAudioLevel == null)
            out.remoteAudioLevel = r.totalAudioEnergy; // coarse fallback
        }
        if (
          (r.type === "outbound-rtp" ||
            r.type === "track" ||
            r.type === "media-source") &&
          (r.kind === "audio" || r.mediaType === "audio")
        ) {
          if (r.bytesSent != null) out.outboundAudioBytes = r.bytesSent;
        }
      }
    } catch {}
    return out;
  }, []);

  // Socket lifecycle
  useEffect(() => {
    const announcePresence = () => {
      if (myUserId) socket.emit("presence:online", myUserId);
    };
    const onConnect = () => {
      setState((s) => ({ ...s, connected: true }));
      announcePresence();
    };
    const onDisconnect = () => setState((s) => ({ ...s, connected: false }));
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) announcePresence();
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, [socket, myUserId]);

  // Auto-end when peer connection drops
  useEffect(() => {
    const pc = pcRef.current;
    if (!pc) return;
    const clearDisconnectTimer = () => {
      if (disconnectTimerRef.current) {
        clearTimeout(disconnectTimerRef.current);
        disconnectTimerRef.current = null;
      }
    };
    const scheduleDisconnectFallback = () => {
      if (
        appStateRef.current !== "active" ||
        disconnectTimerRef.current
      ) {
        return;
      }
      disconnectTimerRef.current = setTimeout(() => {
        disconnectTimerRef.current = null;
        if (
          pcRef.current === pc &&
          (pc.connectionState === "disconnected" ||
            pc.iceConnectionState === "disconnected")
        ) {
          endCall();
        }
      }, 12000);
    };
    const onConn = () => {
      const st = pc.connectionState as any;
      setState((s) => ({ ...s, connected: st === "connected" }));
      if (st === "connected") clearDisconnectTimer();
      if (st === "disconnected") scheduleDisconnectFallback();
      if (st === "failed" || st === "closed") {
        endCall();
      }
    };
    const onIce = () => {
      const st = pc.iceConnectionState as any;
      if (st === "connected" || st === "completed") clearDisconnectTimer();
      if (st === "disconnected") scheduleDisconnectFallback();
      if (st === "failed" || st === "closed") {
        endCall();
      }
    };
    (pc as any).addEventListener?.("connectionstatechange", onConn);
    // RN-webrtc supports property assignment too
    // @ts-ignore
    pc.onconnectionstatechange = onConn;
    (pc as any).addEventListener?.("iceconnectionstatechange", onIce);
    // @ts-ignore
    pc.oniceconnectionstatechange = onIce;
    return () => {
      clearDisconnectTimer();
      // @ts-ignore
      if (pc) {
        // Clear handlers
        // @ts-ignore
        pc.onconnectionstatechange = null;
        // @ts-ignore
        pc.oniceconnectionstatechange = null;
      }
    };
  }, [endCall, pcEpoch]);

  // Signaling handlers (mounted independent of myUserId to avoid race on offers)
  useEffect(() => {
    const onOffer = async ({
      from,
      callId,
      sdp,
    }: {
      from: string;
      callId?: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      try {
        setState((s) => ({ ...s, calling: true, error: null }));
        const activeCallId = callId || createCallId();
        callIdRef.current = activeCallId;
        const pc = ensurePeer();
        await pc.setRemoteDescription(sdp as any);

        // Ensure we can receive video/audio even if we don't send any
        try {
          const hasVideoSender =
            !!localStreamRef.current?.getVideoTracks?.().length;
          const hasAudioSender =
            !!localStreamRef.current?.getAudioTracks?.().length;
          // If we don't have a local video track (e.g., emulator), add a recvonly transceiver
          if (!hasVideoSender) {
            pc.addTransceiver("video", {
              direction: "recvonly" as RTCRtpTransceiverDirection,
            });
          }
          if (!hasAudioSender) {
            pc.addTransceiver("audio", {
              direction: "recvonly" as RTCRtpTransceiverDirection,
            });
          }
        } catch {}

        await addLocalTracks(pc);

        // wire ICE for the caller
        (pc as any).onicecandidate = (e: any) => {
          if (e.candidate)
            socket.emit("call:ice", {
              targetId: from,
              callId: activeCallId,
              candidate: e.candidate,
            });
        };

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("call:answer", {
          targetId: from,
          callId: activeCallId,
          sdp: answer,
        });
        peerIdRef.current = from;
      } catch (e) {
        setState((s) => ({ ...s, error: String((e as any)?.message || e) }));
      }
    };

    const onAnswer = async ({
      callId,
      sdp,
    }: {
      from: string;
      callId?: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      try {
        if (
          callId &&
          callIdRef.current &&
          callId !== callIdRef.current
        ) {
          return;
        }
        const pc = ensurePeer();
        await pc.setRemoteDescription(sdp as any);
      } catch (e) {
        setState((s) => ({ ...s, error: String((e as any)?.message || e) }));
      }
    };

    const onIce = async ({
      callId,
      candidate,
    }: {
      from: string;
      callId?: string;
      candidate?: RTCIceCandidateInit;
    }) => {
      try {
        if (
          callId &&
          callIdRef.current &&
          callId !== callIdRef.current
        ) {
          return;
        }
        if (candidate) await ensurePeer().addIceCandidate(candidate);
      } catch (e) {
        setState((s) => ({ ...s, error: String((e as any)?.message || e) }));
      }
    };

    socket.on("call:offer", onOffer);
    socket.on("call:answer", onAnswer);
    socket.on("call:ice", onIce);
    const onRemoteEnd = (
      payload: { from?: string; callId?: string },
      acknowledge?: (result: { received: true }) => void
    ) => {
      acknowledge?.({ received: true });
      if (
        payload.callId &&
        callIdRef.current &&
        payload.callId !== callIdRef.current
      ) {
        return;
      }
      peerIdRef.current = null;
      callIdRef.current = null;
      cleanupCall(false);
    };
    socket.on("call:end", onRemoteEnd);
    return () => {
      socket.off("call:offer", onOffer);
      socket.off("call:answer", onAnswer);
      socket.off("call:ice", onIce);
      socket.off("call:end", onRemoteEnd);
    };
  }, [socket, ensurePeer, addLocalTracks, cleanupCall]);

  return {
    ...state,
    startCall,
    endCall,
    getStatsSnapshot,
  } as const;
}
