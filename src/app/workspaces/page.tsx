import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  Archive,
  ArrowRight,
  Calendar,
  DoorOpen,
  FolderKanban,
  LayoutGrid,
  Plus,
  Users,
} from "lucide-react";
import AmbientBackground from "@/components/AmbientBackground";
import ArchiveButton from "@/components/ArchiveButton";
import ButtonLink from "@/components/ButtonLink";
import { auth } from "@/lib/auth";
import {
  listArchivedWorkspaces,
  listWorkspacesForUser,
  type WorkspaceSummary,
} from "@/server/workspaces";

function WorkspaceCard({ workspace }: { workspace: WorkspaceSummary }) {
  const isOwner = workspace.role === "owner";
  const initial = workspace.name.trim().slice(0, 1).toUpperCase() || "W";

  return (
    <Link
      href={`/room/${workspace.id}`}
      className="cs-card-interactive group flex flex-col justify-between gap-5 p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${
              isOwner
                ? "bg-[#EAF0FF] text-[#4F6FE8]"
                : "bg-[#F2EFFD] text-[#6B5CE7]"
            }`}
          >
            {initial}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold text-[#171A35] transition-colors group-hover:text-[#3E5DD4]">
              {workspace.name}
            </h3>
            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-[#687086]">
              <Calendar size={12} aria-hidden="true" />
              Created{" "}
              {workspace.createdAt.toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
            isOwner
              ? "bg-[#EAF0FF] text-[#3E5DD4]"
              : "bg-[#F2EFFD] text-[#5B4CD1]"
          }`}
        >
          {workspace.role}
        </span>
      </div>

      <div className="flex items-center justify-between border-t border-[#E7E9F1]/80 pt-3 text-xs font-medium text-[#687086]">
        <span>Open workspace</span>
        <ArrowRight
          size={14}
          className="transition-transform group-hover:translate-x-0.5 group-hover:text-[#4F6FE8]"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}

export default async function WorkspacesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const workspaces = await listWorkspacesForUser(session.user.id);
  const archived = await listArchivedWorkspaces(session.user.id);

  const owned = workspaces.filter((w) => w.role === "owner");
  const shared = workspaces.filter((w) => w.role !== "owner");
  const firstName = session.user.name?.trim().split(/\s+/)[0];

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden px-4 py-10 sm:px-6 sm:py-12">
      <AmbientBackground variant="subtle" />

      <div className="mx-auto w-full max-w-6xl space-y-10">
        {/* Welcome / Dashboard header */}
        <header className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4F6FE8]">
              Workspace Dashboard
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#171A35]">
              {firstName ? `Welcome back, ${firstName}` : "My workspaces"}
            </h1>
            <p className="mt-1.5 text-sm text-[#687086]">
              Open a collaborative whiteboard, check shared rooms or start a new session.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ButtonLink href="/join-room" variant="secondary">
              <DoorOpen size={16} aria-hidden="true" />
              Join room
            </ButtonLink>
            <ButtonLink href="/create-room">
              <Plus size={16} aria-hidden="true" />
              Create room
            </ButtonLink>
          </div>
        </header>

        {/* Real summary metrics */}
        <section
          aria-label="Workspace overview"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="cs-card flex items-center gap-4 p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EAF0FF] text-[#4F6FE8]">
              <LayoutGrid size={19} aria-hidden="true" />
            </span>
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#171A35]">
                {workspaces.length}
              </p>
              <p className="text-xs font-medium text-[#687086]">Active rooms</p>
            </div>
          </div>

          <div className="cs-card flex items-center gap-4 p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EAF0FF] text-[#4F6FE8]">
              <FolderKanban size={19} aria-hidden="true" />
            </span>
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#171A35]">
                {owned.length}
              </p>
              <p className="text-xs font-medium text-[#687086]">My workspaces</p>
            </div>
          </div>

          <div className="cs-card flex items-center gap-4 p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#F2EFFD] text-[#6B5CE7]">
              <Users size={19} aria-hidden="true" />
            </span>
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#171A35]">
                {shared.length}
              </p>
              <p className="text-xs font-medium text-[#687086]">Shared with me</p>
            </div>
          </div>

          <div className="cs-card flex items-center gap-4 p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#F2F4FA] text-[#687086]">
              <Archive size={19} aria-hidden="true" />
            </span>
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#171A35]">
                {archived.length}
              </p>
              <p className="text-xs font-medium text-[#687086]">Archived</p>
            </div>
          </div>
        </section>

        {/* Empty state when user has no active workspaces */}
        {workspaces.length === 0 ? (
          <section className="cs-card flex flex-col items-center px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#EAF0FF] text-[#4F6FE8]">
              <LayoutGrid size={24} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-semibold text-[#171A35]">
              No active workspaces yet
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-[#687086]">
              You are not in any workspace yet. Create a room to start drawing and
              brainstorming, or join one with an invitation link.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/create-room">
                <Plus size={16} aria-hidden="true" />
                Create a Room
              </ButtonLink>
              <ButtonLink href="/join-room" variant="secondary">
                <DoorOpen size={16} aria-hidden="true" />
                Join a Room
              </ButtonLink>
            </div>
          </section>
        ) : (
          <div className="space-y-10">
            {/* My Workspaces (Owned) */}
            <section>
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#171A35]">
                    My workspaces
                  </h2>
                  <p className="text-xs text-[#687086]">
                    Rooms you created and manage.
                  </p>
                </div>
                <span className="rounded-full bg-[#EAF0FF] px-2.5 py-0.5 text-xs font-semibold text-[#3E5DD4]">
                  {owned.length}
                </span>
              </div>

              {owned.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D5D9E6] bg-white/70 px-6 py-8 text-center">
                  <p className="text-sm text-[#687086]">
                    You haven&apos;t created a workspace of your own yet.
                  </p>
                  <ButtonLink href="/create-room" variant="secondary" size="sm" className="mt-4">
                    <Plus size={15} aria-hidden="true" />
                    Create your first room
                  </ButtonLink>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {owned.map((workspace) => (
                    <WorkspaceCard key={workspace.id} workspace={workspace} />
                  ))}
                </div>
              )}
            </section>

            {/* Shared Workspaces (Member) */}
            <section>
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#171A35]">
                    Shared workspaces
                  </h2>
                  <p className="text-xs text-[#687086]">
                    Rooms teammates have invited you into.
                  </p>
                </div>
                <span className="rounded-full bg-[#F2EFFD] px-2.5 py-0.5 text-xs font-semibold text-[#5B4CD1]">
                  {shared.length}
                </span>
              </div>

              {shared.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D5D9E6] bg-white/70 px-6 py-8 text-center">
                  <p className="text-sm text-[#687086]">
                    No shared workspaces yet. Ask a teammate for an invite link to collaborate.
                  </p>
                  <ButtonLink href="/join-room" variant="secondary" size="sm" className="mt-4">
                    <DoorOpen size={15} aria-hidden="true" />
                    Join with a link
                  </ButtonLink>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {shared.map((workspace) => (
                    <WorkspaceCard key={workspace.id} workspace={workspace} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Archived section */}
        {archived.length > 0 && (
          <section className="pt-2">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#171A35]">Archived</h2>
                <p className="text-xs text-[#687086]">
                  Closed rooms you can restore at any time.
                </p>
              </div>
              <span className="rounded-full bg-[#F2F4FA] px-2.5 py-0.5 text-xs font-semibold text-[#687086]">
                {archived.length}
              </span>
            </div>

            <ul className="grid gap-3 sm:grid-cols-2">
              {archived.map((workspace) => (
                <li
                  key={workspace.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-[#E7E9F1] bg-white/80 p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#F2F4FA] text-[#687086]"
                    >
                      <Archive size={16} />
                    </span>
                    <span className="min-w-0 break-words text-sm font-medium text-[#171A35]">
                      {workspace.name}
                    </span>
                  </div>
                  <ArchiveButton roomId={workspace.id} archived />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
