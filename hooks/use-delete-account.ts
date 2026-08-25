import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { useExperience } from "@/context/ExperienceContext";
import { deleteMyAccount, isApiError, setAuthToken, setStoredAuthProfile } from "@/lib/api";
import { unregisterCurrentCallNotifications } from "@/services/call-notifications";
import { disconnectGoogleSignIn } from "@/services/google-auth";

export function useDeleteAccount() {
  const router = useRouter();
  const experience = useExperience();
  const [deleting, setDeleting] = useState(false);

  const performDeletion = useCallback(async () => {
    setDeleting(true);
    try {
      await unregisterCurrentCallNotifications();
      await deleteMyAccount();
      await Promise.all([
        setAuthToken(null),
        setStoredAuthProfile(null),
        disconnectGoogleSignIn(),
      ]);
      experience.setProfile(null);
      experience.setRole("blind");
      experience.setLanguage("English");
      experience.setVolunteerLanguages(["English"]);
      experience.setAvailable(true);
      experience.setOffline(false);
      experience.announce("Your Trusted Eyes account was deleted.");
      router.replace("/");
      Alert.alert("Account deleted", "Your Trusted Eyes account and associated app data were permanently deleted.");
    } catch (error: unknown) {
      const message = isApiError(error)
        ? error.message
        : "We could not delete your account. Check your connection and try again.";
      experience.announce(message);
      Alert.alert("Account not deleted", message);
    } finally {
      setDeleting(false);
    }
  }, [experience, router]);

  const requestDeletion = useCallback(() => {
    Alert.alert(
      "Delete your account?",
      "This permanently removes your profile, contacts, call history, assistance requests, and notification tokens. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          style: "destructive",
          onPress: () => Alert.alert(
            "Permanently delete account",
            "Are you absolutely sure? You will be signed out immediately.",
            [
              { text: "Keep account", style: "cancel" },
              { text: "Delete permanently", style: "destructive", onPress: () => void performDeletion() },
            ],
          ),
        },
      ],
    );
  }, [performDeletion]);

  return { requestDeletion, deleting };
}
