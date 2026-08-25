export type GoogleIdentity = {
  idToken: string;
  name: string;
  email: string;
};

export class GoogleSignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleSignInError";
  }
}

export async function openGoogleSignIn(): Promise<GoogleIdentity | null> {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (!webClientId) throw new GoogleSignInError("Google sign-in is not configured for this build.");

  try {
    const {
      GoogleSignin,
      isSuccessResponse,
    } = await import("@react-native-google-signin/google-signin");

    GoogleSignin.configure({ webClientId, iosClientId });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null;

    const { idToken, user } = response.data;
    if (!idToken || !user.email) {
      throw new GoogleSignInError("Google did not return a verified account. Please try again.");
    }
    return {
      idToken,
      email: user.email,
      name: user.name?.trim() || user.email.split("@")[0] || "TrustedEyes user",
    };
  } catch (error: unknown) {
    if (error instanceof GoogleSignInError) throw error;
    const module = await import("@react-native-google-signin/google-signin").catch(() => null);
    if (module?.isErrorWithCode(error)) {
      if (error.code === module.statusCodes.IN_PROGRESS) {
        throw new GoogleSignInError("Google sign-in is already in progress.");
      }
      if (error.code === module.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new GoogleSignInError("Google Play Services is unavailable or needs an update.");
      }
      if (error.code === module.statusCodes.SIGN_IN_CANCELLED) return null;
    }
    throw new GoogleSignInError("Google sign-in could not start. Install the latest TrustedEyes development build and try again.");
  }
}

export async function clearGoogleSignIn(): Promise<void> {
  try {
    const { GoogleSignin } = await import("@react-native-google-signin/google-signin");
    await GoogleSignin.signOut();
  } catch {
    // Manual accounts and older native builds may not have a Google session.
  }
}

export async function disconnectGoogleSignIn(): Promise<void> {
  try {
    const { GoogleSignin } = await import("@react-native-google-signin/google-signin");
    await GoogleSignin.revokeAccess();
    await GoogleSignin.signOut();
  } catch {
    // Password accounts have no Google grant, and a revoked grant may already
    // be unavailable. Server-side account deletion must still complete.
  }
}
