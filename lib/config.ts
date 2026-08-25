export const SIGNALING_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || "http://192.168.100.150:3030"
).replace(/\/+$/, "");

export const PRIVACY_POLICY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim() ||
  "https://8techpay.com/pwd_api/privacy";

export const ACCOUNT_DELETION_URL =
  process.env.EXPO_PUBLIC_ACCOUNT_DELETION_URL?.trim() ||
  "https://8techpay.com/pwd_api/account-deletion";

const DEVELOPMENT_GRAPHQL_URL = "http://192.168.100.150:3030/graphql";

export const GRAPHQL_URL = (
  process.env.EXPO_PUBLIC_GRAPHQL_URL?.trim() ||
  (__DEV__ ? DEVELOPMENT_GRAPHQL_URL : `${SIGNALING_URL}/graphql`)
).replace(/\/+$/, "");

const signalingParts = SIGNALING_URL.match(/^(https?:\/\/[^/]+)(\/.*)?$/);
export const SIGNALING_SOCKET_URL = signalingParts?.[1] || SIGNALING_URL;
const signalingBasePath = (signalingParts?.[2] || "").replace(/\/+$/, "");
export const SIGNALING_SOCKET_PATH = `${signalingBasePath}/socket.io`;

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
  process.env.EXPO_PUBLIC_TURN_USERNAME?.trim() || "";
const TURN_CREDENTIAL =
  process.env.EXPO_PUBLIC_TURN_CREDENTIAL?.trim() || "";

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
