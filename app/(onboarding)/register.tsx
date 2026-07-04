import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  ScrollView,
  Pressable,
} from "react-native";
import Screen from "@/components/Screen";
import TEButton from "@/components/TEButton";
import { colors, radii, spacing } from "@/lib/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { registerUser, getMe } from "@/lib/api";

export default function Register() {
  const r = useRouter();
  const { role: roleParam } = useLocalSearchParams<{ role?: string }>();
  const initialRole = roleParam === "HELPER" ? "HELPER" : "USER";
  const [selectedRole, setSelectedRole] = useState<"USER" | "HELPER">(
    initialRole
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid = useMemo(() => {
    const nameOk = fullName.trim().length >= 2;
    const emailOk = /.+@.+\..+/.test(email.trim());
    const phoneDigits = phone.replace(/\D/g, "");
    const phoneOk = phoneDigits.length >= 8;
    const passOk = password.length >= 8;
    return nameOk && emailOk && phoneOk && passOk;
  }, [fullName, email, phone, password]);

  const onSubmit = async () => {
    if (!isValid) return;
    setError(null);
    setLoading(true);
    try {
      await registerUser({
        name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: password,
        role: selectedRole,
        language: "en",
      });
      // Optionally warm up user data
      await getMe().catch(() => {});
      const next =
        selectedRole === "HELPER"
          ? "/(helper)/home"
          : "/(tabs)/index";
      r.push(`/(onboarding)/language?next=${encodeURIComponent(next)}`);
    } catch (e: any) {
      setError(e?.message || "Registration failed. Please try again.");
    }
    setLoading(false);
  };

  return (
    <Screen
      safeAreaStyle={styles.safeArea}
      style={{ flex: 1, backgroundColor: "#f7f9ff" }}
    >
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: "padding", android: undefined })}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroCard}>
            <Text style={styles.heroStep}>Step 1 of 2</Text>
            <Text style={styles.heroTitle}>
              {selectedRole === "HELPER"
                ? "Volunteer profile"
                : "Create your account"}
            </Text>
            <Text style={styles.heroSubtitle}>
              {selectedRole === "HELPER"
                ? "Tell us who you are so blind users know they can trust you."
                : "Share a few details so a helper can recognize and support you fast."}
            </Text>
          </View>

          <View style={styles.roleSwitcher}>
            {["USER", "HELPER"].map((role) => {
              const isActive = selectedRole === role;
              const title =
                role === "HELPER"
                  ? "I want to volunteer"
                  : "I need visual assistance";
              const desc =
                role === "HELPER"
                  ? "You can see and want to guide someone who is blind."
                  : "You are blind or low-vision and need a helper.";
              return (
                <Pressable
                  key={role}
                  style={[styles.roleCard, isActive && styles.roleCardActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  onPress={() => setSelectedRole(role as "USER" | "HELPER")}
                >
                  <Text
                    style={[styles.roleTitle, isActive && styles.roleTitleActive]}
                  >
                    {title}
                  </Text>
                  <Text
                    style={[styles.roleDesc, isActive && styles.roleDescActive]}
                  >
                    {desc}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.inputsCard}>
            <Text style={styles.sectionLabel}>Your details</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Full name</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="John Doe"
                placeholderTextColor={"#95A1B7"}
                autoCapitalize="words"
                textContentType="name"
                returnKeyType="next"
                style={styles.input}
                accessibilityLabel="Full name"
                accessibilityHint="Tell us how helpers should address you"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={"#95A1B7"}
                autoCapitalize="none"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="next"
                style={styles.input}
                accessibilityLabel="Email address"
                accessibilityHint="We use this to send updates and receipts"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Phone number</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="e.g. +256 700 000000"
                placeholderTextColor={"#95A1B7"}
                keyboardType={
                  Platform.OS === "ios"
                    ? "numbers-and-punctuation"
                    : "phone-pad"
                }
                textContentType="telephoneNumber"
                returnKeyType="next"
                style={styles.input}
                accessibilityLabel="Phone number"
                accessibilityHint="Include country code so we can reach you"
              />
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Password</Text>
                <Text style={styles.labelHint}>8+ characters</Text>
              </View>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={"#95A1B7"}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                textContentType={
                  Platform.OS === "ios" ? "newPassword" : "password"
                }
                returnKeyType="done"
                style={styles.input}
                accessibilityLabel="Password"
                accessibilityHint="Choose something only you know"
              />
            </View>
          </View>

          <View style={styles.bottomCard}>
            <TEButton
              title={isValid ? "Continue" : "Fill all fields"}
              onPress={onSubmit}
              loading={loading}
              disabled={!isValid || loading}
              style={[styles.submit, { opacity: isValid ? 1 : 0.9 }]}
              accessibilityLabel="Submit registration details"
            />
            <Text style={styles.safeNote}>
              Your info is kept private and shared only with verified helpers.
            </Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Text style={styles.loginText}>
              Already have an account?{" "}
              <Text
                accessibilityRole="link"
                onPress={() => r.push("/(onboarding)/login")}
                style={styles.loginLink}
              >
                Log in
              </Text>
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: "#f7f9ff" },
  scrollContent: {
    paddingVertical: spacing(2),
    gap: spacing(2.5),
  },
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: spacing(2.5),
    shadowColor: colors.primary,
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  heroStep: {
    color: "#cfdcff",
    textTransform: "uppercase",
    fontSize: 12,
    letterSpacing: 1,
    fontWeight: "700",
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginTop: spacing(1),
  },
  heroSubtitle: {
    color: "#eef4ff",
    marginTop: spacing(1),
    lineHeight: 22,
  },
  roleSwitcher: {
    flexDirection: "row",
    gap: spacing(1),
  },
  roleCard: {
    flex: 1,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing(1.5),
    backgroundColor: colors.bg,
  },
  roleCardActive: {
    borderColor: colors.primary,
    backgroundColor: "#eaf0ff",
  },
  roleTitle: { fontSize: 16, fontWeight: "600", color: colors.text },
  roleTitleActive: { color: colors.primaryDark },
  roleDesc: { color: colors.sub, marginTop: spacing(0.5) },
  roleDescActive: { color: colors.primaryDark },
  inputsCard: {
    backgroundColor: colors.bg,
    borderRadius: radii.lg,
    padding: spacing(2),
    borderWidth: 1,
    borderColor: colors.line,
    gap: spacing(1.5),
  },
  sectionLabel: {
    color: colors.sub,
    textTransform: "uppercase",
    fontSize: 12,
    letterSpacing: 0.8,
    fontWeight: "700",
  },
  field: { gap: spacing(0.5) },
  label: { color: colors.sub, fontSize: 14, fontWeight: "600" },
  labelRow: { flexDirection: "row", justifyContent: "space-between" },
  labelHint: { color: colors.sub, fontSize: 12 },
  input: {
    backgroundColor: colors.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing(1.5),
    paddingVertical: spacing(1),
    color: colors.text,
    fontSize: 16,
  },
  bottomCard: {
    backgroundColor: colors.bg,
    borderRadius: radii.lg,
    padding: spacing(2),
    borderWidth: 1,
    borderColor: colors.line,
    gap: spacing(1),
  },
  submit: {},
  safeNote: { textAlign: "center", color: colors.sub, fontSize: 13 },
  error: {
    color: colors.danger,
    textAlign: "center",
    marginTop: spacing(1),
  },
  loginText: {
    marginTop: spacing(1),
    textAlign: "center",
    color: colors.sub,
  },
  loginLink: {
    color: colors.primary ?? "#2e7dff",
    fontWeight: "700",
  },
});
