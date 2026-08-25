import { useEffect } from "react";
import { startIncomingCallRingtone, stopIncomingCallRingtone } from "@/services/incoming-call-ringtone";

export function useIncomingCallRingtone(active: boolean) {
  useEffect(() => {
    if (active) void startIncomingCallRingtone();
    else void stopIncomingCallRingtone();
    return () => {
      void stopIncomingCallRingtone();
    };
  }, [active]);
}
