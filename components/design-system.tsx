import React, { useRef } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useExperience } from "@/context/ExperienceContext";
import { elevation, radii, spacing, type } from "@/lib/theme";

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export function AccessibilityHidden({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View
    accessible={false}
    accessibilityElementsHidden
    collapsable={false}
    importantForAccessibility="no-hide-descendants"
    pointerEvents="none"
    style={style}
  >{children}</View>;
}

export function AppScreen({
  children,
  scroll = true,
  bottom,
  background,
  testID,
  flush = false,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  bottom?: React.ReactNode;
  background?: string;
  testID?: string;
  flush?: boolean;
}) {
  const { colors } = useExperience();
  const content = <View style={[styles.content, !scroll && styles.contentFill, flush && styles.contentFlush]}>{children}</View>;
  return (
    <SafeAreaView testID={testID} style={[styles.safe, { backgroundColor: background ?? colors.canvas }]} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            keyboardShouldPersistTaps="handled"
          >
            {content}
          </ScrollView>
        ) : content}
        {bottom ? <View style={[styles.bottomDock, { backgroundColor: colors.canvas, borderTopColor: colors.line }]}>{bottom}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function BrandMark({ inverse = false, compact = false }: { inverse?: boolean; compact?: boolean }) {
  const { colors } = useExperience();
  return (
    <View style={styles.brandRow} accessible accessibilityLabel="TrustedEyes">
      <AccessibilityHidden style={styles.brandVisualContent}>
        <View style={[styles.brandMark, { backgroundColor: inverse ? colors.onPrimary : colors.primary }]}>
          <MaterialCommunityIcons name="eye-outline" size={compact ? 21 : 25} color={inverse ? colors.primary : colors.onPrimary} />
        </View>
        {!compact ? <Text style={[styles.brandText, { color: inverse ? colors.onPrimary : colors.text }]}>TrustedEyes</Text> : null}
      </AccessibilityHidden>
    </View>
  );
}

export function ScreenHeader({
  title,
  eyebrow,
  subtitle,
  back = true,
  right,
}: {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
}) {
  const router = useRouter();
  const { colors, textScale } = useExperience();
  return (
    <View accessible={false} style={styles.headerWrap}>
      <View style={styles.headerTop}>
        {back ? <IconButton icon="arrow-left" label="Go back" onPress={() => router.back()} /> : <BrandMark compact />}
        <View style={styles.headerSpacer} />
        {right}
      </View>
      <View style={styles.headerCopy}>
        {eyebrow ? <Text accessible importantForAccessibility="yes" style={[styles.eyebrow, { color: colors.accent }]}>{eyebrow.toUpperCase()}</Text> : null}
        <Text accessible importantForAccessibility="yes" accessibilityRole="header" style={[styles.h1, { color: colors.text, fontSize: type.h1.fontSize * textScale, lineHeight: type.h1.lineHeight * textScale }]}>{title}</Text>
        {subtitle ? <Text accessible importantForAccessibility="yes" style={[styles.subtitle, { color: colors.sub, fontSize: type.body.fontSize * textScale, lineHeight: type.body.lineHeight * textScale }]}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  trailingIcon?: IconName;
  variant?: "primary" | "secondary" | "accent" | "danger" | "ghost";
  size?: "normal" | "large";
  disabled?: boolean;
  loading?: boolean;
  hint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({ label, onPress, icon, trailingIcon, variant = "primary", size = "normal", disabled, loading, hint, style, testID }: ButtonProps) {
  const { colors, reducedMotion, textScale } = useExperience();
  const scale = useRef(new Animated.Value(1)).current;
  const background = variant === "primary" ? colors.primary : variant === "accent" ? colors.accent : variant === "danger" ? colors.danger : variant === "secondary" ? colors.surface : "transparent";
  const foreground = ["primary", "accent", "danger"].includes(variant) ? colors.onPrimary : colors.text;
  const border = variant === "secondary" ? colors.line : "transparent";
  const animate = (toValue: number) => {
    if (reducedMotion) return;
    Animated.timing(scale, { toValue, duration: toValue < 1 ? 110 : 150, useNativeDriver: Platform.OS !== "web" }).start();
  };
  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        accessible
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
        disabled={disabled || loading}
        onPressIn={() => animate(0.97)}
        onPressOut={() => animate(1)}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          size === "large" && styles.buttonLarge,
          { backgroundColor: background, borderColor: border, opacity: disabled || loading ? 0.48 : pressed && reducedMotion ? 0.82 : 1 },
        ]}
      >
        <AccessibilityHidden style={styles.buttonVisualContent}>
          {loading ? <ActivityIndicator color={foreground} /> : icon ? <MaterialCommunityIcons name={icon} size={size === "large" ? 28 : 22} color={foreground} /> : null}
          <Text numberOfLines={3} style={[styles.buttonLabel, size === "large" && styles.buttonLabelLarge, { color: foreground, fontSize: (size === "large" ? 19 : 16) * textScale }]}>{label}</Text>
          {trailingIcon ? <MaterialCommunityIcons name={trailingIcon} size={22} color={foreground} /> : null}
        </AccessibilityHidden>
      </Pressable>
    </Animated.View>
  );
}

export function IconButton({ icon, label, onPress, tone = "neutral", selected = false }: { icon: IconName; label: string; onPress: () => void; tone?: "neutral" | "danger" | "light"; selected?: boolean }) {
  const { colors } = useExperience();
  const bg = tone === "danger" ? colors.danger : tone === "light" ? "rgba(10,18,13,.66)" : selected ? colors.primary : colors.surface;
  const fg = tone === "danger" || tone === "light" || selected ? colors.onPrimary : colors.text;
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: bg, borderColor: tone === "neutral" ? colors.line : "transparent", opacity: pressed ? 0.78 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
    >
      <AccessibilityHidden><MaterialCommunityIcons name={icon} size={24} color={fg} /></AccessibilityHidden>
    </Pressable>
  );
}

export function HeroAction({ icon, title, description, onPress, tone = "primary", badge }: { icon: IconName; title: string; description: string; onPress: () => void; tone?: "primary" | "accent"; badge?: string }) {
  const { colors, textScale } = useExperience();
  const bg = tone === "primary" ? colors.primary : colors.accent;
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={onPress}
      style={({ pressed }) => [styles.heroAction, { backgroundColor: bg, transform: [{ scale: pressed ? 0.98 : 1 }], opacity: pressed ? 0.94 : 1 }]}
    >
      <AccessibilityHidden style={styles.heroActionVisualContent}>
        <View style={styles.heroActionTop}>
          <View style={styles.heroIcon}><MaterialCommunityIcons name={icon} size={32} color={colors.onPrimary} /></View>
          {badge ? <View style={styles.heroBadge}><Text style={[styles.heroBadgeText, { color: bg }]}>{badge}</Text></View> : null}
        </View>
        <Text style={[styles.heroTitle, { color: colors.onPrimary, fontSize: 23 * textScale }]}>{title}</Text>
        <Text style={[styles.heroDescription, { color: colors.onPrimary, fontSize: 15 * textScale }]}>{description}</Text>
        <View style={styles.heroArrow}><MaterialCommunityIcons name="arrow-right" size={25} color={colors.onPrimary} /></View>
      </AccessibilityHidden>
    </Pressable>
  );
}

