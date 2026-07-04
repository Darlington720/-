export const SIGNALING_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() || "http://89.233.107.174:3030";

const STUN_URL =
  process.env.EXPO_PUBLIC_STUN_URL?.trim() ||
  "stun:89.233.107.174:3478";
const TURN_URLS_RAW =
  process.env.EXPO_PUBLIC_TURN_URLS?.trim() ||
  process.env.EXPO_PUBLIC_TURN_URL?.trim() ||
  "turn:89.233.107.174:3478?transport=udp,turn:89.233.107.174:3478?transport=tcp";
const TURN_URLS = TURN_URLS_RAW.split(",")
  .map((url) => url.trim())
  .filter(Boolean);
const TURN_USERNAME =
  process.env.EXPO_PUBLIC_TURN_USERNAME?.trim() || "trusted_eyes";
const TURN_CREDENTIAL =
  process.env.EXPO_PUBLIC_TURN_CREDENTIAL?.trim() ||
  "13a8afeb14f0ee1f7cffdefc8330929df02109f6f00df04d398b86a77a15d2d2";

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
