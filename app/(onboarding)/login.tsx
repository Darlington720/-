import React, { useMemo, useState } from "react";
import {
  Alert,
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
import { useRouter } from "expo-router";
import { login, getMe } from "@/lib/api";

export default function Login() {
  const r = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid = useMemo(() => {
    const emailOk = /.+@.+\..+/.test(email.trim());
    const passOk = password.length >= 6;
    return emailOk && passOk;
  }, [email, password]);

  const onSubmit = async () => {
    if (!isValid) return;
    setError(null);
    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      const meRes = await getMe().catch(() => ({ me: null }));
      const dest = meRes?.me?.role === "HELPER" ? "/(helper)/home" : "/(tabs)";
      r.replace(dest);
    } catch (e: any) {
      setError(e?.message || "Login failed. Please try again.");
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
            <Text style={styles.heroEyebrow}>Trusted Eyes</Text>
            <Text style={styles.heroTitle}>Welcome back</Text>
            <Text style={styles.heroSubtitle}>
              Sign in to guide someone as a helper or request assistance as a
              blind user. We’ll route you automatically.
            </Text>
          </View>

          <View style={styles.inputCard}>
            <Text style={styles.sectionLabel}>Sign-in details</Text>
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
                accessibilityHint="Enter the email you used when registering"
              />
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Password</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    Alert.alert(
                      "Reset password",
                      "Email support@trustedeyes.org and we’ll help you reset it."
                    )
                  }
                >
                  <Text style={styles.labelLink}>Forgot?</Text>
                </Pressable>
              </View>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={"#95A1B7"}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                textContentType={"password"}
                returnKeyType="done"
                style={styles.input}
                accessibilityLabel="Password"
                accessibilityHint="Enter your account password"
              />
            </View>
          </View>

          <View style={styles.bottomCard}>
            <TEButton
              title={isValid ? "Log in" : "Enter email and password"}
              onPress={onSubmit}
              loading={loading}
              disabled={!isValid || loading}
              style={[styles.submit, { opacity: isValid ? 1 : 0.9 }]}
              accessibilityLabel="Submit login details"
            />

            <Text style={styles.safeNote}>
              Tip: If you’re blind, keep your phone volume up so helpers can
              reach you quickly after logging in.
            </Text>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.divider} />

            <Text style={styles.loginText}>
              Don’t have an account?{" "}
              <Text
                accessibilityRole="link"
                onPress={() => r.push("/(onboarding)/register")}
                style={styles.loginLink}
              >
                Create one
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
  heroEyebrow: {
    color: "#cfdcff",
    textTransform: "uppercase",
    fontSize: 12,
    letterSpacing: 1,
    fontWeight: "700",
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: "700",
    color: "#fff",
    marginTop: spacing(1),
  },
  heroSubtitle: {
    color: "#eef4ff",
    marginTop: spacing(1),
    lineHeight: 22,
  },
  inputCard: {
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
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  labelLink: { color: colors.primary, fontWeight: "600" },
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
  safeNote: {
    textAlign: "center",
    color: colors.sub,
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: colors.danger,
    textAlign: "center",
    marginTop: spacing(1),
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginTop: spacing(1),
  },
  loginText: {
    marginTop: spacing(1),
    textAlign: "center",
    color: colors.sub,
  },
  loginLink: {
    color: colors.primary,
    fontWeight: "700",
  },
});
