import { useEffect, useRef } from "react";
import { router } from "expo-router";
import { AppState } from "react-native";
import { acceptAssistanceRequest, declineAssistanceRequest, getAssistanceRequest, getPendingAssistanceRequests, isApiError } from "@/lib/api";
import { assistanceNotificationType, assistanceRequestId, dismissAssistanceNotifications, Notifications, registerForCallNotifications } from "@/services/call-notifications";
import { useNativeCallEvents } from "@/hooks/use-native-call-events";

const closedNotificationTypes = new Set([
  "assistance_request_claimed",
  "assistance_request_cancelled",
  "assistance_request_expired",
]);

export function useCallNotifications(enabled: boolean) {
  useNativeCallEvents(enabled);
  const handledResponseId = useRef<string | null>(null);
  const foregroundRequestId = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    void registerForCallNotifications().catch((error) => console.warn("Call notifications unavailable", error));
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void registerForCallNotifications().catch((error) => console.warn("Call notifications unavailable", error));
      }
    });

    const handleResponse = async (response: Notifications.NotificationResponse) => {
      const responseId = response.notification.request.identifier;
      if (handledResponseId.current === responseId) return;
      handledResponseId.current = responseId;
      const requestId = assistanceRequestId(response.notification);
      if (!requestId) return;
      const notificationType = assistanceNotificationType(response.notification);
      if (notificationType && closedNotificationTypes.has(notificationType)) {
        await dismissAssistanceNotifications(requestId);
        foregroundRequestId.current = null;
        router.replace("/demo/home-volunteer" as never);
        return;
      }

      if (response.actionIdentifier === "decline") {
        await declineAssistanceRequest(requestId).catch(() => undefined);
        await dismissAssistanceNotifications(requestId);
        foregroundRequestId.current = null;
        return;
      }
      if (response.actionIdentifier === "accept") {
        try {
          await acceptAssistanceRequest(requestId);
          await dismissAssistanceNotifications(requestId);
          router.push(`/volunteer-call?requestId=${encodeURIComponent(requestId)}` as never);
          return;
        } catch (error) {
          if (isApiError(error) && ["REQUEST_TAKEN", "ALREADY_CLAIMED"].includes(error.code ?? "")) {
            await dismissAssistanceNotifications(requestId);
            router.replace("/demo/home-volunteer" as never);
            return;
          }
        }
      }
      try {
        const request = await getAssistanceRequest(requestId);
        if (request.status !== "SEARCHING") {
          await dismissAssistanceNotifications(requestId);
          router.replace("/demo/home-volunteer" as never);
          return;
        }
      } catch {
        await dismissAssistanceNotifications(requestId);
        router.replace("/demo/home-volunteer" as never);
        return;
      }
      router.push(`/volunteer-incoming?requestId=${encodeURIComponent(requestId)}` as never);
    };

    void Notifications.getLastNotificationResponseAsync().then((response) => response && handleResponse(response));
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => void handleResponse(response));
    const receivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
      const requestId = assistanceRequestId(notification);
      const type = assistanceNotificationType(notification);
      if (!requestId || !type || !closedNotificationTypes.has(type)) return;
      void dismissAssistanceNotifications(requestId);
      if (foregroundRequestId.current === requestId) {
        foregroundRequestId.current = null;
        router.replace("/demo/home-volunteer" as never);
      }
    });

    let active = true;
    let polling = false;
    const checkForIncomingCall = async () => {
      if (AppState.currentState !== "active") return;
      if (polling) return;
      polling = true;
      try {
        const [request] = await getPendingAssistanceRequests();
        if (!active || !request || foregroundRequestId.current === request.id) return;
        foregroundRequestId.current = request.id;
        router.push(`/volunteer-incoming?requestId=${encodeURIComponent(request.id)}` as never);
      } catch {
        // Push remains the background path. Foreground polling retries quietly.
      } finally {
        polling = false;
      }
    };
    void checkForIncomingCall();
    const pollingTimer = setInterval(() => void checkForIncomingCall(), 1500);

    return () => {
      active = false;
      clearInterval(pollingTimer);
      appStateSubscription.remove();
      subscription.remove();
      receivedSubscription.remove();
    };
  }, [enabled]);
}
