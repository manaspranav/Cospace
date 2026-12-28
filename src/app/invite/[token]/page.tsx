import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Archive, MailOpen, XCircle } from "lucide-react";
import AmbientBackground from "@/frontend/components/AmbientBackground";
import ButtonLink from "@/frontend/components/ButtonLink";
import { auth } from "@/backend/auth/auth";
import { getInvitationWorkspaceState } from "@/backend/services/invitations";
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

  const state = await getInvitationWorkspaceState(token);

  if (state === "archived") {
    return (
      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
        <AmbientBackground variant="auth" />

        <div className="cs-card w-full max-w-md p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
            <Archive size={22} aria-hidden="true" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#292333]">
            This workspace is archived
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#756B80]">
            This workspace is currently archived and cannot accept new members.
            Ask the workspace owner to restore it if you still need to join.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/workspaces">Back to Dashboard</ButtonLink>
            <ButtonLink href="/join-room" variant="secondary">
              Join another room
            </ButtonLink>
          </div>
        </div>
      </main>
    );
  }

  if (state === "invalid") {
    return (
      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
        <AmbientBackground variant="auth" />

        <div className="cs-card w-full max-w-md p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF1F3] text-[#943449]">
            <XCircle size={22} aria-hidden="true" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#292333]">
            Room not found
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#756B80]">
            Room not found. This workspace may have been deleted or the invitation
            is no longer valid.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/workspaces">Back to Dashboard</ButtonLink>
            <ButtonLink href="/join-room" variant="secondary">
              Try another link
            </ButtonLink>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
      <AmbientBackground variant="auth" />

      <div className="cs-card w-full max-w-md p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
          <MailOpen size={22} aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#292333]">
          You have been invited
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#756B80]">
          Ask to join this CoSpace room to collaborate with the team on the shared whiteboard.
        </p>
        <JoinButton token={token} />
      </div>
    </main>
  );
}
