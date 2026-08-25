import React from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AppScreen, Button, ScreenHeader } from "@/components/design-system";
import {
  AccessibilitySetupScreen, AuthScreen, LanguageScreen, OnboardingIntroScreen,
  OtpScreen, ProfileSetupScreen, RoleSelectionScreen, SplashScreen,
} from "@/components/prototype/OnboardingScreens";
import { BlindHomeScreen, VolunteerHomeScreen } from "@/components/prototype/HomeScreens";
import {
  AiAnalysingScreen, AiCameraScreen, AiConversationScreen, AiIntroScreen,
  AiPermissionScreen, AiQuestionScreen, AiResultScreen,
} from "@/components/prototype/AiScreens";
import {
  CallEndedScreen, ConnectionStateScreen, FeedbackScreen, LiveCallScreen,
  NoVolunteerScreen, ReportScreen, ReportSuccessScreen, RequestDetailsScreen,
  RequestPreparationScreen, RequestReviewScreen, VolunteerFoundScreen,
  VolunteerIncomingScreen, VolunteerSearchingScreen,
} from "@/components/prototype/CallScreens";
import {
  AboutScreen, AccessibilitySettingsScreen, AppearanceScreen,
  EditProfileScreen, EmergencyScreen, GeneralSettingsScreen,
  GenericStateScreen, HelpScreen, HistoryDetailScreen, HistoryScreen,
  LanguageSettingsScreen, NotificationsScreen, OfflineDataScreen,
  ProfileScreen, SettingsScreen,
} from "@/components/prototype/UtilityScreens";

export default function PrototypeRoute() {
  const { view } = useLocalSearchParams<{ view: string }>();
  const router = useRouter();
  switch (view) {
    case "splash": return <SplashScreen />;
    case "onboarding-intro": return <OnboardingIntroScreen />;
    case "language": return <LanguageScreen />;
    case "accessibility-setup": return <AccessibilitySetupScreen />;
    case "role-selection": return <RoleSelectionScreen />;
    case "sign-in": return <AuthScreen mode="sign-in" />;
    case "create-account": return <AuthScreen mode="create" />;
    case "otp": return <OtpScreen />;
    case "profile-setup": return <ProfileSetupScreen />;
    case "home-blind": return <BlindHomeScreen />;
    case "home-volunteer": return <VolunteerHomeScreen />;
    case "ai-intro": return <AiIntroScreen />;
    case "ai-permission": return <AiPermissionScreen />;
    case "ai-camera": return <AiCameraScreen />;
    case "ai-question": return <AiQuestionScreen />;
    case "ai-listening": return <AiQuestionScreen />;
    case "ai-analysing": return <AiAnalysingScreen />;
    case "ai-result": return <AiResultScreen />;
    case "ai-conversation": return <AiConversationScreen />;
    case "request-preparation": return <RequestPreparationScreen />;
    case "request-details": return <RequestDetailsScreen />;
    case "request-review": return <RequestReviewScreen />;
    case "volunteer-searching": return <VolunteerSearchingScreen />;
    case "no-volunteer": return <NoVolunteerScreen />;
    case "volunteer-found": return <VolunteerFoundScreen />;
    case "blind-call": return <LiveCallScreen perspective="blind" />;
    case "volunteer-incoming": return <VolunteerIncomingScreen />;
    case "volunteer-call": return <LiveCallScreen perspective="volunteer" />;
    case "reconnecting": return <ConnectionStateScreen state="reconnecting" />;
    case "call-failed": return <ConnectionStateScreen state="failed" />;
    case "call-ended": return <CallEndedScreen />;
    case "call-feedback": return <FeedbackScreen />;
    case "report": return <ReportScreen />;
    case "report-success": return <ReportSuccessScreen />;
    case "history": return <HistoryScreen />;
    case "history-detail": return <HistoryDetailScreen />;
    case "emergency": return <EmergencyScreen />;
    case "profile": return <ProfileScreen />;
    case "edit-profile": return <EditProfileScreen />;
    case "notifications": return <NotificationsScreen />;
    case "settings": return <SettingsScreen />;
    case "accessibility-settings": return <AccessibilitySettingsScreen />;
    case "language-settings": return <LanguageSettingsScreen />;
    case "offline-data": return <OfflineDataScreen />;
    case "general-settings": return <GeneralSettingsScreen />;
    case "appearance": return <AppearanceScreen />;
    case "help": return <HelpScreen />;
    case "about": return <AboutScreen />;
    case "loading-state": return <GenericStateScreen state="loading" />;
    case "error-state": return <GenericStateScreen state="error" />;
    case "success-state": return <GenericStateScreen state="success" />;
    default: return <AppScreen><ScreenHeader title="Screen not found" subtitle={`No prototype screen is registered for “${view}”.`} /><Button label="Return home" onPress={() => router.replace("/demo/home-blind" as never)} /></AppScreen>;
  }
}
