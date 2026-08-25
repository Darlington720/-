import { GRAPHQL_URL, SIGNALING_URL } from "@/lib/config";
import * as SecureStore from "expo-secure-store";
import { fetch as expoFetch } from "expo/fetch";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

let authToken: string | null = null;
const AUTH_TOKEN_KEY = "trusted-eyes-auth-token";
const AUTH_PROFILE_KEY = "trusted-eyes-auth-profile";

export type AccountProfile = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: "USER" | "HELPER" | "ADMIN";
  language: string;
  languages?: string[];
  translationEnabled: boolean;
  available: boolean;
  createdAt?: string;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, code?: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export async function setAuthToken(token: string | null) {
  authToken = token;
  if (token) await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
  else await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
}

export function getAuthToken() {
  return authToken;
}

export async function restoreAuthToken() {
  authToken = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  return authToken;
}

export async function setStoredAuthProfile(profile: AccountProfile | null) {
  if (profile) await SecureStore.setItemAsync(AUTH_PROFILE_KEY, JSON.stringify(profile));
  else await SecureStore.deleteItemAsync(AUTH_PROFILE_KEY);
}

export async function restoreAuthProfile() {
  const stored = await SecureStore.getItemAsync(AUTH_PROFILE_KEY);
  if (!stored) return null;
  try {
    const profile = JSON.parse(stored) as AccountProfile;
    if (!profile?.id || !profile?.role) throw new Error("Invalid stored profile");
    return profile;
  } catch {
    await SecureStore.deleteItemAsync(AUTH_PROFILE_KEY);
    return null;
  }
}

async function apiFetch<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(opts.headers as any),
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(`${SIGNALING_URL}${path}`, { ...opts, headers });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = (data && (typeof data.error === "string" ? data.error : data.message)) || "Something went wrong. Please try again.";
    throw new ApiError(message, res.status, data?.code, data?.fieldErrors);
  }
  return data as T;
}

type GraphQLErrorResponse = {
  message?: string;
  extensions?: {
    code?: string;
    fieldErrors?: Record<string, string>;
  };
};

export async function graphqlFetch<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let response: Response;
  try {
    response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    throw new ApiError("We could not connect to TrustedEyes. Check your internet connection and try again.", 0, "NETWORK_ERROR");
  }

  let payload: { data?: T; errors?: GraphQLErrorResponse[] } = {};
  try {
    payload = await response.json();
  } catch {
    throw new ApiError("TrustedEyes returned an invalid response. Please try again.", response.status, "INVALID_RESPONSE");
  }

  const firstError = payload.errors?.[0];
  if (!response.ok || firstError || !payload.data) {
    throw new ApiError(
      firstError?.message || "Something went wrong. Please try again.",
      response.status,
      firstError?.extensions?.code,
      firstError?.extensions?.fieldErrors,
    );
  }
  return payload.data;
}

export async function registerUser(input: {
  name: string;
  email?: string;
  phone: string;
  password: string;
  role?: "USER" | "HELPER";
  language?: string;
}) {
  const data = await graphqlFetch<{ register: { token: string; profile: AccountProfile } }>(
    `mutation Register($input: RegisterInput!) {
      register(input: $input) {
        token
        profile {
          id name phone email role language languages translationEnabled available createdAt
        }
      }
    }`,
    {
      input: {
        name: input.name,
        email: input.email?.trim() || undefined,
        phone: input.phone,
        password: input.password,
        role: input.role ?? "USER",
        language: input.language ?? "en",
      },
    },
  );
  const res = data.register;
  await Promise.all([setAuthToken(res.token), setStoredAuthProfile(res.profile)]);
  return res;
}

export async function authenticateWithGoogle(input: {
  idToken: string;
  phone?: string;
  role?: "USER" | "HELPER";
  language?: string;
}) {
  const data = await graphqlFetch<{ authenticateWithGoogle: { token: string; profile: AccountProfile } }>(
    `mutation AuthenticateWithGoogle($input: GoogleAuthInput!) {
      authenticateWithGoogle(input: $input) {
        token
        profile {
          id name phone email role language languages translationEnabled available createdAt
        }
      }
    }`,
    {
      input: {
        idToken: input.idToken,
        phone: input.phone?.trim() || undefined,
        role: input.role,
        language: input.language ?? "en",
      },
    },
  );
  const result = data.authenticateWithGoogle;
  await Promise.all([setAuthToken(result.token), setStoredAuthProfile(result.profile)]);
  return result;
}

