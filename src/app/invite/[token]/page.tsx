import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import JoinButton from "./JoinButton";

// The address contains a secret, so don't pass it on to other websites.
export const metadata: Metadata = {
  referrer: "no-referrer",
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Our tokens are always 43 URL-safe characters. Anything else cannot exist.
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    notFound();
  }

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect(`/login?next=/invite/${token}`);
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          You have been invited
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Join this room to work with your team.
        </p>
        <JoinButton token={token} />
      </div>
    </main>
  );
}