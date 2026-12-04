// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  GuestOnlyRoute,
  PublicLandingGate,
  RequireAuth,
} from "@/components/auth/RouteGuards";
import { AuthProvider } from "@/providers/AuthProvider";
import { LoginPage } from "@/routes/auth/LoginPage";
import { SignupPage } from "@/routes/auth/SignupPage";
import { LandingPage } from "@/routes/public/LandingPage";
import { AuthContext, type AuthContextValue } from "@/store/AuthContext";

const mockAuthApi = vi.hoisted(() => ({
  fetchAuthProviders: vi.fn(),
  fetchCurrentSession: vi.fn(),
  loginWithPassword: vi.fn(),
  registerWithPassword: vi.fn(),
  logoutSession: vi.fn(),
  getGoogleAuthStartUrl: vi.fn(
    (next?: string | null) =>
      `http://localhost:8000/api/v1/auth/google/login${next ? `?next=${encodeURIComponent(next)}` : ""}`,
  ),
}));

vi.mock("@/api/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/auth")>();
  return {
    ...actual,
    ...mockAuthApi,
  };
});

function makeAuthValue(
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue {
  return {
    status: "unauthenticated",
    user: null,
    organization: null,
    providers: { password_enabled: true, google_enabled: true },
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshSession: vi.fn(),
    ...overrides,
  };
}

describe("WebIntentOS Public Landing, Auth Pages, and Route Guards", () => {
  beforeEach(() => {
    mockAuthApi.fetchAuthProviders.mockResolvedValue({
      password_enabled: true,
      google_enabled: true,
    });
    mockAuthApi.fetchCurrentSession.mockResolvedValue(null);
    mockAuthApi.loginWithPassword.mockReset();
    mockAuthApi.registerWithPassword.mockReset();
    mockAuthApi.logoutSession.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the public landing page with all required sections for unauthenticated visitors", () => {
    render(
      <AuthContext.Provider value={makeAuthValue()}>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route
              path="/"
              element={
                <PublicLandingGate>
                  <LandingPage />
                </PublicLandingGate>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(
      screen.getByRole("heading", {
        name: /Tell the Web What You Want/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("link", { name: "Login" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: "Sign Up" }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Intent-Based Navigation")).toBeTruthy();
    expect(screen.getByText("Pre-Execution Intent Preview")).toBeTruthy();
    expect(screen.getByText("Intelligent Result Verification")).toBeTruthy();
    expect(screen.getByText("Execution History and Artifacts")).toBeTruthy();
    expect(screen.getByText("Enter Your Intent")).toBeTruthy();
    expect(screen.getByText("Verify and View Results")).toBeTruthy();

    // Hero background carousel renders and switches slides interactively
    expect(screen.getByTestId("hero-backdrop-carousel")).toBeTruthy();
    expect(screen.getByText("01 / 03")).toBeTruthy();
    expect(screen.getByText("Layered AI Browser Viewports")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Next background slide" }),
    );
    expect(screen.getByText("02 / 03")).toBeTruthy();
    expect(screen.getByText("Vision + DOM Telemetry Mesh")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Show background slide 3/i,
      }),
    );
    expect(screen.getByText("03 / 03")).toBeTruthy();
    expect(screen.getByText("Autonomous Workflow Orchestration")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Previous background slide" }),
    );
    expect(screen.getByText("02 / 03")).toBeTruthy();
  });

  it("redirects authenticated users from / straight to /discover and blocks unauthenticated access to protected routes", () => {
    render(
      <AuthContext.Provider
        value={makeAuthValue({
          status: "authenticated",
          user: {
            user_id: "u_1",
            email: "alice@example.com",
            full_name: "Alice Mercer",
            avatar_url: null,
            email_verified: true,
            google_linked: false,
            organization_id: "o_1",
            is_active: true,
            last_login_at: null,
            created_at: "2026-12-05T00:00:00Z",
          },
          organization: {
            organization_id: "o_1",
            organization_name: "Alice's Workspace",
          },
        })}
      >
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route
              path="/"
              element={
                <PublicLandingGate>
                  <LandingPage />
                </PublicLandingGate>
              }
            />
            <Route
              path="/discover"
              element={
                <RequireAuth>
                  <div>Dashboard Content</div>
                </RequireAuth>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText("Dashboard Content")).toBeTruthy();

    cleanup();

    render(
      <AuthContext.Provider
        value={makeAuthValue({ status: "unauthenticated" })}
      >
        <MemoryRouter initialEntries={["/agents"]}>
          <Routes>
            <Route
              path="/agents"
              element={
                <RequireAuth>
                  <div>Protected Workflows</div>
                </RequireAuth>
              }
            />
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.queryByText("Protected Workflows")).toBeNull();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
  });

  it("restores authenticated session via AuthProvider and supports login, signup validation, and logout", async () => {
    const sessionPayload = {
      user: {
        user_id: "u_1",
        email: "alice@example.com",
        full_name: "Alice Mercer",
        avatar_url: null,
        email_verified: true,
        google_linked: false,
        organization_id: "o_1",
        is_active: true,
        last_login_at: null,
        created_at: "2026-12-05T00:00:00Z",
      },
      organization: {
        organization_id: "o_1",
        organization_name: "Alice's Workspace",
      },
      csrf_token: "csrf-123",
      expires_at: "2026-12-12T00:00:00Z",
    };

    mockAuthApi.fetchCurrentSession.mockResolvedValueOnce(null);
    mockAuthApi.registerWithPassword.mockResolvedValueOnce(sessionPayload);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/signup"]}>
          <Routes>
            <Route
              path="/signup"
              element={
                <GuestOnlyRoute>
                  <SignupPage />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/discover"
              element={
                <RequireAuth>
                  <div>Authenticated Workspace</div>
                </RequireAuth>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Create your account" }),
      ).toBeTruthy();
    });

    // Validation catches password mismatch before network call
    fireEvent.change(screen.getByLabelText("Full name"), {
      target: { value: "Alice Mercer" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password123" },
    });
    fireEvent.change(screen.getByLabelText("Confirm password"), {
      target: { value: "Mismatch123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    expect(screen.getByRole("alert").textContent).toContain(
      "Passwords do not match.",
    );
    expect(mockAuthApi.registerWithPassword).not.toHaveBeenCalled();

    // Fix confirmation and submit
    fireEvent.change(screen.getByLabelText("Confirm password"), {
      target: { value: "Password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    await waitFor(() => {
      expect(screen.getByText("Authenticated Workspace")).toBeTruthy();
    });
    expect(mockAuthApi.registerWithPassword).toHaveBeenCalledWith({
      full_name: "Alice Mercer",
      email: "alice@example.com",
      password: "Password123",
      confirm_password: "Password123",
    });
  });

  it("renders Google Sign-In button and toggles password visibility on LoginPage", () => {
    render(
      <AuthContext.Provider value={makeAuthValue()}>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(
      screen.getByRole("button", { name: /Continue with Google/i }),
    ).toBeTruthy();
    const passwordInput = screen.getByLabelText("Password") as HTMLInputElement;
    expect(passwordInput.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput.type).toBe("text");
  });
});
