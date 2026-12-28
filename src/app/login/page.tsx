"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";
import AmbientBackground from "@/frontend/components/AmbientBackground";
import Logo from "@/frontend/components/Logo";
import { authClient } from "@/frontend/auth/auth-client";
import { safeNextPath } from "@/shared/security/redirect";

// Reads ?next=... from the address bar. Only call this from a click or submit,
// because window exists only in the browser.
function nextPath() {
  return safeNextPath(new URLSearchParams(window.location.search).get("next"));
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  const resetDone = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("reset") === "1",
    () => false
  );
  const displayNotice =
    notice || (resetDone ? "Your password has been reset. Sign in with your new password." : "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setNeedsVerification(false);
    setLoading(true);

    const { error } = await authClient.signIn.email({ email, password });

    setLoading(false);
    if (error) {
      if (error.code === "EMAIL_NOT_VERIFIED") {
        setNeedsVerification(true);
        setError("Please verify your email address before signing in.");
        return;
      }
      setError(error.message ?? "Something went wrong. Please try again.");
      return;
    }
    router.push(nextPath());
    router.refresh();
  }

  async function handleResendVerification() {
    if (!email.trim() || resending) return;
    setResending(true);
    setError("");
    const { error } = await authClient.sendVerificationEmail({
      email: email.trim(),
      callbackURL: "/verify-email?verified=1",
    });
    setResending(false);
    if (error) {
      setError(
        error.status === 429
          ? "Please wait a minute before requesting another verification email."
          : "Could not send a verification email right now. Please try again."
      );
      return;
    }
    setNotice("If your account is unverified, a new verification link has been sent.");
  }

  async function handleGoogle() {
    setError("");
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: nextPath(),
    });
    if (error) {
      setError(error.message ?? "Google sign-in failed. Please try again.");
    }
  }

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-14 sm:py-20">
      <AmbientBackground variant="auth" />

      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#E8E0EF] bg-white shadow-[0_24px_60px_-20px_rgba(68,44,86,0.2)] md:grid-cols-12">
        {/* Editorial Plum panel */}
        <div
          className="hidden flex-col justify-between p-10 text-white md:col-span-5 md:flex"
          style={{
            background: "linear-gradient(155deg, #492F5B 0%, #6D4B83 62%, #9B7CB5 100%)",
          }}
        >
          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white/20">
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
                <path
                  d="M16.5 7.9a5.8 5.8 0 1 0 0 8.2"
                  stroke="white"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="17.2" cy="12" r="2" fill="white" fillOpacity="0.92" />
              </svg>
            </span>
            <span className="text-[17px] font-bold tracking-tight text-white">
              CoSpace
            </span>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/70">
              Ideas Meet Here.
            </p>
            <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight">
              Pick up right where your team left off.
            </h2>
            <p className="mt-4 text-sm leading-6 text-white/75">
              Open saved whiteboards, rejoin conversations and collaborate in real
              time from one calm workspace.
            </p>
          </div>

          <p className="text-xs text-white/60">
            Shared boards · Meetings · Messaging
          </p>
        </div>

        {/* Form panel */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 p-7 sm:p-10 md:col-span-7"
        >
          <div className="md:hidden">
            <Logo />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
              Welcome back
            </h1>
            <p className="mt-1.5 text-sm text-[#756B80]">
              Sign in to open your CoSpace dashboard.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E8E0EF] bg-white px-4 py-2.5 text-sm font-medium text-[#292333] shadow-[0_1px_2px_rgba(41,35,51,0.04)] transition-colors hover:border-[#BDA6D3] hover:bg-[#FAF7FD] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83]"
          >
            <GoogleMark />
            Continue with Google
          </button>

          <div className="relative flex items-center py-0.5">
            <span className="flex-1 border-t border-[#E8E0EF]" />
            <span className="px-3 text-xs font-medium text-[#756B80]">
              or sign in with email
            </span>
            <span className="flex-1 border-t border-[#E8E0EF]" />
          </div>

          <div className="space-y-4">
            <label className="block text-sm font-medium text-[#292333]">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="cs-input mt-1.5"
              />
            </label>

            <label className="block text-sm font-medium text-[#292333]">
              <span className="flex items-center justify-between gap-2">
                <span>Password</span>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-[#6D4B83] hover:text-[#492F5B]"
                >
                  Forgot password?
                </Link>
              </span>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="cs-input mt-1.5"
              />
            </label>
          </div>

          {displayNotice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#D7C9E4] bg-[#F5F0FA] px-3.5 py-2.5 text-sm text-[#492F5B]"
            >
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#6D4B83]" aria-hidden="true" />
              <span>{displayNotice}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-[#EAC4CD] bg-[#FBF1F3] px-3.5 py-2.5 text-sm text-[#943449]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              {needsVerification && (
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResendVerification}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#6D4B83] ring-1 ring-[#D7C9E4] hover:bg-[#EEE7F6] disabled:opacity-60"
                >
                  <MailCheck size={13} aria-hidden="true" />
                  {resending ? "Sending..." : "Resend verification email"}
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_3px_12px_-2px_rgba(109,75,131,0.45)] transition-all hover:bg-[#5A3C6E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83] disabled:opacity-60"
          >
            {loading ? "Logging in..." : "Log in"}
          </button>

          <p className="pt-1 text-center text-sm text-[#756B80]">
            New to CoSpace?{" "}
            <button
              type="button"
              onClick={() => router.push(`/sign-up${window.location.search}`)}
              className="font-semibold text-[#6D4B83] transition-colors hover:text-[#492F5B]"
            >
              Create an account
            </button>
          </p>
        </form>
      </div>
    </main>
  );
}
