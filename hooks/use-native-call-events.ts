import { useCallback, useEffect, useRef } from "react";
import notifee, { EventType, type Event, type InitialNotification } from "react-native-notify-kit";
import { useRouter } from "expo-router";
import { acceptAssistanceRequest, declineAssistanceRequest, getAssistanceRequest, isApiError } from "@/lib/api";
import {
  cancelNativeIncomingCall,
  readNativeCallAction,
  takePendingNativeCallAction,
  type NativeCallAction,
} from "@/services/native-call-notifications";

export function useNativeCallEvents(enabled: boolean) {
  const router = useRouter();
  const handled = useRef(new Set<string>());

  const handleAction = useCallback(async (action: NativeCallAction, requestId: string) => {
    const key = `${action}:${requestId}`;
    if (handled.current.has(key)) return;
    handled.current.add(key);
    await cancelNativeIncomingCall(requestId);

    if (action === "decline") {
      await declineAssistanceRequest(requestId).catch(() => undefined);
      router.replace("/demo/home-volunteer" as never);
      return;
    }

    if (action === "answer") {
      try {
        await acceptAssistanceRequest(requestId);
        router.replace(`/volunteer-call?requestId=${encodeURIComponent(requestId)}` as never);
      } catch (error) {
        if (!isApiError(error) || !["REQUEST_TAKEN", "ALREADY_CLAIMED"].includes(error.code ?? "")) {
          console.warn("Could not answer native call notification", error);
        }
        router.replace("/demo/home-volunteer" as never);
      }
      return;
    }

    try {
      const request = await getAssistanceRequest(requestId);
      if (request.status === "SEARCHING") {
        router.replace(`/volunteer-incoming?requestId=${encodeURIComponent(requestId)}` as never);
      } else {
        router.replace("/demo/home-volunteer" as never);
      }
    } catch {
      router.replace("/demo/home-volunteer" as never);
    }
  }, [router]);

  const handleNotificationEvent = useCallback((event: Event | InitialNotification) => {
    const action = readNativeCallAction(event);
    if (action) void handleAction(action.action, action.requestId);
  }, [handleAction]);

  useEffect(() => {
    if (!enabled) return;
    const unsubscribe = notifee.onForegroundEvent((event) => {
      if ([EventType.PRESS, EventType.ACTION_PRESS].includes(event.type)) handleNotificationEvent(event);
    });
    void notifee.getInitialNotification().then((event) => event && handleNotificationEvent(event));
    void takePendingNativeCallAction().then((action) => action && handleAction(action.action, action.requestId));
    return unsubscribe;
  }, [enabled, handleAction, handleNotificationEvent]);
}
