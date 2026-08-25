import notifee, { EventType } from "react-native-notify-kit";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";
import { acceptAssistanceRequest, declineAssistanceRequest, restoreAuthToken } from "@/lib/api";
import {
  cancelNativeIncomingCall,
  handleNativeCallData,
  parseNativeCallData,
  readNativeCallAction,
  savePendingNativeCallAction,
} from "@/services/native-call-notifications";

const backgroundCallTask = "TRUSTED_EYES_BACKGROUND_CALLS";
const backgroundResult = { newData: 0, noData: 1, failed: 2 } as const;

if (!TaskManager.isTaskDefined(backgroundCallTask)) {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(backgroundCallTask, async ({ data, error }) => {
    if (error || "actionIdentifier" in data) return backgroundResult.failed;
    const callData = parseNativeCallData(data.data);
    if (!callData) return backgroundResult.noData;
    await handleNativeCallData(callData);
    return backgroundResult.newData;
  });
}

if (Platform.OS === "android") {
  void TaskManager.isTaskRegisteredAsync(backgroundCallTask)
    .then((registered) => registered ? null : Notifications.registerTaskAsync(backgroundCallTask))
    .catch((error) => console.warn("Background call task unavailable", error));
}

notifee.onBackgroundEvent(async (event) => {
  if (![EventType.PRESS, EventType.ACTION_PRESS].includes(event.type)) return;
  const callAction = readNativeCallAction(event);
  if (!callAction) return;

  await cancelNativeIncomingCall(callAction.requestId);
  if (callAction.action === "open-call") {
    await savePendingNativeCallAction(callAction.action, callAction.requestId);
    return;
  }

  await restoreAuthToken();
  if (callAction.action === "decline") {
    await declineAssistanceRequest(callAction.requestId).catch(() => undefined);
    return;
  }

  await savePendingNativeCallAction(callAction.action, callAction.requestId);
  await acceptAssistanceRequest(callAction.requestId).catch(() => undefined);
});
