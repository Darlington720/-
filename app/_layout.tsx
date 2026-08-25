import React from "react";
import { ThemeProvider } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Stack, useRouter, useSegments } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import "react-native-reanimated";
import "@/services/native-call-background";
import { ExperienceProvider, useExperience } from "@/context/ExperienceContext";
import { useCallNotifications } from "@/hooks/use-call-notifications";

export default function RootLayout() {
  return <ExperienceProvider><RootNavigator /></ExperienceProvider>;
}

function RootNavigator() {
  const { authReady, colors, scheme, profile, accountSetupPending } = useExperience();
  const router = useRouter();
  const segments = useSegments() as string[];
  const publicDemoViews = ["splash", "onboarding-intro", "role-selection", "sign-in", "create-account", "language", "otp", "profile-setup", "accessibility-setup"];
  const isPublicRoute = segments.length === 0 || segments[0] === "(onboarding)" || (segments[0] === "demo" && publicDemoViews.includes(segments[1]));
  const restoringIntoPublicEntry = !!profile && !accountSetupPending && (
    segments.length === 0 ||
    segments[0] === "(onboarding)" ||
    (segments[0] === "demo" && segments[1] === "sign-in")
  );
  const returningToSignIn = authReady && !profile && !isPublicRoute;
  const resolvingNavigation = !authReady || restoringIntoPublicEntry || returningToSignIn;

  React.useEffect(() => {
    if (!authReady || !profile || !restoringIntoPublicEntry) return;
    router.replace(profile.role === "HELPER" ? "/demo/home-volunteer" as never : "/demo/home-blind" as never);
  }, [authReady, profile, restoringIntoPublicEntry, router]);

  React.useEffect(() => {
    if (!returningToSignIn) return;
    router.replace("/");
  }, [returningToSignIn, router]);

  useCallNotifications(profile?.role === "HELPER");

  return (
    <ThemeProvider value={{ dark: scheme === "dark", colors: { primary: colors.primary, background: colors.canvas, card: colors.surface, text: colors.text, border: colors.line, notification: colors.accent }, fonts: { regular: { fontFamily: "System", fontWeight: "400" }, medium: { fontFamily: "System", fontWeight: "500" }, bold: { fontFamily: "System", fontWeight: "700" }, heavy: { fontFamily: "System", fontWeight: "800" } } }}>
      <View style={styles.navigator}>
        <View
          accessibilityElementsHidden={resolvingNavigation}
          importantForAccessibility={resolvingNavigation ? "no-hide-descendants" : "auto"}
          pointerEvents={resolvingNavigation ? "none" : "auto"}
          style={[styles.stackHost, resolvingNavigation && styles.stackHidden]}
        >
          <Stack screenOptions={{ headerShown: false, animation: "fade", statusBarStyle: scheme === "dark" ? "light" : "dark", contentStyle: { backgroundColor: colors.canvas } }}>
            <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
            <Stack.Screen name="(helper)" options={{ headerShown: false }} />
            <Stack.Screen name="demo/[view]" options={{ headerShown: false }} />
          </Stack>
        </View>
        {resolvingNavigation ? <View accessible accessibilityViewIsModal accessibilityLabel="Restoring your TrustedEyes session" style={[styles.sessionOverlay, { backgroundColor: colors.canvas }]}>
          <View accessible={false} accessibilityElementsHidden collapsable={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.sessionContent}>
            <View style={[styles.sessionMark, { backgroundColor: colors.primary }]}><MaterialCommunityIcons name="eye-outline" size={38} color={colors.onPrimary} /></View>
            <Text style={[styles.sessionTitle, { color: colors.text }]}>TrustedEyes</Text>
            <ActivityIndicator color={colors.primary} />
          </View>
        </View> : null}
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  navigator: { flex: 1 },
  stackHost: { flex: 1 },
  stackHidden: { opacity: 0 },
  sessionOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 10, alignItems: "center", justifyContent: "center", gap: 14 },
  sessionContent: { alignItems: "center", justifyContent: "center", gap: 14 },
  sessionMark: { width: 76, height: 76, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  sessionTitle: { fontSize: 24, lineHeight: 30, fontWeight: "800", letterSpacing: -0.5 },
});
