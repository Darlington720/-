import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Alert, Linking, Platform } from "react-native";
import { registerDevicePushToken, unregisterDevicePushToken } from "@/lib/api";
import { stopIncomingCallRingtone } from "@/services/incoming-call-ringtone";
import { cancelNativeIncomingCall, ensureNativeCallChannel } from "@/services/native-call-notifications";

let currentPushTokens: { token: string; provider: "expo" | "fcm" }[] = [];
let registrationPromise: Promise<string | null> | null = null;
let permissionAlertShown = false;

export const assistanceCallsChannelId = "assistance-calls-v3";

export type CallNotificationPermission = {
  status: Notifications.PermissionStatus;
  canAskAgain: boolean;
};

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const type = notification.request.content.data?.type;
    const isNativeAndroidCallEvent = Platform.OS === "android" && [
      "assistance_request",
      "assistance_request_claimed",
      "assistance_request_cancelled",
      "assistance_request_expired",
    ].includes(typeof type === "string" ? type : "");

    // Android call events arrive as data-only FCM messages. They are rendered
    // by Notifee as a call-category notification (or used to cancel it). If
    // Expo also presents the same event, Android shows a second message-style
    // notification and even exposes silent lifecycle events such as
    // "request cancelled" to the user.
    if (isNativeAndroidCallEvent) {
      return {
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: false,
        shouldShowList: false,
      };
    }

    return {
      shouldPlaySound: type === "assistance_request",
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    };
  },
});

async function performCallNotificationRegistration() {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return null;
  if (!Device.isDevice) return null;

  if (Platform.OS === "android") {
    await ensureNativeCallChannel();
    // Remove the previous Expo-rendered channel. Android calls are now shown
    // exclusively through the native Notifee call channel.
    await Notifications.deleteNotificationChannelAsync(assistanceCallsChannelId);
  }

  if (Platform.OS === "ios") {
    await Notifications.setNotificationCategoryAsync("assistance-call", [
      { identifier: "decline", buttonTitle: "Decline", options: { opensAppToForeground: false, isDestructive: true } },
      { identifier: "accept", buttonTitle: "Answer", options: { opensAppToForeground: true } },
    ]);
  }

  const existing = await Notifications.getPermissionsAsync();
  const permission = existing.status === "granted" ? existing : await Notifications.requestPermissionsAsync();
  if (permission.status !== "granted") {
    if (!permissionAlertShown) {
      permissionAlertShown = true;
      Alert.alert(
        "Turn on call notifications",
        "TrustedEyes needs notification permission to alert you when someone needs help.",
        [
          { text: "Not now", style: "cancel" },
          { text: "Open settings", onPress: () => void Linking.openSettings() },
        ],
      );
    }
    return null;
  }
  permissionAlertShown = false;

  if (Platform.OS === "android") {
    try {
      const deviceToken = await Notifications.getDevicePushTokenAsync();
      if (typeof deviceToken.data !== "string" || deviceToken.data.length < 16) {
        throw new Error("Firebase did not return a native device token");
      }
      await registerDevicePushToken(deviceToken.data, "android", "fcm");
      currentPushTokens = [{ token: deviceToken.data, provider: "fcm" }];
      console.info("Native Android call notifications registered");
      return deviceToken.data;
    } catch (error) {
      console.warn("Native Android call notifications unavailable", error);
      return null;
    }
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error("EAS project ID is missing");
  const expoPushToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await registerDevicePushToken(expoPushToken, Platform.OS, "expo");
  currentPushTokens = [{ token: expoPushToken, provider: "expo" }];
  return expoPushToken;
}

export function registerForCallNotifications() {
  if (!registrationPromise) {
    registrationPromise = performCallNotificationRegistration().finally(() => {
      registrationPromise = null;
    });
  }
  return registrationPromise;
}

export async function getCallNotificationPermission(): Promise<CallNotificationPermission> {
  if (Platform.OS !== "ios" && Platform.OS !== "android") {
    return { status: Notifications.PermissionStatus.UNDETERMINED, canAskAgain: false };
  }
  const permission = await Notifications.getPermissionsAsync();
  return { status: permission.status, canAskAgain: permission.canAskAgain };
}

export function openCallNotificationSettings() {
  return Linking.openSettings();
}

export async function unregisterCurrentCallNotifications() {
  if (!currentPushTokens.length) return;
  const tokens = currentPushTokens;
  currentPushTokens = [];
  const results = await Promise.allSettled(tokens.map(({ token }) => unregisterDevicePushToken(token)));
  currentPushTokens = tokens.filter((_, index) => results[index]?.status === "rejected");
}

export function assistanceRequestId(notification: Notifications.Notification) {
  const requestId = notification.request.content.data?.requestId;
  return typeof requestId === "string" && requestId.length > 0 ? requestId : null;
}

export function assistanceNotificationType(notification: Notifications.Notification) {
  const type = notification.request.content.data?.type;
  return typeof type === "string" ? type : null;
}

export async function dismissAssistanceNotifications(requestId: string) {
  await stopIncomingCallRingtone();
  await cancelNativeIncomingCall(requestId);
  const notifications = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(notifications
    .filter((notification) => assistanceRequestId(notification) === requestId)
    .map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier)));
}

export { Notifications };
