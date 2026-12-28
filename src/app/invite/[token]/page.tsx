import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { MailOpen } from "lucide-react";
import AmbientBackground from "@/components/AmbientBackground";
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
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
      <AmbientBackground variant="auth" />

      <div className="cs-card w-full max-w-md p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF0FF] text-[#4F6FE8]">
          <MailOpen size={22} aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#171A35]">
          You have been invited
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#687086]">
          Ask to join this CoSpace room to collaborate with the team on the shared whiteboard.
        </p>
        <JoinButton token={token} />
      </div>
    </main>
  );
}
