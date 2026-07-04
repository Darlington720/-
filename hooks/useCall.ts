import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  mediaDevices,
  MediaStream,
  MediaStreamTrack,
  RTCPeerConnection,
} from "react-native-webrtc";
import { Platform } from "react-native";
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

export function useCall(myUserId: string | undefined) {
  const socket = useMemo(() => getSocket(), []);
  const speakerOnRef = useRef(false);
  const skipAudioSession =
    Platform.OS === "android" && Device.isDevice === false;

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const processedStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const cleaningUpRef = useRef(false);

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
    try {
      const stream = await mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15, max: 24 },
        },
        // Enable common audio processing to improve loudness and clarity
        // Support varies by platform, but modern RN WebRTC forwards these to libwebrtc
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        } as any,
      });
      boostStreamAudio(stream, LOCAL_AUDIO_GAIN);
      localStreamRef.current = stream;
      setState((s) => ({ ...s, localStream: stream }));
      return stream;
    } catch (e) {
      // Fallback for emulators without a camera: audio-only
      const stream = await mediaDevices.getUserMedia({
        video: false,
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        } as any,
      });
      boostStreamAudio(stream, LOCAL_AUDIO_GAIN);
      localStreamRef.current = stream;
      setState((s) => ({ ...s, localStream: stream }));
      return stream;
    }
  }, []);

  const createAmplifiedStream = useCallback(
    (srcStream: MediaStream, gain = 1.6): MediaStream => {
      try {
        const AudioCtx =
          (globalThis as any).AudioContext ||
          (globalThis as any).webkitAudioContext;
        if (!AudioCtx) return srcStream;

        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(srcStream);
        const gainNode = ctx.createGain();
        gainNode.gain.value = gain;
        source.connect(gainNode);
        const dest = ctx.createMediaStreamDestination();
        gainNode.connect(dest);
        return dest.stream;
      } catch (err) {
        console.debug("WebAudio amplification unavailable", err);
        return srcStream;
      }
    },
    []
  );

  // const addLocalTracks = useCallback(
  //   async (pc: RTCPeerConnection) => {
  //     const stream = localStreamRef.current ?? (await getMedia());
  //     stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  //   },
  //   [getMedia]
  // );

  const addLocalTracks = useCallback(
    async (pc: RTCPeerConnection) => {
      const original = localStreamRef.current ?? (await getMedia());
      const stream = createAmplifiedStream(original, 1.6);
      boostStreamAudio(stream, LOCAL_AUDIO_GAIN);
      processedStreamRef.current = stream !== original ? stream : original;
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

        await addLocalTracks(pc);

        // Wire ICE emission with targetId context
        (pc as any).onicecandidate = (e: any) => {
          if (e.candidate)
            socket.emit("call:ice", { targetId, candidate: e.candidate });
        };

        peerIdRef.current = targetId;
        // Make sure we indicate we want to receive remote media as well
        // (helps certain platforms)
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        socket.emit("call:init", { targetId, sdp: offer });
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

  const cleanupCall = useCallback(
    (notifyRemote: boolean) => {
      if (cleaningUpRef.current) return;
      cleaningUpRef.current = true;

      const peerId = peerIdRef.current;
      peerIdRef.current = null;
      if (notifyRemote && peerId) {
        socket.emit("call:end", { targetId: peerId });
      }

      const pc = pcRef.current;
      pcRef.current = null;
      if (pc) {
        try {
          // @ts-ignore react-native-webrtc event handler properties accept null
          pc.onicecandidate = null;
          // @ts-ignore react-native-webrtc event handler properties accept null
          pc.ontrack = null;
          // @ts-ignore react-native-webrtc event handler properties accept null
          pc.onconnectionstatechange = null;
          // @ts-ignore react-native-webrtc event handler properties accept null
          pc.oniceconnectionstatechange = null;
          pc.close();
        } catch (err) {
          console.warn("Failed to close peer connection", err);
        }
      }

      // stop() alone does not free the native camera in react-native-webrtc.
      // Release stream containers and each unique local track explicitly.
      const streams = [
        localStreamRef.current,
        processedStreamRef.current,
      ].filter((stream): stream is MediaStream => stream != null);
      const uniqueStreams = [...new Set(streams)];
      const uniqueTracks = new Map<string, MediaStreamTrack>();
      uniqueStreams.forEach((stream) => {
        stream.getTracks().forEach((track) => {
          uniqueTracks.set(track.id, track);
          try {
            track.stop();
          } catch {}
        });
        try {
          stream.release(false);
        } catch (err) {
          console.warn("Failed to release local media stream", err);
        }
      });
      uniqueTracks.forEach((track) => {
        try {
          track.release();
        } catch {}
      });

      localStreamRef.current = null;
      processedStreamRef.current = null;
      remoteStreamRef.current = null;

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
    [socket]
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
    const onConnect = () => setState((s) => ({ ...s, connected: true }));
    const onDisconnect = () => setState((s) => ({ ...s, connected: false }));
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    if (myUserId) socket.emit("presence:online", myUserId);
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, [socket, myUserId]);

  // Auto-end when peer connection drops
  useEffect(() => {
    const pc = pcRef.current;
    if (!pc) return;
    const onConn = () => {
      const st = pc.connectionState as any;
      if (st === "disconnected" || st === "failed" || st === "closed") {
        endCall();
      }
    };
    const onIce = () => {
      const st = pc.iceConnectionState as any;
      if (st === "disconnected" || st === "failed" || st === "closed") {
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
      sdp,
    }: {
      from: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      try {
        setState((s) => ({ ...s, calling: true, error: null }));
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
            socket.emit("call:ice", { targetId: from, candidate: e.candidate });
        };

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("call:answer", { targetId: from, sdp: answer });
        peerIdRef.current = from;
      } catch (e) {
        setState((s) => ({ ...s, error: String((e as any)?.message || e) }));
      }
    };

    const onAnswer = async ({
      sdp,
    }: {
      from: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      try {
        const pc = ensurePeer();
        await pc.setRemoteDescription(sdp as any);
      } catch (e) {
        setState((s) => ({ ...s, error: String((e as any)?.message || e) }));
      }
    };

    const onIce = async ({
      candidate,
    }: {
      from: string;
      candidate?: RTCIceCandidateInit;
    }) => {
      try {
        if (candidate) await ensurePeer().addIceCandidate(candidate);
      } catch (e) {
        setState((s) => ({ ...s, error: String((e as any)?.message || e) }));
      }
    };

    socket.on("call:offer", onOffer);
    socket.on("call:answer", onAnswer);
    socket.on("call:ice", onIce);
    const onRemoteEnd = () => {
      peerIdRef.current = null;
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
