import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { EyeClosedIcon, EyeOpenIcon, ReloadIcon } from "@radix-ui/react-icons";

import { getGoogleAuthStartUrl, sanitizeNextPath } from "@/api/auth";
import { AuthShell, GoogleIcon } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/store/AuthContext";
import { getErrorDetail } from "@/util/getErrorDetail";

function SignupPage() {
  const { register, providers } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const nextPath = sanitizeNextPath(
    new URLSearchParams(location.search).get("next"),
  );

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Full name must be at least 2 characters.");
      return;
    }
    if (
      !trimmedEmail ||
      !trimmedEmail.includes("@") ||
      !trimmedEmail.split("@")[1]?.includes(".")
    ) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setErrorMessage(
        "Password must include at least one letter and one number.",
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        full_name: trimmedName,
        email: trimmedEmail,
        password,
        confirm_password: confirmPassword,
      });
      navigate(nextPath, { replace: true });
    } catch (error) {
      setErrorMessage(
        getErrorDetail(error) ||
          "Could not create your account. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignUp = () => {
    if (!providers.google_enabled) {
      setErrorMessage(
        "Google OAuth is not configured on the server yet. Set GOOGLE_AUTH_CLIENT_ID and GOOGLE_AUTH_CLIENT_SECRET in the backend .env file.",
      );
      return;
    }
    window.location.assign(getGoogleAuthStartUrl(nextPath));
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start automating browser workflows with your isolated WebIntentOS workspace."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to={`/login${nextPath !== "/discover" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className="font-medium text-brand hover:underline"
          >
            Login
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
          onClick={handleGoogleSignUp}
        >
          <GoogleIcon />
          <span>Sign up with Google</span>
        </Button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border/70" />
          <span className="mx-3 shrink text-xs uppercase tracking-wider text-muted-foreground">
            or sign up with email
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
          className="space-y-3.5"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="signup-name">Full name</Label>
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="Alex Morgan"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-email">Email address</Label>
            <Input
              id="signup-email"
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
            <Label htmlFor="signup-password">Password</Label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters (letter + number)"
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

          <div className="space-y-1.5">
            <Label htmlFor="signup-confirm-password">Confirm password</Label>
            <div className="relative">
              <Input
                id="signup-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isSubmitting}
                className="pr-10"
                required
              />
              <button
                type="button"
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? (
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
                Creating account...
              </>
            ) : (
              "Create Account"
            )}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}

export { SignupPage };
