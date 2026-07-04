import io, { Socket } from "socket.io-client";
import { SIGNALING_URL } from "@/lib/config";

let socket: Socket | null = null;

export function getSocket() {
  if (!socket) {
    socket = io(SIGNALING_URL, {
      transports: ["websocket"],
    });
  }
  return socket;
}

export function setPresenceOnline(
  payload: string | { userId: string; role?: string; language?: string }
) {
  const s = getSocket();
  const emit = () => s.emit("presence:online", payload);
  if (s.connected) emit();
  else s.once("connect", emit);
}
