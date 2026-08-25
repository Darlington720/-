import notifee, {
  AndroidCategory,
  AndroidImportance,
  AndroidVisibility,
  EventType,
  type Event,
  type InitialNotification,
} from "react-native-notify-kit";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// Channel behaviour is immutable once Android creates it. Use a new ID when
// changing call-alert behaviour so existing installations receive the fix.
export const nativeCallChannelId = "trusted-eyes-calls-v2";
const notificationPrefix = "trusted-eyes-call-";
const pendingActionKey = "trusted-eyes-pending-call-action";
const callTimeoutMs = 35_000;

export type NativeCallEventType =
  | "assistance_request"
  | "assistance_request_claimed"
  | "assistance_request_cancelled"
  | "assistance_request_expired";

export type NativeCallData = {
  type: NativeCallEventType;
  requestId: string;
  title?: string;
  body?: string;
};

export type NativeCallAction = "answer" | "decline" | "open-call";

export function nativeCallNotificationId(requestId: string) {
  return `${notificationPrefix}${requestId}`;
}

export function parseNativeCallData(input: unknown): NativeCallData | null {
  if (!input || typeof input !== "object") return null;
  let value = input as Record<string, unknown>;
  if (typeof value.dataString === "string") {
    try {
      value = JSON.parse(value.dataString) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  const type = value.type;
  const requestId = value.requestId;
  if (
    typeof requestId !== "string" ||
    typeof type !== "string" ||
    ![
      "assistance_request",
      "assistance_request_claimed",
      "assistance_request_cancelled",
      "assistance_request_expired",
    ].includes(type)
  ) return null;
  return {
    type: type as NativeCallEventType,
    requestId,
    title: typeof value.title === "string" ? value.title : undefined,
    body: typeof value.body === "string" ? value.body : undefined,
  };
}

export async function ensureNativeCallChannel() {
  if (Platform.OS !== "android") return null;
  return notifee.createChannel({
    id: nativeCallChannelId,
    name: "Incoming assistance calls",
    description: "Ringing alerts when someone needs visual assistance",
    importance: AndroidImportance.HIGH,
    sound: "trusted_eyes_call",
    vibration: true,
    vibrationPattern: [300, 250, 300, 650],
    lights: true,
    lightColor: "#20B86A",
  });
}

export async function displayNativeIncomingCall(data: NativeCallData) {
  if (Platform.OS !== "android" || data.type !== "assistance_request") return;
  const channelId = await ensureNativeCallChannel();
  if (!channelId) return;
  await notifee.displayNotification({
    id: nativeCallNotificationId(data.requestId),
    title: data.title ?? "Someone needs your help",
    body: data.body ?? "Answer to provide visual assistance.",
    data: { type: data.type, requestId: data.requestId },
    android: {
      channelId,
      category: AndroidCategory.CALL,
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      color: "#124B3A",
      smallIcon: "ic_launcher",
      ongoing: true,
      autoCancel: false,
      loopSound: true,
      lightUpScreen: true,
      timeoutAfter: callTimeoutMs,
      onlyAlertOnce: true,
      pressAction: { id: "open-call", launchActivity: "default" },
      // Notifee uses the `default` action ID to launch the app's default
      // activity as a full-screen call UI. `launchActivity: "default"` is only
      // valid for regular press actions, not full-screen actions.
      fullScreenAction: { id: "default" },
      actions: [
        { title: "Decline", pressAction: { id: "decline" } },
        { title: "Answer", pressAction: { id: "answer", launchActivity: "default" } },
      ],
    },
  });
}

export async function cancelNativeIncomingCall(requestId: string) {
  if (Platform.OS !== "android") return;
  await notifee.cancelNotification(nativeCallNotificationId(requestId));
}

export async function handleNativeCallData(data: NativeCallData) {
  if (data.type === "assistance_request") await displayNativeIncomingCall(data);
  else await cancelNativeIncomingCall(data.requestId);
}

function nativeActionFromEvent(event: Event | InitialNotification) {
  if ("detail" in event) {
    if (![EventType.PRESS, EventType.ACTION_PRESS].includes(event.type)) return null;
    const requestId = event.detail.notification?.data?.requestId;
    const action = normalizeNativeCallAction(event.detail.pressAction?.id);
    if (typeof requestId !== "string" || !action) return null;
    return { requestId, action };
  }
  const requestId = event.notification.data?.requestId;
  const action = normalizeNativeCallAction(event.pressAction.id);
  if (typeof requestId !== "string" || !action) return null;
  return { requestId, action };
}

function normalizeNativeCallAction(value: unknown): NativeCallAction | null {
  // `default` is the full-screen activity action required by Notifee.
  if (value === "default") return "open-call";
  return isNativeCallAction(value) ? value : null;
}

function isNativeCallAction(value: unknown): value is NativeCallAction {
  return value === "answer" || value === "decline" || value === "open-call";
}

export function readNativeCallAction(event: Event | InitialNotification) {
  return nativeActionFromEvent(event);
}

export async function savePendingNativeCallAction(action: NativeCallAction, requestId: string) {
  await SecureStore.setItemAsync(pendingActionKey, JSON.stringify({ action, requestId }));
}

export async function takePendingNativeCallAction() {
  const stored = await SecureStore.getItemAsync(pendingActionKey);
  if (!stored) return null;
  await SecureStore.deleteItemAsync(pendingActionKey);
  try {
    const value = JSON.parse(stored) as { action?: unknown; requestId?: unknown };
    if (!isNativeCallAction(value.action) || typeof value.requestId !== "string") return null;
    return { action: value.action, requestId: value.requestId };
  } catch {
    return null;
  }
}
