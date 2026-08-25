import React, { useEffect, useRef, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AccessibilityHidden, AppScreen, Button, Card, Field, IconName, ProgressSteps, ScreenHeader, StatusBanner, ToggleRow } from "@/components/design-system";
import { useExperience, UserRole } from "@/context/ExperienceContext";
import { authenticateWithGoogle, getAuthToken, isApiError, login, registerUser, updateMe, updateVolunteerLanguages } from "@/lib/api";
import { radii, spacing, type } from "@/lib/theme";
import { GoogleIdentity, GoogleSignInError, openGoogleSignIn } from "@/services/google-auth";
import { registerForCallNotifications } from "@/services/call-notifications";
import { languageCodeFromName, languageNameFromCode, SUPPORTED_LANGUAGES } from "@/services/languages";

export function SplashScreen() {
  const router = useRouter();
  const { colors, reducedMotion } = useExperience();
  useEffect(() => { const id = setTimeout(() => router.replace("/"), reducedMotion ? 100 : 900); return () => clearTimeout(id); }, [router, reducedMotion]);
  return <AppScreen scroll={false} background={colors.primary} testID="splash-screen"><View style={styles.splash}><View style={[styles.splashMark, { backgroundColor: colors.onPrimary }]}><MaterialCommunityIcons name="eye-outline" size={62} color={colors.primary} /></View><Text accessibilityRole="header" style={[styles.splashTitle, { color: colors.onPrimary }]}>TrustedEyes</Text><Text style={[styles.splashSubtitle, { color: colors.onPrimary }]}>See more. Live more.</Text></View></AppScreen>;
}

export function OnboardingIntroScreen() {
  const router = useRouter();
  const { colors, textScale } = useExperience();
  const features: [IconName, string, string][] = [
    ["robot-outline", "Ask AI first", "Point your camera and ask a question by voice or text."],
    ["account-voice", "Talk to a person", "Request a volunteer in your preferred language."],
    ["human", "Set up for you", "Choose voice, contrast, text, captions, and motion."],
  ];
  return <AppScreen bottom={<Button label="Continue" size="large" trailingIcon="arrow-right" onPress={() => router.push("/demo/language" as never)} />}>
    <ScreenHeader title="Help that meets you where you are" subtitle="TrustedEyes keeps every journey simple, private, and easy to hear." />
    <ProgressSteps current={1} total={4} />
    <View style={styles.featureList}>{features.map(([icon, title, description], index) => <View key={title} style={styles.featureRow}><View style={[styles.featureIcon, { backgroundColor: index === 1 ? colors.accentSoft : colors.primarySoft }]}><MaterialCommunityIcons name={icon} size={28} color={index === 1 ? colors.accent : colors.primary} /></View><View style={styles.featureCopy}><Text style={[styles.featureTitle, { color: colors.text, fontSize: 18 * textScale }]}>{title}</Text><Text style={[styles.featureDescription, { color: colors.sub, fontSize: 15 * textScale }]}>{description}</Text></View></View>)}</View>
    <Card tone="soft"><Text style={[styles.noteTitle, { color: colors.text }]}>You stay in control</Text><Text style={[styles.noteCopy, { color: colors.sub }]}>You can change accessibility, language, privacy, and data settings at any time.</Text></Card>
  </AppScreen>;
}

