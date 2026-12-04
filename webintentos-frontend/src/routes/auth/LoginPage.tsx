import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { EyeClosedIcon, EyeOpenIcon, ReloadIcon } from "@radix-ui/react-icons";
import axios from "axios";

import { getGoogleAuthStartUrl, sanitizeNextPath } from "@/api/auth";
import { AuthShell, GoogleIcon } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/store/AuthContext";
import { getErrorDetail } from "@/util/getErrorDetail";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google OAuth is not configured on the server yet. Set GOOGLE_AUTH_CLIENT_ID and GOOGLE_AUTH_CLIENT_SECRET in the backend .env file.",
  google_access_denied: "Google sign-in was canceled.",
  google_missing_code: "Google did not return an authorization code.",
  google_auth_failed:
    "Google authentication could not be verified. Please try again.",
  google_account_mismatch:
    "This email is already linked to a different Google account.",
  account_disabled: "This account is deactivated.",
};

function LoginPage() {
  const { login, providers } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const oauthError = searchParams.get("error");
  const sessionExpired = searchParams.get("expired") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() => {
    if (oauthError) {
      return (
        OAUTH_ERROR_MESSAGES[oauthError] ??
        "Google sign-in failed. Please try again."
      );
    }
    if (sessionExpired) {
      return "Your session expired. Please sign in again.";
    }
    return null;
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: normalizedEmail, password });
      navigate(nextPath, { replace: true });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        setErrorMessage(getErrorDetail(error) || "Invalid email or password.");
      } else {
        setErrorMessage(
          getErrorDetail(error) || "Unable to sign in. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleContinue = () => {
    if (!providers.google_enabled) {
      setErrorMessage(OAUTH_ERROR_MESSAGES.google_not_configured ?? null);
      return;
    }
    window.location.assign(getGoogleAuthStartUrl(nextPath));
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to access your WebIntentOS automation workspace."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            to={`/signup${nextPath !== "/discover" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className="font-medium text-brand hover:underline"
          >
            Sign up
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <Button
          type="button"
          variant="outline"
          className="h-10 w-full gap-2.5 border-border/80 bg-slate-elevation1 hover:bg-slate-elevation2"
          disabled={isSubmitting}
          onClick={handleGoogleContinue}
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </Button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border/70" />
          <span className="mx-3 shrink text-xs uppercase tracking-wider text-muted-foreground">
            or continue with email
          </span>
          <div className="flex-grow border-t border-border/70" />
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive-text"
          >
            {errorMessage}
          </div>
        ) : null}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email address</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">Password</Label>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
                className="pr-10"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeClosedIcon className="size-4" />
                ) : (
                  <EyeOpenIcon className="size-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-10 w-full bg-brand-cta text-brand-cta-foreground hover:bg-brand-cta/90"
          >
            {isSubmitting ? (
              <>
                <ReloadIcon className="mr-2 size-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Login"
            )}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}

export { LoginPage };
