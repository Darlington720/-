import { useCallback } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { useExperience } from "@/context/ExperienceContext";
import { setAuthToken, setStoredAuthProfile } from "@/lib/api";
import { unregisterCurrentCallNotifications } from "@/services/call-notifications";
import { clearGoogleSignIn } from "@/services/google-auth";

export function useSignOut() {
  const router = useRouter();
  const experience = useExperience();

  return useCallback(() => {
    Alert.alert(
      "Log out?",
      "You’ll need to sign in again to receive assistance calls.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log out",
          style: "destructive",
          onPress: async () => {
            await unregisterCurrentCallNotifications();
            await Promise.all([setAuthToken(null), setStoredAuthProfile(null), clearGoogleSignIn()]);
            experience.setProfile(null);
            experience.setRole("blind");
            experience.setLanguage("English");
            experience.setVolunteerLanguages(["English"]);
            experience.setAvailable(true);
            experience.setOffline(false);
            experience.announce("Signed out");
            router.replace("/");
          },
        },
      ],
    );
  }, [experience, router]);
}