export async function updateVolunteerLanguages(languages: string[]) {
  const data = await graphqlFetch<{ updateVolunteerLanguages: AccountProfile }>(
    `mutation UpdateVolunteerLanguages($languages: [String!]!) {
      updateVolunteerLanguages(languages: $languages) {
        id name phone email role language languages translationEnabled available createdAt
      }
    }`,
    { languages },
  );
  return data.updateVolunteerLanguages;
}

export async function login(input: { email?: string; phone?: string; password: string }) {
  const body = JSON.stringify({
    email: input.email?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    password: input.password,
  });
  const res = await apiFetch<{ token: string; profile: AccountProfile }>("/auth/login", {
    method: "POST",
    body,
  });
  await Promise.all([setAuthToken(res.token), setStoredAuthProfile(res.profile)]);
  return res;
}

export async function getMe() {
  const data = await graphqlFetch<{ me: AccountProfile | null }>(`query Me {
    me { id name phone email role language languages translationEnabled available createdAt }
  }`);
  if (!data.me) throw new ApiError("Please sign in again.", 401, "UNAUTHENTICATED");
  return { me: data.me };
}

export async function deleteMyAccount() {
  const data = await graphqlFetch<{ deleteMyAccount: boolean }>(
    `mutation DeleteMyAccount($confirmation: String!) {
      deleteMyAccount(confirmation: $confirmation)
    }`,
    { confirmation: "DELETE" },
  );
  return data.deleteMyAccount;
}

export type AgoraSession = {
  appId: string;
  channelName: string;
  token: string;
  uid: number;
  expiresInSeconds: number;
};

export type AssistanceRequest = {
  id: string;
  language: string;
  status: "SEARCHING" | "MATCHED" | "CONNECTING" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "NO_HELPERS" | "EXPIRED" | "FAILED";
  expiresAt: string;
  matchedAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
  rtcSession: AgoraSession | null;
};

const assistanceFields = `
  id language status expiresAt matchedAt startedAt endedAt createdAt updatedAt
  rtcSession { appId channelName token uid expiresInSeconds }
`;

export async function registerDevicePushToken(token: string, platform: "ios" | "android", provider: "expo" | "fcm" = "expo") {
  const data = await graphqlFetch<{ registerPushToken: boolean }>(
    `mutation RegisterPushToken($token: String!, $platform: String!, $provider: String!) {
      registerPushToken(token: $token, platform: $platform, provider: $provider)
    }`,
    { token, platform, provider },
  );
  return data.registerPushToken;
}

export async function unregisterDevicePushToken(token: string) {
  const data = await graphqlFetch<{ unregisterPushToken: boolean }>(
    `mutation UnregisterPushToken($token: String!) { unregisterPushToken(token: $token) }`,
    { token },
  );
  return data.unregisterPushToken;
}

export async function setVolunteerAvailability(available: boolean) {
  const data = await graphqlFetch<{ setVolunteerAvailability: AccountProfile }>(
    `mutation SetVolunteerAvailability($available: Boolean!) {
      setVolunteerAvailability(available: $available) {
        id name phone email role language languages translationEnabled available createdAt
      }
    }`,
    { available },
  );
  return data.setVolunteerAvailability;
}

export async function startAssistanceRequest() {
  const data = await graphqlFetch<{ startAssistanceRequest: AssistanceRequest }>(
    `mutation StartAssistanceRequest { startAssistanceRequest { ${assistanceFields} } }`,
  );
  return data.startAssistanceRequest;
}

export async function getAssistanceRequest(id: string) {
  const data = await graphqlFetch<{ assistanceRequest: AssistanceRequest }>(
    `query AssistanceRequest($id: ID!) { assistanceRequest(id: $id) { ${assistanceFields} } }`,
    { id },
  );
  return data.assistanceRequest;
}