export function Section({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  const { colors, textScale } = useExperience();
  return <View accessible={false} style={styles.section}>{title || action ? <View accessible={false} style={styles.sectionHead}>{title ? <Text accessible importantForAccessibility="yes" accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text, fontSize: 18 * textScale }]}>{title}</Text> : <View />}{action}</View> : null}{children}</View>;
}

export function Card({ children, tone = "default", style }: { children: React.ReactNode; tone?: "default" | "soft" | "primary" | "warning" | "danger" | "success"; style?: StyleProp<ViewStyle> }) {
  const { colors } = useExperience();
  const bg = tone === "primary" ? colors.primary : tone === "warning" ? colors.warningSoft : tone === "danger" ? colors.dangerSoft : tone === "success" ? colors.successSoft : tone === "soft" ? colors.surfaceRaised : colors.surface;
  return <View style={[styles.card, { backgroundColor: bg, borderColor: tone === "default" ? colors.line : "transparent" }, style]}>{children}</View>;
}

export function ListRow({ icon, title, subtitle, onPress, value, danger, testID }: { icon: IconName; title: string; subtitle?: string; onPress?: () => void; value?: string; danger?: boolean; testID?: string }) {
  const { colors, textScale } = useExperience();
  return (
    <Pressable
      accessible
      testID={testID}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={[title, subtitle, value].filter(Boolean).join(". ")}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.listRow, { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.line }]}
    >
      <AccessibilityHidden style={styles.listRowVisualContent}>
        <View style={[styles.listIcon, { backgroundColor: danger ? colors.dangerSoft : colors.primarySoft }]}><MaterialCommunityIcons name={icon} size={23} color={danger ? colors.danger : colors.primary} /></View>
        <View style={styles.listCopy}>
          <Text style={[styles.listTitle, { color: danger ? colors.danger : colors.text, fontSize: 16 * textScale }]}>{title}</Text>
          {subtitle ? <Text style={[styles.listSubtitle, { color: colors.sub, fontSize: 14 * textScale }]}>{subtitle}</Text> : null}
        </View>
        {value ? <Text style={[styles.listValue, { color: colors.muted }]}>{value}</Text> : null}
        {onPress ? <MaterialCommunityIcons name="chevron-right" size={24} color={colors.muted} /> : null}
      </AccessibilityHidden>
    </Pressable>
  );
}

