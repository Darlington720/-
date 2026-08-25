import { useCallback, useEffect, useRef, useState } from "react";
import { useCameraPermissions, useMicrophonePermissions } from "expo-camera";

export type CallPermissionState = "checking" | "requesting" | "granted" | "denied" | "error";

export function useCallPermissions(enabled = true, cameraRequired = true) {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission] = useMicrophonePermissions();
  const [state, setState] = useState<CallPermissionState>("checking");
  const [canAskAgain, setCanAskAgain] = useState(true);
  const requestLock = useRef(false);
  const requestedAutomatically = useRef(false);

  const requestPermissions = useCallback(async () => {
    if (!enabled || requestLock.current) return;
    requestLock.current = true;
    setState("requesting");

    try {
      if (cameraRequired) {
        const cameraResult = cameraPermission?.granted
          ? cameraPermission
          : await requestCameraPermission();

        if (!cameraResult.granted) {
          setCanAskAgain(cameraResult.canAskAgain);
          setState("denied");
          return;
        }
      }

      const microphoneResult = microphonePermission?.granted
        ? microphonePermission
        : await requestMicrophonePermission();

      if (!microphoneResult.granted) {
        setCanAskAgain(microphoneResult.canAskAgain);
        setState("denied");
        return;
      }

      setCanAskAgain(true);
      setState("granted");
    } catch {
      setState("error");
    } finally {
      requestLock.current = false;
    }
  }, [cameraPermission, cameraRequired, enabled, microphonePermission, requestCameraPermission, requestMicrophonePermission]);

  useEffect(() => {
    if (!enabled) return;
    if (!cameraPermission || !microphonePermission) return;

    if ((!cameraRequired || cameraPermission.granted) && microphonePermission.granted) {
      setState("granted");
      return;
    }

    if (!requestedAutomatically.current) {
      requestedAutomatically.current = true;
      void requestPermissions();
    }
  }, [cameraPermission, cameraRequired, enabled, microphonePermission, requestPermissions]);

  return { state, canAskAgain, requestPermissions };
}
