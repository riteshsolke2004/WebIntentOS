import { createContext, useContext } from "react";

import type {
  AuthProvidersResponse,
  LoginInput,
  RegisterInput,
  WebOrganizationSummary,
  WebSessionResponse,
  WebUser,
} from "@/api/auth";

export type WebAuthStatus = "loading" | "authenticated" | "unauthenticated";

export type AuthContextValue = {
  status: WebAuthStatus;
  user: WebUser | null;
  organization: WebOrganizationSummary | null;
  providers: AuthProvidersResponse;
  login: (input: LoginInput) => Promise<WebSessionResponse>;
  register: (input: RegisterInput) => Promise<WebSessionResponse>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<WebSessionResponse | null>;
};

const defaultAuthContext: AuthContextValue = {
  status: "unauthenticated",
  user: null,
  organization: null,
  providers: { password_enabled: true, google_enabled: false },
  login: async () => {
    throw new Error("AuthProvider is not mounted");
  },
  register: async () => {
    throw new Error("AuthProvider is not mounted");
  },
  logout: async () => {},
  refreshSession: async () => null,
};

export const AuthContext = createContext<AuthContextValue>(defaultAuthContext);

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