export function ToggleRow({ icon, title, subtitle, value, onValueChange }: { icon: IconName; title: string; subtitle?: string; value: boolean; onValueChange: (value: boolean) => void }) {
  const { colors, textScale } = useExperience();
  return (
    <Pressable
      accessible
      accessibilityRole="switch"
      accessibilityLabel={[title, subtitle].filter(Boolean).join(". ")}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [styles.listRow, { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.line }]}
    >
      <AccessibilityHidden style={styles.listRowVisualContent}>
        <View style={[styles.listIcon, { backgroundColor: colors.primarySoft }]}><MaterialCommunityIcons name={icon} size={23} color={colors.primary} /></View>
        <View style={styles.listCopy}>
          <Text style={[styles.listTitle, { color: colors.text, fontSize: 16 * textScale }]}>{title}</Text>
          {subtitle ? <Text style={[styles.listSubtitle, { color: colors.sub, fontSize: 14 * textScale }]}>{subtitle}</Text> : null}
        </View>
        <Switch pointerEvents="none" value={value} trackColor={{ false: colors.line, true: colors.primarySoft }} thumbColor={value ? colors.primary : colors.muted} />
      </AccessibilityHidden>
    </Pressable>
  );
}

export function StatusBanner({ icon, title, message, tone = "info", action }: { icon?: IconName; title: string; message?: string; tone?: "info" | "warning" | "danger" | "success"; action?: { label: string; onPress: () => void } }) {
  const { colors, textScale } = useExperience();
  const bg = tone === "warning" ? colors.warningSoft : tone === "danger" ? colors.dangerSoft : tone === "success" ? colors.successSoft : colors.primarySoft;
  const fg = tone === "warning" ? colors.warning : tone === "danger" ? colors.danger : tone === "success" ? colors.success : colors.primary;
  return (
    <View accessibilityRole={tone === "danger" ? "alert" : "summary"} accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: bg }]}>
      <MaterialCommunityIcons name={icon ?? (tone === "warning" ? "wifi-alert" : tone === "danger" ? "alert-circle-outline" : tone === "success" ? "check-circle-outline" : "information-outline")} size={24} color={fg} />
      <View style={styles.bannerCopy}><Text style={[styles.bannerTitle, { color: fg, fontSize: 15 * textScale }]}>{title}</Text>{message ? <Text style={[styles.bannerMessage, { color: colors.text, fontSize: 13 * textScale }]}>{message}</Text> : null}</View>
      {action ? <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={8}><Text style={[styles.bannerAction, { color: fg }]}>{action.label}</Text></Pressable> : null}
    </View>
  );
}

export function Pill({ label, icon, tone = "neutral" }: { label: string; icon?: IconName; tone?: "neutral" | "success" | "warning" | "accent" }) {
  const { colors } = useExperience();
  const bg = tone === "success" ? colors.successSoft : tone === "warning" ? colors.warningSoft : tone === "accent" ? colors.accentSoft : colors.surfaceRaised;
  const fg = tone === "success" ? colors.success : tone === "warning" ? colors.warning : tone === "accent" ? colors.accent : colors.sub;
  return <View style={[styles.pill, { backgroundColor: bg }]}>{icon ? <MaterialCommunityIcons name={icon} size={16} color={fg} /> : null}<Text style={[styles.pillText, { color: fg }]}>{label}</Text></View>;
}

type FieldProps = TextInputProps & { label: string; hint?: string; required?: boolean; error?: string };

