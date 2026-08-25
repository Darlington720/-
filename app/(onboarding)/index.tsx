import React from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AccessibilityHidden, IconName } from "@/components/design-system";
import { useExperience, UserRole } from "@/context/ExperienceContext";
import { elevation, radii, spacing, type } from "@/lib/theme";

const welcomeBackground = require("../../assets/images/brand/welcome-visual-support.jpg");

export default function WelcomeScreen() {
  const router = useRouter();
  const { textScale, setRole } = useExperience();

  const chooseRole = (role: UserRole) => {
    setRole(role);
    router.push("/register");
  };

  return (
    <SafeAreaView
      testID="welcome-screen"
      edges={["top", "bottom", "left", "right"]}
      style={styles.screen}
    >
      <Image
        accessible={false}
        source={welcomeBackground}
        contentFit="cover"
        contentPosition={{ left: "62%", top: "50%" }}
        blurRadius={0}
        transition={180}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={styles.imageVeil} />

      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        style={styles.scroller}
        contentContainerStyle={styles.layout}
      >
        <View
          style={styles.wordmark}
          accessible
          accessibilityRole="header"
          accessibilityLabel="TrustedEyes"
        >
          <AccessibilityHidden style={styles.wordmarkVisualContent}>
            <View style={styles.wordmarkIcon}>
              <MaterialCommunityIcons
                name="eye-outline"
                size={27}
                color="#FFFFFF"
              />
            </View>
            <Text
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.4}
              minimumFontScale={0.82}
              numberOfLines={1}
              style={[
                styles.wordmarkText,
                { fontSize: 27 * textScale, lineHeight: 34 * textScale },
              ]}
            >
              TrustedEyes
            </Text>
          </AccessibilityHidden>
        </View>

        {/* <View style={styles.brandHero} accessible={false}>
          <Image
            source={ugandaOutline}
            contentFit="contain"
            style={styles.map}
          />
          <View style={[styles.focusRing, styles.focusRingOuter]} />
          <View style={[styles.focusRing, styles.focusRingMiddle]} />
          <View style={[styles.focusRing, styles.focusRingInner]} />
          <View style={styles.eye}>
            <MaterialCommunityIcons
              name="eye-outline"
              size={20}
              color="#FFFFFF"
            />
          </View>
        </View> */}

        <View style={styles.heroRegion}>
          <View style={styles.heroCopy}>
            <Text
              accessible
              importantForAccessibility="yes"
              accessibilityRole="header"
              style={[
                styles.title,
                {
                  fontSize: type.display.fontSize * textScale,
                  lineHeight: type.display.lineHeight * textScale,
                },
              ]}
            >
              See with confidence.
            </Text>
            <Text
              accessible
              importantForAccessibility="yes"
              style={[
                styles.subtitle,
                { fontSize: 17 * textScale, lineHeight: 25 * textScale },
              ]}
            >
              Get visual help or lend your sight.
            </Text>
          </View>
        </View>

        <View style={styles.actionPanel}>
          <View style={styles.actions}>
            <WelcomeAction
              testID="need-support"
              label="I need visual support"
              icon="eye-outline"
              onPress={() => chooseRole("blind")}
            />
            <WelcomeAction
              testID="volunteer"
              label="I want to volunteer"
              icon="hand-heart-outline"
              onPress={() => chooseRole("volunteer")}
            />
            <WelcomeAction
              testID="sign-in"
              label="Sign in"
              icon="login"
              onPress={() => router.push("/login")}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function WelcomeAction({
  label,
  icon,
  onPress,
  testID,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  testID: string;
}) {
  const { colors, textScale } = useExperience();

  return (
    <Pressable
      accessible
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: colors.primary,
          borderColor: colors.primaryDark,
          opacity: pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <AccessibilityHidden style={styles.actionVisualContent}>
        <View style={styles.actionIcon}>
          <MaterialCommunityIcons
            name={icon}
            size={28}
            color={colors.onPrimary}
          />
        </View>
        <Text
          numberOfLines={2}
          style={[
            styles.actionLabel,
            {
              color: colors.onPrimary,
              fontSize: 17 * textScale,
              lineHeight: 23 * textScale,
            },
          ]}
        >
          {label}
        </Text>
      </AccessibilityHidden>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#071B12" },
  scroller: { flex: 1 },
  imageVeil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(3, 22, 14, .54)",
  },
  layout: {
    flexGrow: 1,
    paddingHorizontal: spacing(2),
    paddingTop: spacing(1),
    paddingBottom: spacing(1),
  },
  wordmark: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing(1.25),
    flexShrink: 0,
  },
  wordmarkIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,.55)",
    backgroundColor: "rgba(4,30,20,.48)",
    alignItems: "center",
    justifyContent: "center",
  },
  wordmarkVisualContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing(1.25),
  },
  wordmarkText: {
    color: "#FFFFFF",
    fontWeight: "800",
    letterSpacing: -0.3,
    textShadowColor: "rgba(0,0,0,.38)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  brandHero: {
    marginTop: -100,
    width: 220,
    height: 220,
    alignSelf: "center",
    marginLeft: spacing(0.5),
    alignItems: "center",
    justifyContent: "center",
  },
  map: { ...StyleSheet.absoluteFillObject, opacity: 0.9 },
  focusRing: {
    position: "absolute",
    borderWidth: 1.4,
    borderColor: "rgba(255,255,255,.88)",
    borderRadius: radii.full,
  },
  focusRingOuter: { width: 110, height: 110, opacity: 0.52 },
  focusRingMiddle: { width: 70, height: 70, opacity: 0.68 },
  focusRingInner: { width: 58, height: 58, opacity: 0.86 },
  eye: {
    width: 45,
    height: 45,
    borderRadius: 29,
    backgroundColor: "rgba(4,36,24,.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,.78)",
    alignItems: "center",
    justifyContent: "center",
    ...elevation.card,
  },
  heroRegion: {
    flexGrow: 1,
    minHeight: 132,
    justifyContent: "flex-end",
    paddingTop: spacing(2),
    paddingBottom: spacing(1.5),
  },
  heroCopy: {
    gap: spacing(0.75),
    paddingHorizontal: spacing(1.5),
    paddingVertical: spacing(1.5),
    borderRadius: radii.xl,
    backgroundColor: "rgba(3,22,14,.42)",
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  title: {
    color: "#FFFFFF",
    fontWeight: "800",
    letterSpacing: -0.35,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,.45)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 7,
  },
  subtitle: {
    color: "rgba(255,255,255,.92)",
    fontWeight: "500",
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  actionPanel: {
    flexShrink: 0,
    borderRadius: radii.xl,
    backgroundColor: "rgba(3,22,14,.50)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,.18)",
    padding: spacing(1.25),
  },
  actions: { gap: spacing(1) },
  action: {
    width: "100%",
    minHeight: 64,
    borderRadius: radii.full,
    borderWidth: 1,
    paddingHorizontal: spacing(2.25),
    paddingVertical: spacing(1),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    ...elevation.card,
  },
  actionIcon: {
    position: "absolute",
    left: spacing(2.25),
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  actionVisualContent: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    width: "100%",
    flexShrink: 1,
    paddingHorizontal: spacing(5.5),
    fontWeight: "800",
    textAlign: "center",
  },
});
