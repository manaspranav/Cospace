"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, MailCheck } from "lucide-react";
import AmbientBackground from "@/frontend/components/AmbientBackground";
import Logo from "@/frontend/components/Logo";
import { authClient } from "@/frontend/auth/auth-client";
import { safeNextPath } from "@/shared/security/redirect";
import {
  MAX_DISPLAY_NAME_LENGTH,
  validateDisplayName,
} from "@/shared/validation/user";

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

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");

    const checkedName = validateDisplayName(name);
    if (!checkedName.ok) {
      setError(checkedName.error);
      return;
    }

    setLoading(true);

    const { error } = await authClient.signUp.email({
      name: checkedName.value,
      email,
      password,
      callbackURL: "/verify-email?verified=1",
    });

    setLoading(false);
    if (error) {
      setError(error.message ?? "Something went wrong. Please try again.");
      return;
    }
    setVerificationSent(true);
  }

  async function handleResend() {
    if (!email.trim() || resending) return;
    setResending(true);
    setError("");
    setNotice("");
    const { error } = await authClient.sendVerificationEmail({
      email: email.trim(),
      callbackURL: "/verify-email?verified=1",
    });
    setResending(false);
    if (error) {
      setError(
        error.status === 429
          ? "Please wait a minute before requesting another email."
          : "Could not resend the verification email. Please try again."
      );
      return;
    }
    setNotice("If your account is unverified, a fresh verification link has been sent.");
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

      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo />
          <p className="mt-1.5 text-sm text-[#756B80]">Ideas Meet Here.</p>
        </div>

        {verificationSent ? (
          <div className="cs-card space-y-4 p-7 text-center sm:p-8">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
              <MailCheck size={24} aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
              Check your email
            </h1>
            <p className="text-sm leading-6 text-[#756B80]">
              If this email can be registered, we sent a verification link to{" "}
              <span className="font-semibold text-[#292333]">{email}</span>.
              Verify your email to activate your account.
            </p>
            {notice && (
              <p role="status" className="rounded-xl bg-[#F5F0FA] px-3.5 py-2 text-xs font-medium text-[#492F5B]">
                {notice}
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-[#FBF1F3] px-3.5 py-2 text-xs font-medium text-[#943449]">
                {error}
              </p>
            )}
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="w-full rounded-xl border border-[#D7C9E4] bg-white px-4 py-2.5 text-sm font-semibold text-[#6D4B83] hover:bg-[#EEE7F6] disabled:opacity-60"
              >
                {resending ? "Sending..." : "Resend verification email"}
              </button>
              <button
                type="button"
                onClick={() => router.push("/login")}
                className="w-full rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5A3C6E]"
              >
                Back to login
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="cs-card space-y-5 p-7 sm:p-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
              Create your account
            </h1>
            <p className="mt-1.5 text-sm text-[#756B80]">
              Start collaborating on whiteboards, meetings and team chats.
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
              or sign up with email
            </span>
            <span className="flex-1 border-t border-[#E8E0EF]" />
          </div>

          <div className="space-y-4">
            <label className="block text-sm font-medium text-[#292333]">
              Name
              <input
                type="text"
                required
                maxLength={MAX_DISPLAY_NAME_LENGTH}
                autoComplete="name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="cs-input mt-1.5"
              />
            </label>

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
              Password
              <span className="ml-1.5 text-xs font-normal text-[#756B80]">
                (min. 8 characters)
              </span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="cs-input mt-1.5"
              />
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#EAC4CD] bg-[#FBF1F3] px-3.5 py-2.5 text-sm text-[#943449]"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_3px_12px_-2px_rgba(109,75,131,0.45)] transition-all hover:bg-[#5A3C6E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83] disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Sign up"}
          </button>

          <p className="pt-1 text-center text-sm text-[#756B80]">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => router.push(`/login${window.location.search}`)}
              className="font-semibold text-[#6D4B83] transition-colors hover:text-[#492F5B]"
            >
              Log in
            </button>
          </p>
        </form>
        )}
      </div>
    </main>
  );
}