export const Field = React.forwardRef<TextInput, FieldProps>(function Field({ label, hint, required = false, error, ...props }, ref) {
  const { colors, textScale } = useExperience();
  const accessibilityLabel = `${label}${required ? ", required" : ""}`;
  const accessibilityHint = error ? `${error}. ${hint ?? ""}`.trim() : hint;
  return <View style={styles.fieldWrap}><Text style={[styles.fieldLabel, { color: error ? colors.danger : colors.text, fontSize: 14 * textScale }]}>{label}{required ? <Text style={{ color: colors.danger }}> *</Text> : null}</Text><TextInput ref={ref} {...props} accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} placeholderTextColor={colors.muted} style={[styles.field, { color: colors.text, backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.line, borderWidth: error ? 2 : 1, fontSize: 16 * textScale }, props.multiline && styles.multiline]} />{error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.fieldError, { color: colors.danger }]}>{error}</Text> : hint ? <Text style={[styles.fieldHint, { color: colors.muted }]}>{hint}</Text> : null}</View>;
});

export function BottomNav({ active }: { active: "support" | "ai" | "profile" }) {
  const router = useRouter();
  const { colors, textScale } = useExperience();
  const tabs: { key: typeof active; label: string; icon: IconName; selectedIcon: IconName; route: string }[] = [
    { key: "support", label: "Get Support", icon: "account-heart-outline", selectedIcon: "account-heart", route: "/demo/home-blind" },
    { key: "ai", label: "Trusted AI", icon: "camera-outline", selectedIcon: "camera", route: "/demo/ai-camera" },
    { key: "profile", label: "Profile", icon: "account-circle-outline", selectedIcon: "account-circle", route: "/demo/profile" },
  ];
  return <SafeAreaView edges={["bottom"]} style={styles.navSafe}><View accessible={false} importantForAccessibility="no" style={[styles.navRow, { backgroundColor: colors.surface, borderColor: colors.line }]}>{tabs.map(tab => { const selected = tab.key === active; return <Pressable accessible focusable importantForAccessibility="yes" key={tab.key} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityHint={`Opens the ${tab.label} tab`} accessibilityState={{ selected }} onPress={() => router.replace(tab.route as never)} style={({ pressed }) => [styles.navItem, { backgroundColor: selected ? colors.primary : "transparent", opacity: pressed ? .86 : 1, transform: [{ scale: pressed ? .98 : 1 }] }]}><AccessibilityHidden style={styles.navItemVisualContent}><View style={styles.navIcon}><MaterialCommunityIcons name={selected ? tab.selectedIcon : tab.icon} size={26} color={selected ? colors.onPrimary : colors.muted} /></View><Text numberOfLines={2} style={[styles.navLabel, { color: selected ? colors.onPrimary : colors.muted, fontSize: 12 * textScale }]}>{tab.label}</Text></AccessibilityHidden></Pressable>; })}</View></SafeAreaView>;
}