export async function getPendingAssistanceRequests() {
  const data = await graphqlFetch<{ pendingAssistanceRequests: AssistanceRequest[] }>(
    `query PendingAssistanceRequests { pendingAssistanceRequests { ${assistanceFields} } }`,
  );
  return data.pendingAssistanceRequests;
}

export async function acceptAssistanceRequest(id: string) {
  const data = await graphqlFetch<{ acceptAssistanceRequest: AssistanceRequest }>(
    `mutation AcceptAssistanceRequest($id: ID!) { acceptAssistanceRequest(id: $id) { ${assistanceFields} } }`,
    { id },
  );
  return data.acceptAssistanceRequest;
}

export async function declineAssistanceRequest(id: string) {
  const data = await graphqlFetch<{ declineAssistanceRequest: boolean }>(
    `mutation DeclineAssistanceRequest($id: ID!) { declineAssistanceRequest(id: $id) }`,
    { id },
  );
  return data.declineAssistanceRequest;
}

export async function cancelAssistanceRequest(id: string) {
  const data = await graphqlFetch<{ cancelAssistanceRequest: AssistanceRequest }>(
    `mutation CancelAssistanceRequest($id: ID!) { cancelAssistanceRequest(id: $id) { ${assistanceFields} } }`,
    { id },
  );
  return data.cancelAssistanceRequest;
}

export async function markAssistanceCallActive(id: string) {
  const data = await graphqlFetch<{ markAssistanceCallActive: AssistanceRequest }>(
    `mutation MarkAssistanceCallActive($id: ID!) { markAssistanceCallActive(id: $id) { ${assistanceFields} } }`,
    { id },
  );
  return data.markAssistanceCallActive;
}

export async function endAssistanceCall(id: string) {
  const data = await graphqlFetch<{ endAssistanceCall: AssistanceRequest }>(
    `mutation EndAssistanceCall($id: ID!) { endAssistanceCall(id: $id) { ${assistanceFields} } }`,
    { id },
  );
  return data.endAssistanceCall;
}

export async function refreshAgoraToken(id: string) {
  const data = await graphqlFetch<{ refreshAgoraToken: AgoraSession }>(
    `mutation RefreshAgoraToken($id: ID!) { refreshAgoraToken(id: $id) { appId channelName token uid expiresInSeconds } }`,
    { id },
  );
  return data.refreshAgoraToken;
}

