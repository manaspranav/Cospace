"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, MailCheck } from "lucide-react";
import AmbientBackground from "@/frontend/components/AmbientBackground";
import Logo from "@/frontend/components/Logo";
import { authClient } from "@/frontend/auth/auth-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    const { error } = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: "/reset-password",
    });
    setBusy(false);
    if (error && error.status === 429) {
      setError("Too many requests. Please wait a minute before trying again.");
      return;
    }
    if (error) {
      setError("Could not process your request right now. Please try again.");
      return;
    }
    // Generic response: never reveal whether the email address is registered.
    setSubmitted(true);
  }

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-14 sm:py-20">
      <AmbientBackground variant="auth" />

      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo />
          <p className="mt-1.5 text-sm text-[#756B80]">Ideas Meet Here.</p>
        </div>

        <div className="cs-card space-y-5 p-7 sm:p-8">
          {submitted ? (
            <div className="space-y-4 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
                <MailCheck size={24} aria-hidden="true" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
                Check your inbox
              </h1>
              <p className="text-sm leading-6 text-[#756B80]">
                If an account exists for{" "}
                <span className="font-semibold text-[#292333]">{email}</span>,
                we sent a single-use password reset link that expires in 1 hour.
              </p>
              <Link
                href="/login"
                className="inline-block w-full rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5A3C6E]"
              >
                Back to login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
                  Forgot password?
                </h1>
                <p className="mt-1.5 text-sm text-[#756B80]">
                  Enter your email and we will send a secure link to reset your password.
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
                {busy ? "Sending..." : "Send reset link"}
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
    </main>
  );
}
