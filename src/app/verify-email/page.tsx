"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";
import AmbientBackground from "@/frontend/components/AmbientBackground";
import Logo from "@/frontend/components/Logo";
import { authClient } from "@/frontend/auth/auth-client";

function VerifyEmailContent() {
  const params = useSearchParams();
  const verified = params.get("verified") === "1";
  const tokenError = params.get("error");

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { error } = await authClient.sendVerificationEmail({
      email: email.trim(),
      callbackURL: "/verify-email?verified=1",
    });
    setBusy(false);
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

  return (
    <div className="w-full max-w-md">
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo />
        <p className="mt-1.5 text-sm text-[#756B80]">Ideas Meet Here.</p>
      </div>

      <div className="cs-card space-y-5 p-7 sm:p-8">
        {verified && !tokenError ? (
          <div className="space-y-4 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
              <CheckCircle2 size={24} aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
              Email verified
            </h1>
            <p className="text-sm leading-6 text-[#756B80]">
              Your CoSpace email address is confirmed. You can now open your workspaces.
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <Link
                href="/workspaces"
                className="w-full rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5A3C6E]"
              >
                Go to dashboard
              </Link>
              <Link
                href="/login"
                className="w-full rounded-xl border border-[#E8E0EF] bg-white px-4 py-2.5 text-sm font-medium text-[#292333] hover:bg-[#EEE7F6]"
              >
                Sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleResend} className="space-y-4">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
              {tokenError ? (
                <AlertCircle size={24} className="text-[#943449]" aria-hidden="true" />
              ) : (
                <MailCheck size={24} aria-hidden="true" />
              )}
            </span>
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
                {tokenError === "TOKEN_EXPIRED"
                  ? "Verification link expired"
                  : tokenError
                    ? "Invalid verification link"
                    : "Verify your email"}
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-[#756B80]">
                {tokenError
                  ? "That verification link is no longer valid. Enter your email to request a fresh link."
                  : "Enter your account email and we will send a new verification link."}
              </p>
            </div>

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

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5A3C6E] disabled:opacity-60"
            >
              {busy ? "Sending..." : "Resend verification email"}
            </button>

            <p className="text-center text-sm text-[#756B80]">
              <Link href="/login" className="font-semibold text-[#6D4B83] hover:text-[#492F5B]">
                Back to login
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-14 sm:py-20">
      <AmbientBackground variant="auth" />
      <Suspense fallback={null}>
        <VerifyEmailContent />
      </Suspense>
    </main>
  );
}
