import axios from "axios";

import { apiBaseUrl } from "@/util/env";

export type WebUser = {
  user_id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  email_verified: boolean;
  google_linked: boolean;
  organization_id: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
};

export type WebOrganizationSummary = {
  organization_id: string;
  organization_name: string;
};

export type WebSessionResponse = {
  user: WebUser;
  organization: WebOrganizationSummary;
  csrf_token: string;
  expires_at: string;
};

export type AuthProvidersResponse = {
  password_enabled: boolean;
  google_enabled: boolean;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
};

const authHttp = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    "x-user-agent": "skyvern-ui",
  },
});

export async function fetchAuthProviders(): Promise<AuthProvidersResponse> {
  try {
    const response =
      await authHttp.get<AuthProvidersResponse>("/auth/providers");
    return response.data;
  } catch {
    return { password_enabled: true, google_enabled: false };
  }
}

export async function fetchCurrentSession(): Promise<WebSessionResponse | null> {
  try {
    const response = await authHttp.get<WebSessionResponse>("/auth/me");
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function loginWithPassword(
  input: LoginInput,
): Promise<WebSessionResponse> {
  const response = await authHttp.post<WebSessionResponse>(
    "/auth/login",
    input,
  );
  return response.data;
}

export async function registerWithPassword(
  input: RegisterInput,
): Promise<WebSessionResponse> {
  const response = await authHttp.post<WebSessionResponse>(
    "/auth/register",
    input,
  );
  return response.data;
}

export async function logoutSession(csrfToken: string | null): Promise<void> {
  await authHttp.post(
    "/auth/logout",
    {},
    {
      headers: csrfToken ? { "X-CSRF-Token": csrfToken } : undefined,
    },
  );
}

export function sanitizeNextPath(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/discover";
  }
  if (next.startsWith("/login") || next.startsWith("/signup")) {
    return "/discover";
  }
  return next;
}

export function getGoogleAuthStartUrl(nextPath?: string | null): string {
  const base = apiBaseUrl.replace(/\/$/, "");
  const query =
    nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? `?next=${encodeURIComponent(nextPath)}`
      : "";
  return `${base}/auth/google/login${query}`;
}
