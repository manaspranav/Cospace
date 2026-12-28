"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, KeyRound } from "lucide-react";
import AmbientBackground from "@/frontend/components/AmbientBackground";
import Logo from "@/frontend/components/Logo";
import { authClient } from "@/frontend/auth/auth-client";

function ResetPasswordContent() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const urlError = params.get("error");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const invalidLink = !token || urlError === "INVALID_TOKEN";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setBusy(false);

    if (error) {
      setError(
        error.status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : "This reset link is invalid, expired, or has already been used."
      );
      return;
    }

    router.push("/login?reset=1");
  }

  return (
    <div className="w-full max-w-md">
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo />
        <p className="mt-1.5 text-sm text-[#756B80]">Ideas Meet Here.</p>
      </div>

      <div className="cs-card space-y-5 p-7 sm:p-8">
        {invalidLink ? (
          <div className="space-y-4 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#FBF1F3] text-[#943449]">
              <AlertCircle size={24} aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
              Invalid or expired link
            </h1>
            <p className="text-sm leading-6 text-[#756B80]">
              This password reset link is missing, expired, or has already been used.
              Request a new one to continue.
            </p>
            <Link
              href="/forgot-password"
              className="inline-block w-full rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5A3C6E]"
            >
              Request new reset link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
                <KeyRound size={20} aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[#292333]">
                  Set a new password
                </h1>
                <p className="text-xs text-[#756B80]">
                  Other active sessions will be signed out after resetting.
                </p>
              </div>
            </div>

            <label className="block text-sm font-medium text-[#292333]">
              New password
              <span className="ml-1.5 text-xs font-normal text-[#756B80]">
                (min. 8 characters)
              </span>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Choose a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="cs-input mt-1.5"
              />
            </label>

            <label className="block text-sm font-medium text-[#292333]">
              Confirm new password
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="cs-input mt-1.5"
              />
            </label>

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
              disabled={busy}
              className="w-full rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5A3C6E] disabled:opacity-60"
            >
              {busy ? "Updating password..." : "Reset password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-14 sm:py-20">
      <AmbientBackground variant="auth" />
      <Suspense fallback={null}>
        <ResetPasswordContent />
      </Suspense>
    </main>
  );
}
