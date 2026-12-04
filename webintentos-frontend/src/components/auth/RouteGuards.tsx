import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { sanitizeNextPath } from "@/api/auth";
import { BrandMark } from "@/components/BrandMark";
import { useAuth } from "@/store/AuthContext";

function AuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-label="Restoring session"
      className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background text-foreground"
    >
      <BrandMark className="size-10 animate-pulse" />
      <p className="text-sm text-muted-foreground">
        Restoring your WebIntentOS workspace...
      </p>
    </div>
  );
}

function PublicLandingGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === "loading") {
    return <AuthLoadingScreen />;
  }
  if (status === "authenticated") {
    return <Navigate to="/discover" replace />;
  }
  return <>{children}</>;
}

function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  const nextParam = new URLSearchParams(location.search).get("next");

  if (status === "loading") {
    return <AuthLoadingScreen />;
  }
  if (status === "authenticated") {
    return <Navigate to={sanitizeNextPath(nextParam)} replace />;
  }
  return <>{children}</>;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <AuthLoadingScreen />;
  }
  if (status === "unauthenticated") {
    const requested = `${location.pathname}${location.search}${location.hash}`;
    const loginTarget =
      requested && requested !== "/"
        ? `/login?next=${encodeURIComponent(requested)}`
        : "/login";
    return <Navigate to={loginTarget} replace />;
  }
  return <>{children}</>;
}

export { GuestOnlyRoute, PublicLandingGate, RequireAuth };