export async function updateMe(input: Partial<{ name: string; phone: string; email: string | null; language: string; translationEnabled: boolean }>) {
  return apiFetch<AccountProfile>("/api/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function getStats() {
  return apiFetch<{ users: number; helpers: number }>("/api/stats", {
    method: "GET",
  });
}

export type TrustedAiMessage = {
  role: "user" | "assistant";
  content: string;
};

export type TrustedAiImageMetadata = {
  width: number;
  height: number;
  bytes: number;
  processingMs: number;
  profile: "overview" | "detail";
};

export async function askTrustedAi(input: {
  imageDataUrl: string;
  imageId?: string;
  imageMetadata?: TrustedAiImageMetadata;
  question: string;
  history?: TrustedAiMessage[];
}) {
  return apiFetch<{ answer: string }>("/api/trusted-ai/ask", {
    method: "POST",
    body: JSON.stringify({
      ...(input.imageId ? { imageId: input.imageId } : { imageDataUrl: input.imageDataUrl }),
      imageMetadata: input.imageMetadata,
      question: input.question,
      history: input.history ?? [],
    }),
  });
}

export async function streamTrustedAi(
  input: {
    imageDataUrl: string;
    imageId?: string;
    imageMetadata?: TrustedAiImageMetadata;
    question: string;
    history?: TrustedAiMessage[];
  },
  onDelta: (delta: string) => void,
) {
  const requestStartedAt = performance.now();
  const requestBody = JSON.stringify({
    ...(input.imageId ? { imageId: input.imageId } : { imageDataUrl: input.imageDataUrl }),
    imageMetadata: input.imageMetadata,
    question: input.question,
    history: input.history ?? [],
  });
  const headers: Record<string, string> = {
    Accept: "text/event-stream",
    "Content-Type": "application/json",
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let response: Response;
  try {
    response = await expoFetch(`${SIGNALING_URL}/api/trusted-ai/stream`, {
      method: "POST",
      headers,
      body: requestBody,
    });
  } catch {
    throw new ApiError("We could not connect to TrustedEyes. Check your internet connection and try again.", 0, "NETWORK_ERROR");
  }

  if (!response.ok) {
    let payload: { error?: string; code?: string } = {};
    try {
      payload = JSON.parse(await response.text()) as typeof payload;
    } catch {
      // Use the stable fallback below.
    }
    if (payload.code === "IMAGE_EXPIRED" && input.imageId) {
      const { imageId: _expiredImageId, ...retryInput } = input;
      return streamTrustedAi(retryInput, onDelta);
    }
    throw new ApiError(
      payload.error || "Trusted AI could not analyse this image. Please try again.",
      response.status,
      payload.code,
    );
  }

  if (!response.body) {
    throw new ApiError("Trusted AI returned an invalid response. Please try again.", 502, "INVALID_STREAM");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let eventBuffer = "";
  let answer = "";
  let reasoningGuard: "checking" | "reasoning" | "answer" = "checking";
  let guardedBuffer = "";
  let firstVisibleTokenAt = 0;

  const emitVisibleText = (text: string, final = false) => {
    guardedBuffer += text;
    while (guardedBuffer) {
      if (reasoningGuard === "checking") {
        const candidate = guardedBuffer.trimStart();
        if (!final && "<think>".startsWith(candidate)) return;
        if (candidate.startsWith("<think>")) {
          guardedBuffer = candidate.slice("<think>".length);
          reasoningGuard = "reasoning";
          continue;
        }
        reasoningGuard = "answer";
      }
      if (reasoningGuard === "reasoning") {
        const end = guardedBuffer.toLowerCase().indexOf("</think>");
        if (end < 0) {
          guardedBuffer = guardedBuffer.slice(-8);
          return;
        }
        guardedBuffer = guardedBuffer.slice(end + "</think>".length).trimStart();
        reasoningGuard = "answer";
        continue;
      }
      const visible = guardedBuffer
        .replace(/[*_`]/g, "")
        .replace(/^#{1,6}\s*/gm, "");
      guardedBuffer = "";
      if (visible) {
        if (!firstVisibleTokenAt) firstVisibleTokenAt = performance.now();
        answer += visible;
        onDelta(visible);
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    eventBuffer += decoder.decode(value, { stream: !done });
    const events = eventBuffer.split(/\r?\n\r?\n/);
    eventBuffer = events.pop() ?? "";

    for (const event of events) {
      const data = event.split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      if (!data || data === "[DONE]") continue;
      try {
        const chunk = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string | null } }> };
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) emitVisibleText(delta);
      } catch {
        // Ignore malformed keep-alive events while retaining subsequent chunks.
      }
    }
    if (done) break;
  }

  emitVisibleText("", true);
  if (!answer.trim()) {
    throw new ApiError("Trusted AI returned an empty description. Please try another photo.", 502, "AI_EMPTY_RESPONSE");
  }
  console.info("Trusted AI performance", {
    requestBytes: requestBody.length,
    imageBytes: input.imageMetadata?.bytes,
    imageWidth: input.imageMetadata?.width,
    imageHeight: input.imageMetadata?.height,
    imageProfile: input.imageMetadata?.profile,
    imageProcessingMs: input.imageMetadata?.processingMs,
    firstVisibleTokenMs: firstVisibleTokenAt ? Math.round(firstVisibleTokenAt - requestStartedAt) : undefined,
    totalMs: Math.round(performance.now() - requestStartedAt),
    serverTiming: response.headers.get("server-timing") ?? undefined,
    groqRegion: response.headers.get("x-groq-region") ?? undefined,
  });
  return {
    answer: answer.trim(),
    imageId: response.headers.get("x-trusted-ai-image-id") ?? input.imageId,
  };
}

export async function transcribeTrustedAiAudio(input: {
  audioBase64: string;
  mimeType: "audio/m4a" | "audio/mp4" | "audio/webm" | "audio/wav" | "audio/ogg" | "audio/mpeg";
}) {
  return apiFetch<{ text: string }>("/api/trusted-ai/transcribe", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
