import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, ColorSchemeName } from "react-native";
import { AppColors, getThemeColors } from "@/lib/theme";
import { AccountProfile, getMe, isApiError, restoreAuthProfile, restoreAuthToken, setAuthToken, setStoredAuthProfile } from "@/lib/api";
import { languageNameFromCode } from "@/services/languages";

export type UserRole = "blind" | "volunteer";

type ExperienceValue = {
  authReady: boolean;
  profile: AccountProfile | null;
  setProfile: (profile: AccountProfile | null) => void;
  accountSetupPending: boolean;
  setAccountSetupPending: (pending: boolean) => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  language: string;
  setLanguage: (language: string) => void;
  volunteerLanguages: string[];
  setVolunteerLanguages: (languages: string[]) => void;
  scheme: ColorSchemeName;
  setScheme: (scheme: ColorSchemeName) => void;
  highContrast: boolean;
  setHighContrast: (value: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => void;
  voiceGuidance: boolean;
  setVoiceGuidance: (value: boolean) => void;
  haptics: boolean;
  setHaptics: (value: boolean) => void;
  captions: boolean;
  setCaptions: (value: boolean) => void;
  translation: boolean;
  setTranslation: (value: boolean) => void;
  offline: boolean;
  setOffline: (value: boolean) => void;
  available: boolean;
  setAvailable: (value: boolean) => void;
  textScale: number;
  setTextScale: (value: number) => void;
  colors: AppColors;
  announce: (message: string) => void;
};

const ExperienceContext = createContext<ExperienceValue | null>(null);

export function ExperienceProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfileState] = useState<AccountProfile | null>(null);
  const [accountSetupPending, setAccountSetupPending] = useState(false);
  const [role, setRole] = useState<UserRole>("blind");
  const [language, setLanguage] = useState("English");
  const [volunteerLanguages, setVolunteerLanguages] = useState<string[]>(["English"]);
  // TrustedEyes intentionally starts in light mode for a bright, calm default.
  // Dark mode remains an explicit user choice in Appearance settings.
  const [scheme, setScheme] = useState<ColorSchemeName>("light");
  const [highContrast, setHighContrast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [voiceGuidance, setVoiceGuidance] = useState(true);
  const [haptics, setHaptics] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [translation, setTranslation] = useState(true);
  const [offline, setOffline] = useState(false);
  const [available, setAvailable] = useState(true);
  const [textScale, setTextScale] = useState(1);
  const colors = useMemo(() => getThemeColors(scheme, highContrast), [scheme, highContrast]);
  const setProfile = useCallback((nextProfile: AccountProfile | null) => {
    setProfileState(nextProfile);
    if (!nextProfile) setAccountSetupPending(false);
    void setStoredAuthProfile(nextProfile);
  }, []);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const [token, cachedProfile] = await Promise.all([restoreAuthToken(), restoreAuthProfile()]);
        if (!active) return;

        if (cachedProfile) {
          setProfileState(cachedProfile);
          setRole(cachedProfile.role === "HELPER" ? "volunteer" : "blind");
          setLanguage(languageNameFromCode(cachedProfile.language));
          setVolunteerLanguages((cachedProfile.languages?.length ? cachedProfile.languages : [cachedProfile.language]).map(languageNameFromCode));
          setAvailable(cachedProfile.available);
          setAuthReady(true);
        }

        if (!token) {
          if (cachedProfile) {
            setProfileState(null);
            await setStoredAuthProfile(null);
          }
          return;
        }

        const { me } = await getMe();
        if (!active) return;
        setProfileState(me);
        await setStoredAuthProfile(me);
        setRole(me.role === "HELPER" ? "volunteer" : "blind");
        setLanguage(languageNameFromCode(me.language));
        setVolunteerLanguages((me.languages?.length ? me.languages : [me.language]).map(languageNameFromCode));
        setAvailable(me.available);
      } catch (error) {
        // A temporary network failure should never sign somebody out. Only a
        // rejected token clears the locally persisted session.
        if (isApiError(error) && (error.status === 401 || error.code === "UNAUTHENTICATED")) {
          await Promise.all([setAuthToken(null), setStoredAuthProfile(null)]);
          if (active) setProfileState(null);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    };
    void restoreSession();
    return () => { active = false; };
  }, []);

  const value = useMemo<ExperienceValue>(() => ({
    authReady, profile, setProfile, accountSetupPending, setAccountSetupPending,
    role, setRole, language, setLanguage, volunteerLanguages, setVolunteerLanguages, scheme, setScheme, highContrast, setHighContrast,
    reducedMotion, setReducedMotion, voiceGuidance, setVoiceGuidance, haptics, setHaptics,
    captions, setCaptions, translation, setTranslation, offline, setOffline, available,
    setAvailable, textScale, setTextScale, colors,
    announce: (message) => AccessibilityInfo.announceForAccessibility(message),
  }), [authReady, profile, setProfile, accountSetupPending, role, language, volunteerLanguages, scheme, highContrast, reducedMotion, voiceGuidance, haptics, captions, translation, offline, available, textScale, colors]);

  return <ExperienceContext.Provider value={value}>{children}</ExperienceContext.Provider>;
}

export function useExperience() {
  const value = useContext(ExperienceContext);
  if (!value) throw new Error("useExperience must be used inside ExperienceProvider");
  return value;
}