export function ProgressSteps({ current, total }: { current: number; total: number }) {
  const { colors } = useExperience();
  return <View accessible accessibilityLabel={`Step ${current} of ${total}`} style={styles.progressRow}>{Array.from({ length: total }).map((_, i) => <View key={i} style={[styles.progressBar, { backgroundColor: i < current ? colors.primary : colors.line }]} />)}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: spacing(2.25), paddingTop: spacing(1.25), paddingBottom: spacing(4), gap: spacing(2.25) },
  contentFill: { flex: 1, minHeight: 0, paddingBottom: spacing(1.5) },
  contentFlush: { maxWidth: "100%", paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  bottomDock: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing(2.25), paddingTop: spacing(1.25), paddingBottom: spacing(1.5), gap: spacing(1) },
  brandRow: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 11 },
  brandVisualContent: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandMark: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  brandText: { fontSize: 20, lineHeight: 24, fontWeight: "800", letterSpacing: -0.4 },
  headerWrap: { gap: spacing(1.5) },
  headerTop: { minHeight: 50, flexDirection: "row", alignItems: "center" },
  headerSpacer: { flex: 1 },
  headerCopy: { gap: 7 },
  eyebrow: { ...type.label },
  h1: { ...type.h1 },
  subtitle: { ...type.body },
  button: { minHeight: 54, paddingHorizontal: spacing(2), paddingVertical: 13, borderRadius: radii.md, borderWidth: 1, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center" },
  buttonVisualContent: { flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", flexShrink: 1 },
  buttonLarge: { minHeight: 72, borderRadius: radii.lg, paddingHorizontal: spacing(2.5) },
  buttonLabel: { fontWeight: "800", lineHeight: 22, textAlign: "center", flexShrink: 1 },
  buttonLabelLarge: { lineHeight: 25 },
  iconButton: { width: 50, height: 50, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  heroAction: { minHeight: 190, borderRadius: radii.xl, padding: spacing(2.5), gap: 9, overflow: "hidden", ...elevation.floating },
  heroActionVisualContent: { flex: 1, width: "100%", gap: 9 },
  heroActionTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  heroIcon: { width: 58, height: 58, borderRadius: 18, backgroundColor: "rgba(255,255,255,.14)", alignItems: "center", justifyContent: "center" },
  heroBadge: { borderRadius: radii.full, backgroundColor: "rgba(255,255,255,.92)", paddingHorizontal: 11, paddingVertical: 6 },
  heroBadgeText: { fontSize: 12, lineHeight: 16, fontWeight: "900" },
  heroTitle: { fontWeight: "800", lineHeight: 29, letterSpacing: -0.3 },
  heroDescription: { fontWeight: "500", lineHeight: 21, opacity: 0.86, maxWidth: 320 },
  heroArrow: { position: "absolute", right: 20, bottom: 20 },
  section: { gap: spacing(1.25) },
  sectionHead: { minHeight: 28, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing(1) },
  sectionTitle: { fontWeight: "800", lineHeight: 24, letterSpacing: -0.2 },
  card: { borderRadius: radii.lg, borderWidth: 1, padding: spacing(2), gap: spacing(1.25), ...elevation.card },
  listRow: { minHeight: 76, borderWidth: 1, borderRadius: radii.md, padding: spacing(1.25), flexDirection: "row", alignItems: "center", gap: spacing(1.25) },
  listRowVisualContent: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing(1.25) },
  listIcon: { width: 48, height: 48, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  listCopy: { flex: 1, gap: 2 },
  listTitle: { fontWeight: "800", lineHeight: 22 },
  listSubtitle: { fontWeight: "500", lineHeight: 20 },
  listValue: { fontSize: 13, lineHeight: 18, fontWeight: "700", maxWidth: 95, textAlign: "right" },
  banner: { minHeight: 66, borderRadius: radii.md, padding: spacing(1.25), flexDirection: "row", alignItems: "center", gap: spacing(1) },
  bannerCopy: { flex: 1, gap: 2 },
  bannerTitle: { fontWeight: "800", lineHeight: 20 },
  bannerMessage: { fontWeight: "500", lineHeight: 18 },
  bannerAction: { fontSize: 14, lineHeight: 18, fontWeight: "900", padding: 6 },
  pill: { alignSelf: "flex-start", minHeight: 34, paddingHorizontal: 11, borderRadius: radii.full, flexDirection: "row", alignItems: "center", gap: 6 },
  pillText: { fontSize: 12, lineHeight: 16, fontWeight: "800" },
  fieldWrap: { gap: 7 },
  fieldLabel: { fontWeight: "800", lineHeight: 20 },
  field: { minHeight: 56, borderWidth: 1, borderRadius: radii.md, paddingHorizontal: spacing(1.5), paddingVertical: 12, fontWeight: "500" },
  multiline: { minHeight: 120, textAlignVertical: "top" },
  fieldHint: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
  fieldError: { fontSize: 13, lineHeight: 18, fontWeight: "700" },
  navSafe: { backgroundColor: "transparent" },
  navRow: { minHeight: 82, flexDirection: "row", alignItems: "stretch", padding: 6, borderWidth: 1, borderRadius: 27, gap: 4, ...elevation.card },
  navItem: { flex: 1, minWidth: 0, minHeight: 68, borderRadius: 21, paddingHorizontal: 4, paddingVertical: 7, alignItems: "center", justifyContent: "center", gap: 3 },
  navItemVisualContent: { alignItems: "center", justifyContent: "center", gap: 3 },
  navIcon: { width: 42, height: 30, alignItems: "center", justifyContent: "center" },
  navLabel: { lineHeight: 16, fontWeight: "800", textAlign: "center" },
  progressRow: { flexDirection: "row", gap: 7 },
  progressBar: { flex: 1, height: 5, borderRadius: 3 },
});
