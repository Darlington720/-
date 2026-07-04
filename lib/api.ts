import { SIGNALING_URL } from "@/lib/config";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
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
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || res.statusText;
    throw new Error(msg);
  }
  return data as T;
}

export async function registerUser(input: {
  name: string;
  email?: string;
  phone: string;
  password: string;
  role?: "USER" | "HELPER";
  language?: string;
}) {
  const body = JSON.stringify({
    name: input.name,
    email: input.email?.trim() || undefined,
    phone: input.phone,
    password: input.password,
    role: input.role ?? "USER",
    language: input.language ?? "en",
  });
  const res = await apiFetch<{
    token: string;
    profile: { id: string; name: string; phone: string; email?: string | null };
  }>("/auth/register", { method: "POST", body });
  setAuthToken(res.token);
  return res;
}

export async function login(input: { email?: string; phone?: string; password: string }) {
  const body = JSON.stringify({
    email: input.email?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    password: input.password,
  });
  const res = await apiFetch<{ token: string; profile: any }>("/auth/login", {
    method: "POST",
    body,
  });
  setAuthToken(res.token);
  return res;
}

export async function getMe() {
  return apiFetch<{ me: any }>("/api/me", { method: "GET" });
}

export async function updateMe(input: Partial<{ language: string }>) {
  return apiFetch<any>("/api/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function getStats() {
  return apiFetch<{ users: number; helpers: number }>("/api/stats", {
    method: "GET",
  });
}
