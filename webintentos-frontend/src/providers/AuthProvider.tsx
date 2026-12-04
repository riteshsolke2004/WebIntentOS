import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  fetchAuthProviders,
  fetchCurrentSession,
  loginWithPassword,
  logoutSession,
  registerWithPassword,
  type AuthProvidersResponse,
  type LoginInput,
  type RegisterInput,
  type WebOrganizationSummary,
  type WebSessionResponse,
  type WebUser,
} from "@/api/auth";
import {
  getWebAuthCsrfToken,
  removeApiKeyHeader,
  setUnauthorizedSessionHandler,
  setWebAuthCsrfToken,
} from "@/api/AxiosClient";
import { queryClient } from "@/api/QueryClient";
import { AuthContext, type WebAuthStatus } from "@/store/AuthContext";
import { useAuthIssueStore } from "@/store/AuthIssueStore";

function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WebAuthStatus>("loading");
  const [user, setUser] = useState<WebUser | null>(null);
  const [organization, setOrganization] =
    useState<WebOrganizationSummary | null>(null);
  const [providers, setProviders] = useState<AuthProvidersResponse>({
    password_enabled: true,
    google_enabled: false,
  });

  const applySession = useCallback((session: WebSessionResponse) => {
    // Clear any legacy local API key header so cookie-backed user isolation takes precedence.
    removeApiKeyHeader();
    setWebAuthCsrfToken(session.csrf_token);
    useAuthIssueStore.getState().clearAuthIssue();
    useAuthIssueStore.getState().clearUiSessionFailure();
    setUser(session.user);
    setOrganization(session.organization);
    setStatus("authenticated");
  }, []);

  const clearSessionState = useCallback(() => {
    setWebAuthCsrfToken(null);
    removeApiKeyHeader();
    setUser(null);
    setOrganization(null);
    setStatus("unauthenticated");
    queryClient.clear?.();
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const session = await fetchCurrentSession();
      if (session) {
        applySession(session);
        return session;
      }
      clearSessionState();
      return null;
    } catch {
      clearSessionState();
      return null;
    }
  }, [applySession, clearSessionState]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [providersResult, sessionResult] = await Promise.all([
        fetchAuthProviders(),
        fetchCurrentSession().catch(() => null),
      ]);
      if (!active) return;
      setProviders(providersResult);
      if (sessionResult) {
        applySession(sessionResult);
      } else {
        clearSessionState();
      }
    })();
    return () => {
      active = false;
    };
  }, [applySession, clearSessionState]);

  useEffect(() => {
    setUnauthorizedSessionHandler(() => {
      clearSessionState();
    });
    return () => {
      setUnauthorizedSessionHandler(null);
    };
  }, [clearSessionState]);

  const login = useCallback(
    async (input: LoginInput) => {
      const session = await loginWithPassword(input);
      queryClient.clear?.();
      applySession(session);
      return session;
    },
    [applySession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const session = await registerWithPassword(input);
      queryClient.clear?.();
      applySession(session);
      return session;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    const csrf = getWebAuthCsrfToken();
    try {
      await logoutSession(csrf);
    } finally {
      clearSessionState();
    }
  }, [clearSessionState]);

  const value = useMemo(
    () => ({
      status,
      user,
      organization,
      providers,
      login,
      register,
      logout,
      refreshSession,
    }),
    [
      status,
      user,
      organization,
      providers,
      login,
      register,
      logout,
      refreshSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthProvider };
