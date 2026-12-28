import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight, Calendar, Clock, DoorOpen, Users } from "lucide-react";
import AppShell from "@/frontend/components/AppShell";
import ButtonLink from "@/frontend/components/ButtonLink";
import { auth } from "@/backend/auth/auth";
import { formatActivityLabel, formatCreatedLabel } from "@/frontend/lib/format-time";
import { listWorkspacesForUser } from "@/backend/services/workspaces";

export default async function SharedWorkspacesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const workspaces = await listWorkspacesForUser(session.user.id);
  const shared = workspaces.filter((w) => w.role !== "owner");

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

        {shared.length === 0 ? (
          <section className="cs-card flex flex-col items-center px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
              <Users size={25} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-semibold text-[#292333]">
              No shared workspaces yet
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-[#756B80]">
              When someone shares a CoSpace invitation link with you and admits you
              to their room, it will show up right here.
            </p>
            <ButtonLink href="/join-room" variant="secondary" className="mt-6">
              <DoorOpen size={16} aria-hidden="true" />
              Paste an invite link
            </ButtonLink>
          </section>
        ) : (
          <ul className="space-y-3">
            {shared.map((workspace) => {
              const activeLabel =
                formatActivityLabel("Last active", workspace.lastActiveAt) ??
                formatActivityLabel("Updated", workspace.updatedAt);

              return (
                <li key={workspace.id}>
                  <Link
                    href={`/room/${workspace.id}`}
                    className="cs-card-interactive group flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span
                        aria-hidden="true"
                        className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#EEE7F6] text-base font-bold text-[#6D4B83]"
                      >
                        {workspace.name.trim().slice(0, 1).toUpperCase() || "S"}
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold text-[#292333] group-hover:text-[#6D4B83]">
                          {workspace.name}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#756B80]">
                          <span>Owner: {workspace.ownerName}</span>
                          <span className="inline-flex items-center gap-1">
                            <Users size={12} aria-hidden="true" />
                            {workspace.memberCount}{" "}
                            {workspace.memberCount === 1 ? "member" : "members"}
                          </span>
                          <span className="inline-flex items-center gap-1" suppressHydrationWarning>
                            <Calendar size={12} aria-hidden="true" />
                            {formatCreatedLabel(workspace.createdAt)}
                          </span>
                          {activeLabel && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#6D4B83]" suppressHydrationWarning>
                              <Clock size={12} aria-hidden="true" />
                              {activeLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <span className="rounded-full bg-[#EEE7F6] px-3 py-1 text-xs font-semibold capitalize text-[#6D4B83]">
                        {workspace.role}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D4B83]">
                        Open
                        <ArrowRight
                          size={15}
                          className="transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
