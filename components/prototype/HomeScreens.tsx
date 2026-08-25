import React from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import {
  AppScreen,
  AccessibilityHidden,
  BottomNav,
  BrandMark,
  IconButton,
  ListRow,
  Section,
  StatusBanner,
} from "@/components/design-system";
import { useExperience } from "@/context/ExperienceContext";
import { elevation, radii, spacing } from "@/lib/theme";
import { setVolunteerAvailability } from "@/lib/api";
import {
  getCallNotificationPermission,
  openCallNotificationSettings,
  registerForCallNotifications,
} from "@/services/call-notifications";

export function BlindHomeScreen() {
  const router = useRouter();
  const x = useExperience();
  const setRole = x.setRole;
  React.useEffect(() => setRole("blind"), [setRole]);

  const callVolunteer = () => {
    x.announce("Calling a volunteer. We are finding someone who can help.");
    router.push("/blind-call" as never);
  };

  return (
    <AppScreen
      bottom={<BottomNav active="support" />}
      testID="blind-home-screen"
    >
      <View style={styles.homeTop}>
        <BrandMark />
        <IconButton
          icon="human"
          label="Accessibility controls"
          onPress={() => router.push("/demo/accessibility-settings" as never)}
        />
      </View>
      {x.offline ? (
        <StatusBanner
          tone="warning"
          title="You’re offline"
          message="Volunteer calls need an internet connection."
          action={{ label: "Retry", onPress: () => x.setOffline(false) }}
        />
      ) : null}
      <View style={styles.greeting}>
        <Text
          accessible
          importantForAccessibility="yes"
          accessibilityRole="header"
          style={[
            styles.homeTitle,
            { color: x.colors.text, fontSize: 31 * x.textScale },
          ]}
        >
          Get support
        </Text>
      </View>
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel="Call a volunteer"
        accessibilityHint={`Starts searching immediately for a volunteer who speaks ${x.language}`}
        accessibilityState={{ disabled: x.offline }}
        disabled={x.offline}
        onPress={callVolunteer}
        style={({ pressed }) => [
          styles.supportAction,
          {
            backgroundColor: x.colors.primary,
            opacity: x.offline ? 0.45 : pressed ? 0.9 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <AccessibilityHidden style={styles.supportActionVisualContent}>
          <View style={styles.supportActionTop}>
            <View style={styles.languageCue}>
              <MaterialCommunityIcons
                name="translate"
                size={18}
                color={x.colors.onPrimary}
              />
              <Text
                style={[styles.languageCueText, { color: x.colors.onPrimary }]}
              >
                {x.language}
              </Text>
            </View>
          </View>
          <View style={styles.callBeacon}>
            <View style={styles.callBeaconMiddle}>
              <View style={styles.supportIcon}>
                <MaterialCommunityIcons
                  name="video-outline"
                  size={58}
                  color={x.colors.onPrimary}
                />
              </View>
            </View>
          </View>
          <View style={styles.supportCopyBlock}>
            <Text
              style={[
                styles.supportTitle,
                { color: x.colors.onPrimary, fontSize: 31 * x.textScale },
              ]}
            >
              Call a volunteer
            </Text>
          </View>
          <View style={styles.spokenCue}></View>
        </AccessibilityHidden>
      </Pressable>
    </AppScreen>
  );
}

export function VolunteerHomeScreen() {
  const router = useRouter();
  const x = useExperience();
  const setRole = x.setRole;
  const readyForCalls = x.available && !x.offline;
  const [savingAvailability, setSavingAvailability] = React.useState(false);
  const [notificationReady, setNotificationReady] = React.useState<
    boolean | null
  >(null);
  const [notificationCanAskAgain, setNotificationCanAskAgain] =
    React.useState(true);
  const [checkingNotifications, setCheckingNotifications] =
    React.useState(false);
  const firstName = x.profile?.name.trim().split(/\s+/)[0] || "Volunteer";
  React.useEffect(() => setRole("volunteer"), [setRole]);
  React.useEffect(() => {
    if (x.profile?.role !== "HELPER") return;
    void setVolunteerAvailability(x.available).catch(() =>
      x.setAvailable(false),
    );
    // Only sync the initial home state; button presses are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x.profile?.id]);
  const refreshNotifications = React.useCallback(async () => {
    try {
      const permission = await getCallNotificationPermission();
      setNotificationCanAskAgain(permission.canAskAgain);
      if (permission.status !== "granted") {
        setNotificationReady(false);
        return;
      }
      const token = await registerForCallNotifications();
      setNotificationReady(Boolean(token));
    } catch {
      setNotificationReady(false);
    }
  }, []);
  React.useEffect(() => {
    void refreshNotifications();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshNotifications();
    });
    return () => subscription.remove();
  }, [refreshNotifications]);
  const enableNotifications = async () => {
    if (checkingNotifications) return;
    setCheckingNotifications(true);
    try {
      if (!notificationCanAskAgain) {
        await openCallNotificationSettings();
        return;
      }
      const token = await registerForCallNotifications();
      setNotificationReady(Boolean(token));
      if (token) x.announce("Call notifications are on");
    } catch {
      setNotificationReady(false);
      x.announce("Call notifications could not be enabled");
    } finally {
      setCheckingNotifications(false);
    }
  };
  const toggleAvailability = async () => {
    if (x.offline) {
      x.announce("Calls are paused while you are offline");
      return;
    }
    const nextAvailable = !x.available;
    setSavingAvailability(true);
    try {
      const profile = await setVolunteerAvailability(nextAvailable);
      x.setProfile(profile);
      x.setAvailable(profile.available);
      x.announce(profile.available ? "Ready to receive calls" : "Calls paused");
    } catch {
      x.announce("Availability could not be changed");
    } finally {
      setSavingAvailability(false);
    }
  };
  return (
    <AppScreen testID="volunteer-home-screen">
      <View style={styles.homeTop}>
        <BrandMark />
        <View style={styles.topActions}>
          <IconButton
            icon="bell-outline"
            label="Notifications"
            onPress={() => router.push("/demo/notifications" as never)}
          />
          <IconButton
            icon="cog-outline"
            label="Settings"
            onPress={() => router.push("/demo/settings" as never)}
          />
        </View>
      </View>
      {notificationReady === false ? (
        <StatusBanner
          tone="warning"
          title="Allow call notifications"
          message="Required to receive assistance calls while TrustedEyes is in the background."
          action={{
            label: checkingNotifications
              ? "Checking…"
              : notificationCanAskAgain
                ? "Allow"
                : "Settings",
            onPress: () => void enableNotifications(),
          }}
        />
      ) : null}
      {x.offline ? (
        <StatusBanner
          tone="warning"
          title="You’re offline"
          message="Calls will resume when your connection returns."
        />
      ) : null}
      <View style={styles.greeting}>
        <Text
          accessible
          importantForAccessibility="yes"
          accessibilityRole="header"
          style={[
            styles.homeTitle,
            { color: x.colors.text, fontSize: 29 * x.textScale },
          ]}
        >
          Hello, {firstName}
        </Text>
      </View>
      <View
        style={[
          styles.volunteerStatusCard,
          {
            backgroundColor: readyForCalls
              ? x.colors.primary
              : x.colors.surfaceRaised,
            borderColor: readyForCalls ? x.colors.primary : x.colors.line,
          },
        ]}
      >
        <View style={styles.volunteerStatusTop}>
          <View
            accessible
            accessibilityRole="text"
            accessibilityLabel={
              readyForCalls
                ? "Receiving assistance calls"
                : x.offline
                  ? "Offline. Assistance calls paused"
                  : "Assistance calls paused"
            }
            style={[
              styles.statusDot,
              { backgroundColor: readyForCalls ? "#2878E3" : "#D92D20" },
            ]}
          >
            <MaterialCommunityIcons
              name={readyForCalls ? "check" : "minus"}
              size={13}
              color="#fff"
            />
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={
              readyForCalls
                ? "Pause assistance calls"
                : "Receive assistance calls"
            }
            accessibilityHint={
              x.offline
                ? "Calls resume when your connection returns"
                : readyForCalls
                  ? "Stops new call alerts"
                  : "Allows new call alerts"
            }
            accessibilityState={{
              checked: readyForCalls,
              disabled: x.offline || savingAvailability,
              busy: savingAvailability,
            }}
            disabled={x.offline || savingAvailability}
            onPress={() => void toggleAvailability()}
            style={({ pressed }) => [
              styles.availabilityControl,
              {
                backgroundColor: readyForCalls
                  ? "rgba(255,255,255,.14)"
                  : x.colors.primarySoft,
                opacity:
                  x.offline || savingAvailability ? 0.45 : pressed ? 0.72 : 1,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={readyForCalls ? "pause" : "play"}
              size={27}
              color={readyForCalls ? x.colors.onPrimary : x.colors.primary}
            />
          </Pressable>
        </View>
        <View
          style={[
            styles.volunteerBeacon,
            {
              backgroundColor: readyForCalls
                ? "rgba(255,255,255,.10)"
                : x.colors.primarySoft,
            },
          ]}
        >
          <View
            style={[
              styles.volunteerBeaconCore,
              {
                backgroundColor: readyForCalls
                  ? "rgba(255,255,255,.14)"
                  : x.colors.surface,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={
                readyForCalls
                  ? "account-heart-outline"
                  : "account-clock-outline"
              }
              size={54}
              color={readyForCalls ? x.colors.onPrimary : x.colors.primary}
            />
          </View>
        </View>
        <View style={styles.volunteerStatusCopy}>
          <Text
            style={[
              styles.volunteerStatusTitle,
              { color: readyForCalls ? x.colors.onPrimary : x.colors.text },
            ]}
          >
            {readyForCalls ? "Waiting for a request" : "Calls are paused"}
          </Text>
          <Text
            style={[
              styles.volunteerStatusText,
              { color: readyForCalls ? x.colors.onPrimary : x.colors.sub },
            ]}
          >
            {readyForCalls
              ? "We’ll alert you when someone needs help."
              : x.offline
                ? "Calls resume when you’re back online."
                : "Tap play when you’re ready."}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview incoming call"
          accessibilityHint="Opens the simulated volunteer call request"
          // onPress={() => router.push("/volunteer-incoming" as never)}
          onPress={() => null}
          style={({ pressed }) => [
            styles.previewCall,
            {
              // backgroundColor: readyForCalls
              //   ? "rgba(255,255,255,.14)"
              //   : x.colors.primarySoft,
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          {/* <MaterialCommunityIcons name="phone-ring-outline" size={21} color={readyForCalls ? x.colors.onPrimary : x.colors.primary} />
        <Text style={[styles.previewCallText, { color: readyForCalls ? x.colors.onPrimary : x.colors.primary }]}>Preview call</Text> */}
        </Pressable>
      </View>
      <Section title="Quick settings">
        <ListRow
          icon="translate"
          title="Languages"
          subtitle={x.volunteerLanguages.join(", ")}
          onPress={() => router.push("/demo/language-settings" as never)}
        />
        <ListRow
          icon="human"
          title="Accessibility"
          subtitle="Captions, translation, and audio"
          onPress={() => router.push("/demo/accessibility-settings" as never)}
        />
      </Section>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  homeTop: {
    minHeight: 54,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing(1),
  },
  topActions: { flexDirection: "row", gap: spacing(0.75) },
  statusDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  greeting: { gap: 4 },
  homeTitle: { fontWeight: "800", lineHeight: 39, letterSpacing: -0.5 },
  volunteerStatusCard: {
    minHeight: 360,
    borderRadius: radii.xl,
    borderWidth: 1,
    padding: spacing(2),
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing(1.5),
    ...elevation.floating,
  },
  volunteerStatusTop: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  availabilityControl: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  volunteerBeacon: {
    width: 132,
    height: 132,
    borderRadius: 66,
    alignItems: "center",
    justifyContent: "center",
  },
  volunteerBeaconCore: {
    width: 98,
    height: 98,
    borderRadius: 49,
    alignItems: "center",
    justifyContent: "center",
  },
  volunteerStatusCopy: { alignItems: "center", gap: 5 },
  volunteerStatusTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  volunteerStatusText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    textAlign: "center",
    opacity: 0.9,
  },
  previewCall: {
    minHeight: 52,
    borderRadius: radii.full,
    paddingHorizontal: spacing(2),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  previewCallText: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  supportAction: {
    minHeight: 430,
    borderRadius: radii.xl,
    padding: spacing(2.5),
    justifyContent: "space-between",
    alignItems: "stretch",
    gap: spacing(2),
    ...elevation.floating,
  },
  supportActionVisualContent: {
    flex: 1,
    justifyContent: "space-between",
    alignItems: "stretch",
    gap: spacing(2),
  },
  supportActionTop: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: spacing(1),
  },
  languageCue: {
    minHeight: 40,
    maxWidth: "86%",
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: "rgba(255,255,255,.14)",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  languageCueText: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
  },
  callBeacon: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,.09)",
  },
  callBeaconMiddle: {
    width: 132,
    height: 132,
    borderRadius: 66,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,.10)",
  },
  supportIcon: {
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: "rgba(255,255,255,.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  supportCopyBlock: { alignItems: "center" },
  supportTitle: {
    fontWeight: "900",
    lineHeight: 39,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  spokenCue: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.full,
  },
});
