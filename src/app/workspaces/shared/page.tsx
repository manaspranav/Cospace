import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DoorOpen } from "lucide-react";
import AppShell from "@/frontend/components/AppShell";
import ButtonLink from "@/frontend/components/ButtonLink";
import { auth } from "@/backend/auth/auth";
import { listWorkspacesForUser } from "@/backend/services/workspaces";
import SharedWorkspacesClient from "./SharedWorkspacesClient";

export default async function SharedWorkspacesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const workspaces = await listWorkspacesForUser(session.user.id);
  const shared = workspaces
    .filter((w) => w.role !== "owner")
    .map((w) => ({
      id: w.id,
      name: w.name,
      role: w.role,
      createdAt: w.createdAt.toISOString(),
      updatedAt: w.updatedAt ? w.updatedAt.toISOString() : null,
      lastActiveAt: w.lastActiveAt ? w.lastActiveAt.toISOString() : null,
      memberCount: w.memberCount,
      ownerName: w.ownerName,
    }));

  return (
    <AppShell
      activePath="/workspaces/shared"
      userName={session.user.name}
      userEmail={session.user.email}
      background="workspace"
    >
      <div className="mx-auto w-full max-w-5xl space-y-7">
        <header className="flex flex-col justify-between gap-4 border-b border-[#E8E0EF] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
              Collaboration
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#292333]">
              Shared With Me
            </h1>
            <p className="mt-1 text-sm text-[#756B80]">
              Rooms other CoSpace owners have invited you to join and collaborate inside.
            </p>
          </div>
          <ButtonLink href="/join-room">
            <DoorOpen size={16} aria-hidden="true" />
            Join another room
          </ButtonLink>
        </header>

        <SharedWorkspacesClient initialShared={shared} />
      </div>
    </AppShell>
  );
}