export function LanguageScreen() {
  const router = useRouter();
  const { colors, role, language, setLanguage, volunteerLanguages, setVolunteerLanguages, announce, textScale, setProfile, setAccountSetupPending } = useExperience();
  const volunteer = role === "volunteer";
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const savingRef = useRef(false);
  const finish = async () => {
    if (savingRef.current) return;
    const selectedLanguage = volunteer ? volunteerLanguages[0] : language;
    if (!selectedLanguage) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(undefined);
    try {
      if (getAuthToken()) {
        const profile = volunteer
          ? await updateVolunteerLanguages(volunteerLanguages.map(languageCodeFromName))
          : await updateMe({ language: languageCodeFromName(selectedLanguage) });
        setProfile(profile);
      }
      setLanguage(selectedLanguage);
      if (volunteer) {
        announce("Language saved. Allow notifications so assistance calls can reach you in the background.");
        await registerForCallNotifications().catch(() => null);
      }
      announce("Language saved. Welcome to TrustedEyes.");
      setAccountSetupPending(false);
      router.replace(volunteer ? "/demo/home-volunteer" as never : "/demo/home-blind" as never);
    } catch (error: unknown) {
      const message = isApiError(error) ? error.message : "We could not save your language. Check your connection and try again.";
      setSaveError(message);
      announce(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const choose = (name: string) => {
    if (savingRef.current) return;
    if (!volunteer) {
      setLanguage(name);
      announce(`${name} selected`);
      return;
    }
    const selected = volunteerLanguages.includes(name);
    const next = selected ? volunteerLanguages.filter(item => item !== name) : [...volunteerLanguages, name];
    setVolunteerLanguages(next);
    announce(`${name} ${selected ? "removed" : "selected"}`);
  };
  return <AppScreen bottom={<Button testID="language-submit" label="Finish setup" size="large" loading={saving} disabled={saving || (volunteer && volunteerLanguages.length === 0)} onPress={finish} />}>
    <ScreenHeader title={volunteer ? "Which languages can you use?" : "Which language do you prefer?"} subtitle={volunteer ? "Choose every language you can comfortably speak. We’ll use them to route assistance calls." : "We’ll use this language for the app and to find a volunteer you can understand."} />
    <ProgressSteps current={3} total={3} />
    {saveError ? <StatusBanner tone="danger" title={saveError} /> : null}
    <View accessibilityRole={volunteer ? undefined : "radiogroup"} style={styles.languageList}>{SUPPORTED_LANGUAGES.map(({ name, code }) => { const selected = volunteer ? volunteerLanguages.includes(name) : language === name; return <Pressable accessible key={code} accessibilityRole={volunteer ? "checkbox" : "radio"} accessibilityLabel={name} accessibilityHint={volunteer ? "Double tap to add or remove this language" : "Double tap to use this language"} accessibilityState={{ checked: selected, disabled: saving }} disabled={saving} onPress={() => choose(name)} style={({ pressed }) => [styles.languageRow, { backgroundColor: selected ? colors.primarySoft : colors.surface, borderColor: selected ? colors.primary : colors.line, opacity: saving ? 0.64 : pressed ? 0.82 : 1 }]}><AccessibilityHidden style={styles.languageVisualContent}><View style={styles.languageCopy}><Text style={[styles.languageName, { color: colors.text, fontSize: 17 * textScale }]}>{name}</Text></View><MaterialCommunityIcons name={selected ? (volunteer ? "checkbox-marked-circle" : "radiobox-marked") : (volunteer ? "checkbox-blank-circle-outline" : "radiobox-blank")} size={28} color={selected ? colors.primary : colors.muted} /></AccessibilityHidden></Pressable>; })}</View>
    <Card tone="soft"><View style={styles.inline}><MaterialCommunityIcons name={volunteer ? "call-merge" : "account-voice"} size={22} color={colors.primary} /><Text style={[styles.noteCopy, { color: colors.text, flex: 1 }]}>{volunteer ? "You may receive calls requiring any selected language. Change these choices later in Profile." : "TrustedEyes will try this language first whenever you request a volunteer."}</Text></View></Card>
  </AppScreen>;
}

export function AccessibilitySetupScreen() {
  const router = useRouter();
  const x = useExperience();
  return <AppScreen bottom={<Button label="Save and continue" size="large" onPress={() => router.push("/demo/role-selection" as never)} />}>
    <ScreenHeader title="Make TrustedEyes comfortable" subtitle="Try these settings now. Every control can be changed later." />
    <ProgressSteps current={3} total={4} />
    <ToggleRow icon="account-voice" title="Voice guidance" subtitle="Read important actions and status changes aloud" value={x.voiceGuidance} onValueChange={x.setVoiceGuidance} />
    <ToggleRow icon="contrast-box" title="High contrast" subtitle="Stronger borders and higher color contrast" value={x.highContrast} onValueChange={x.setHighContrast} />
    <ToggleRow icon="motion-pause-outline" title="Reduce motion" subtitle="Replace movement with gentle fades" value={x.reducedMotion} onValueChange={x.setReducedMotion} />
    <ToggleRow icon="gesture-tap-hold" title="Haptic feedback" subtitle="Feel confirmations for important actions" value={x.haptics} onValueChange={x.setHaptics} />
    <Card tone="soft"><Text style={[styles.noteTitle, { color: x.colors.text }]}>Text size</Text><View style={styles.sizeChoices}>{[[0.9,"A"],[1,"A"],[1.2,"A"]].map(([scale,label], index) => <Pressable key={String(scale)} accessibilityRole="radio" accessibilityLabel={["Small","Standard","Large"][index] + " text"} accessibilityState={{ checked: x.textScale === scale }} onPress={() => x.setTextScale(scale as number)} style={[styles.sizeChoice, { backgroundColor: x.textScale === scale ? x.colors.primary : x.colors.surface, borderColor: x.colors.line }]}><Text style={{ color: x.textScale === scale ? x.colors.onPrimary : x.colors.text, fontWeight: "800", fontSize: [16,20,26][index] }}>{label}</Text></Pressable>)}</View></Card>
  </AppScreen>;
}

export function RoleSelectionScreen() {
  const router = useRouter();
  const { colors, role, setRole, textScale } = useExperience();
  const choose = (nextRole: UserRole) => { setRole(nextRole); router.push("/demo/create-account" as never); };
  return <AppScreen>
    <ScreenHeader title="How will you use TrustedEyes?" subtitle="Choose one option. Setup takes only two more short steps." />
    <ProgressSteps current={1} total={3} />
    <RoleCard icon="eye-outline" title="I need visual assistance" description="Ask AI or connect to a volunteer using your rear camera." selected={role === "blind"} onPress={() => choose("blind")} colors={colors} scale={textScale} />
    <RoleCard icon="hand-heart-outline" title="I want to volunteer" description="Answer assistance requests when you are available." selected={role === "volunteer"} onPress={() => choose("volunteer")} colors={colors} scale={textScale} />
    <Card tone="soft"><View style={styles.inline}><MaterialCommunityIcons name="shield-lock-outline" size={24} color={colors.primary} /><Text style={[styles.noteCopy, { color: colors.sub, flex: 1 }]}>Only the information needed for a request is shared. Volunteers never see private account details.</Text></View></Card>
  </AppScreen>;
}

function RoleCard({ icon, title, description, selected, onPress, colors, scale }: any) {
  return <Pressable accessible accessibilityRole="radio" accessibilityLabel={title} accessibilityHint={description} accessibilityState={{ checked: selected }} onPress={onPress} style={({ pressed }) => [styles.roleCard, { backgroundColor: selected ? colors.primary : colors.surface, borderColor: selected ? colors.primary : colors.line, opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}><AccessibilityHidden style={styles.roleCardVisualContent}><View style={[styles.roleIcon, { backgroundColor: selected ? "rgba(255,255,255,.14)" : colors.primarySoft }]}><MaterialCommunityIcons name={icon} size={34} color={selected ? colors.onPrimary : colors.primary} /></View><Text style={[styles.roleTitle, { color: selected ? colors.onPrimary : colors.text, fontSize: 21 * scale }]}>{title}</Text><Text style={[styles.roleDescription, { color: selected ? colors.onPrimary : colors.sub, fontSize: 15 * scale }]}>{description}</Text><MaterialCommunityIcons name="arrow-right" size={25} color={selected ? colors.onPrimary : colors.primary} /></AccessibilityHidden></Pressable>;
}

type AuthField = "name" | "phone" | "email" | "password";
type AuthErrors = Partial<Record<AuthField, string>>;

function getAuthFieldError(field: AuthField, value: string, create: boolean) {
  const trimmed = value.trim();
  if (field === "name") {
    if (!trimmed) return "Full name is required";
    if (trimmed.length < 2) return "Enter your full name";
  }
  if (field === "phone") {
    if (!trimmed) return "Phone number is required";
    if (!/^07\d{8}$/.test(trimmed)) return "Enter a 10-digit phone number starting with 07";
  }
  if (field === "email" && create) {
    if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "Enter a valid email address";
  }
  if (field === "password") {
    if (!value) return "Password is required";
    if (value.length < 8) return "Password must have at least 8 characters";
    if (value.length > 72) return "Password must have 72 characters or fewer";
  }
  return undefined;
}

export function AuthScreen({ mode }: { mode: "sign-in" | "create" }) {
  const router = useRouter();
  const { colors, role, announce, setProfile, setLanguage, setTranslation, setRole, setAccountSetupPending } = useExperience();
  const create = mode === "create";
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<AuthErrors>({});
  const [formError, setFormError] = useState<string>();
  const [googleIdentity, setGoogleIdentity] = useState<GoogleIdentity>();
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const nameRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const applySignedInProfile = (profile: Awaited<ReturnType<typeof authenticateWithGoogle>>["profile"]) => {
    const signedInRole = profile.role === "HELPER" ? "volunteer" : "blind";
    setAccountSetupPending(false);
    setProfile(profile);
    setRole(signedInRole);
    setLanguage(languageNameFromCode(profile.language));
    setTranslation(profile.translationEnabled);
    return signedInRole;
  };
  const continueWithGoogle = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setFormError(undefined);
    try {
      const identity = await openGoogleSignIn();
      if (!identity) return;
      try {
        const result = await authenticateWithGoogle({ idToken: identity.idToken });
        const signedInRole = applySignedInProfile(result.profile);
        announce("Signed in with Google.");
        router.replace(signedInRole === "volunteer" ? "/demo/home-volunteer" as never : "/demo/home-blind" as never);
      } catch (error: unknown) {
        if (isApiError(error) && error.code === "GOOGLE_PROFILE_REQUIRED") {
          if (!create) {
            const message = "No TrustedEyes account uses that Google account. Create an account first.";
            setFormError(message);
            announce(message);
            return;
          }
          setGoogleIdentity(identity);
          setName(identity.name);
          setEmail(identity.email);
          setPassword("");
          setErrors({});
          announce("Google account connected. Enter your phone number to continue.");
          setTimeout(() => phoneRef.current?.focus(), 100);
          return;
        }
        throw error;
      }
    } catch (error: unknown) {
      const message = error instanceof GoogleSignInError
        ? error.message
        : isApiError(error)
          ? error.message
          : "Google sign-in could not be completed. Please try again.";
      setFormError(message);
      announce(message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const values: Record<AuthField, string> = { name, phone, email, password };
  const clearFieldError = (field: AuthField) => {
    if (!errors[field] && !formError) return;
    setErrors(current => ({ ...current, [field]: undefined }));
    setFormError(undefined);
  };
  const validateField = (field: AuthField) => {
    const error = getAuthFieldError(field, values[field], create);
    setErrors(current => ({ ...current, [field]: error }));
  };
  const validateForm = () => {
    const fields: AuthField[] = create
      ? googleIdentity ? ["phone"] : ["name", "phone", "email", "password"]
      : ["phone", "password"];
    const nextErrors = fields.reduce<AuthErrors>((result, field) => {
      const error = getAuthFieldError(field, values[field], create);
      if (error) result[field] = error;
      return result;
    }, {});
    setErrors(nextErrors);
    const firstError = fields.find(field => nextErrors[field]);
    if (firstError) {
      const message = nextErrors[firstError]!;
      announce(message);
      ({ name: nameRef, phone: phoneRef, email: emailRef, password: passwordRef }[firstError]).current?.focus();
      return false;
    }
    return true;
  };
  const submit = async () => {
    if (submittingRef.current) return;
    setFormError(undefined);
    if (!validateForm()) return;
    Keyboard.dismiss();
    submittingRef.current = true;
    setSubmitting(true);
    try {
      if (create) {
        let createdProfile: Awaited<ReturnType<typeof authenticateWithGoogle>>["profile"];
        if (googleIdentity) {
          const result = await authenticateWithGoogle({
              idToken: googleIdentity.idToken,
              phone: phone.trim(),
              role: role === "blind" ? "USER" : "HELPER",
            });
          createdProfile = result.profile;
        } else {
          const result = await registerUser({
              name: name.trim(),
              phone: phone.trim(),
              email: email.trim(),
              password,
              role: role === "blind" ? "USER" : "HELPER",
            });
          createdProfile = result.profile;
        }
        setAccountSetupPending(true);
        setProfile(createdProfile);
        announce(`${googleIdentity ? "Google account" : "Account"} created. Choose your preferred language.`);
        router.replace("/demo/language" as never);
      } else {
        const result = await login({ phone: phone.trim(), password });
        const signedInRole = result.profile.role === "HELPER" ? "volunteer" : "blind";
        setProfile(result.profile);
        setAccountSetupPending(false);
        setRole(signedInRole);
        setLanguage(languageNameFromCode(result.profile.language));
        setTranslation(result.profile.translationEnabled);
        announce("Signed in successfully.");
        router.replace(signedInRole === "volunteer" ? "/demo/home-volunteer" as never : "/demo/home-blind" as never);
      }
    } catch (error: unknown) {
      const message = isApiError(error) ? error.message : "We could not connect to TrustedEyes. Check your internet connection and try again.";
      if (isApiError(error) && error.fieldErrors) setErrors(current => ({ ...current, ...error.fieldErrors }));
      setFormError(message);
      announce(message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return <AppScreen bottom={<Button testID={create ? "create-account-submit" : "sign-in-submit"} label={create ? googleIdentity ? "Create Google account" : "Create an account" : "Sign in"} size="large" loading={submitting} disabled={submitting} onPress={submit} />}>
    <ScreenHeader title={create ? role === "blind" ? "Create your account" : "Create your volunteer account" : "Welcome back"} subtitle={create ? googleIdentity ? "Enter your phone number to finish." : "Your details stay hidden during assistance calls." : "Use your phone number or continue with Google."} />
    {create ? <ProgressSteps current={2} total={3} /> : null}
    <Button label={googleIdentity ? "Change Google account" : "Continue with Google"} variant="secondary" size="large" icon="google" loading={submitting} disabled={submitting} onPress={() => void continueWithGoogle()} />
    {googleIdentity ? <StatusBanner tone="success" title="Google account connected" message={googleIdentity.email} /> : <View accessible={false} style={styles.authDivider}><View style={[styles.authDividerLine, { backgroundColor: colors.line }]} /><Text style={[styles.authDividerText, { color: colors.muted }]}>or use your details</Text><View style={[styles.authDividerLine, { backgroundColor: colors.line }]} /></View>}
    {formError ? <StatusBanner tone="danger" title={formError} /> : null}
    {create && !googleIdentity ? <Field ref={nameRef} testID="register-name" label="Full name" required error={errors.name} value={name} onChangeText={value => { setName(value); clearFieldError("name"); }} onBlur={() => validateField("name")} onSubmitEditing={() => phoneRef.current?.focus()} returnKeyType="next" blurOnSubmit={false} placeholder="e.g. Amina N." textContentType="name" autoComplete="name" /> : null}
    <Field ref={phoneRef} testID={create ? "register-phone" : "login-phone"} label="Phone number" required error={errors.phone} value={phone} onChangeText={value => { setPhone(value.replace(/\D/g, "").slice(0, 10)); clearFieldError("phone"); }} onBlur={() => validateField("phone")} onSubmitEditing={() => googleIdentity ? void submit() : (create ? emailRef : passwordRef).current?.focus()} returnKeyType={googleIdentity ? "done" : "next"} blurOnSubmit={false} placeholder="0700 000 000" keyboardType="number-pad" textContentType="telephoneNumber" autoComplete="tel" maxLength={10} hint="Use 10 digits starting with 07." />
    {create && !googleIdentity ? <Field ref={emailRef} testID="register-email" label="Email" error={errors.email} value={email} onChangeText={value => { setEmail(value); clearFieldError("email"); }} onBlur={() => validateField("email")} onSubmitEditing={() => passwordRef.current?.focus()} returnKeyType="next" blurOnSubmit={false} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" autoComplete="email" /> : null}
    {!googleIdentity ? <Field ref={passwordRef} testID={create ? "register-password" : "login-password"} label="Password" required error={errors.password} value={password} onChangeText={value => { setPassword(value); clearFieldError("password"); }} onBlur={() => validateField("password")} onSubmitEditing={() => void submit()} returnKeyType="done" placeholder="At least 8 characters" secureTextEntry textContentType="password" autoComplete={create ? "new-password" : "current-password"} hint={create ? "Use 8 or more characters." : undefined} /> : null}
    <Button label={create ? "Already have an account? Sign in" : "Need an account? Create one"} variant="ghost" onPress={() => router.replace(create ? "/login" : "/register")} />
    <Card tone="soft"><View style={styles.inline}><MaterialCommunityIcons name="lock-outline" size={22} color={colors.primary} /><Text style={[styles.noteCopy, { color: colors.sub, flex: 1 }]}>Your account details are kept private and are not shown during assistance calls.</Text></View></Card>
  </AppScreen>;
}

export function OtpScreen() {
  const router = useRouter();
  const { colors } = useExperience();
  const [code, setCode] = useState("");
  return <AppScreen bottom={<Button label="Verify phone number" size="large" disabled={code.length < 6} onPress={() => router.push("/demo/profile-setup" as never)} />}>
    <ScreenHeader title="Enter the 6-digit code" subtitle="We sent a verification code to +256 700 ••• 104." />
    <Field label="Verification code" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))} placeholder="000 000" keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" maxLength={6} />
    <Button label="Use 123456 for prototype" variant="secondary" onPress={() => setCode("123456")} />
    <View style={styles.center}><Text style={[styles.noteCopy, { color: colors.muted }]}>Didn’t receive it?</Text><Button label="Send a new code" variant="ghost" onPress={() => {}} /></View>
  </AppScreen>;
}

export function ProfileSetupScreen() {
  const router = useRouter();
  const { colors, role } = useExperience();
  return <AppScreen bottom={<Button label="Finish setup" size="large" onPress={() => router.replace(role === "blind" ? "/demo/home-blind" as never : "/demo/home-volunteer" as never)} />}>
    <ScreenHeader title="A little about you" subtitle={role === "blind" ? "Your account remains anonymous during volunteer calls." : "Callers see that you are verified, but not your name or profile photo."} />
    <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}><MaterialCommunityIcons name="account-outline" size={50} color={colors.primary} /></View>
    <Button label="Add a profile photo (optional)" variant="secondary" icon="camera-outline" onPress={() => {}} />
    <Field label="Account name" defaultValue="Amina" hint="Used for your account only. It is hidden during assistance calls." />
    <Field label="District (optional)" placeholder="e.g. Kampala" />
    {role === "volunteer" ? <Field label="Languages you can assist in" defaultValue="English, Luganda" /> : null}
    <Card tone="success"><View style={styles.inline}><MaterialCommunityIcons name="check-decagram-outline" size={24} color={colors.success} /><Text style={[styles.noteCopy, { color: colors.text, flex: 1 }]}>Names, phone numbers, profile photos, and exact locations are hidden during assistance calls.</Text></View></Card>
  </AppScreen>;
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing(1.25) },
  splashMark: { width: 116, height: 116, borderRadius: 38, alignItems: "center", justifyContent: "center", marginBottom: spacing(1) },
  splashTitle: { fontSize: 34, lineHeight: 40, fontWeight: "800", letterSpacing: -0.8 },
  splashSubtitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", opacity: 0.8 },
  featureList: { gap: spacing(2) },
  featureRow: { flexDirection: "row", gap: spacing(1.5), alignItems: "flex-start" },
  featureIcon: { width: 58, height: 58, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  featureCopy: { flex: 1, gap: 4, paddingTop: 2 },
  featureTitle: { fontWeight: "800", lineHeight: 24 },
  featureDescription: { fontWeight: "500", lineHeight: 22 },
  noteTitle: { ...type.h3 },
  noteCopy: { ...type.small },
  languageList: { gap: spacing(1) },
  languageRow: { minHeight: 68, borderRadius: radii.md, borderWidth: 1.5, paddingHorizontal: spacing(1.5), paddingVertical: spacing(1), flexDirection: "row", alignItems: "center", gap: spacing(1) },
  languageVisualContent: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing(1) },
  languageCopy: { flex: 1, gap: 1 },
  languageName: { fontWeight: "800", lineHeight: 23 },
  languageStatus: { fontSize: 12, lineHeight: 17, fontWeight: "500" },
  radio: { width: 25, height: 25, borderRadius: 13, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 13, height: 13, borderRadius: 7 },
  inline: { flexDirection: "row", alignItems: "center", gap: spacing(1) },
  authDivider: { minHeight: 28, flexDirection: "row", alignItems: "center", gap: spacing(1) },
  authDividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  authDividerText: { fontSize: 12, lineHeight: 18, fontWeight: "700" },
  sizeChoices: { flexDirection: "row", gap: spacing(1) },
  sizeChoice: { flex: 1, minHeight: 64, borderRadius: radii.md, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  roleCard: { minHeight: 200, borderRadius: radii.xl, borderWidth: 1.5, padding: spacing(2.5), gap: spacing(1), alignItems: "flex-start" },
  roleCardVisualContent: { flex: 1, width: "100%", gap: spacing(1), alignItems: "flex-start" },
  roleIcon: { width: 62, height: 62, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: spacing(0.5) },
  roleTitle: { fontWeight: "800", lineHeight: 27 },
  roleDescription: { fontWeight: "500", lineHeight: 22, opacity: 0.88, maxWidth: 420 },
  center: { alignItems: "center" },
  avatar: { width: 112, height: 112, borderRadius: 38, alignSelf: "center", alignItems: "center", justifyContent: "center" },
});
