export const SIGNALING_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() || "http://89.233.107.174:3030";

const STUN_URL =
  process.env.EXPO_PUBLIC_STUN_URL?.trim() ||
  "stun:stun.l.google.com:19302";
const TURN_URLS_RAW =
  process.env.EXPO_PUBLIC_TURN_URLS?.trim() ||
  process.env.EXPO_PUBLIC_TURN_URL?.trim() ||
  "";
const TURN_URLS = TURN_URLS_RAW.split(",")
  .map((url) => url.trim())
  .filter(Boolean);
const TURN_USERNAME = process.env.EXPO_PUBLIC_TURN_USERNAME?.trim();
const TURN_CREDENTIAL = process.env.EXPO_PUBLIC_TURN_CREDENTIAL?.trim();

export const ICE_SERVERS: RTCIceServer[] = [
  { urls: STUN_URL },
  ...(TURN_URLS.length > 0 && TURN_USERNAME && TURN_CREDENTIAL
    ? [
        {
          urls: TURN_URLS,
          username: TURN_USERNAME,
          credential: TURN_CREDENTIAL,
        } as RTCIceServer,
      ]
    : []),
];
