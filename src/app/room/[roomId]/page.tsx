import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ArchiveButton from "@/components/ArchiveButton";
import { auth } from "@/lib/auth";
import type { BoardElement } from "@/lib/validation/board";
import { loadBoard } from "@/server/board";
import { getWorkspaceRole } from "@/server/invitations";
import { getWorkspaceName, listMembers } from "@/server/workspaces";
import Board from "./Board";
import InvitePanel from "./InvitePanel";
import MemberList from "./MemberList";
import OnlineList from "./OnlineList";
import RenameRoom from "./RenameRoom";
import SharePanel from "./SharePanel";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  // Our room IDs are always 12 hex characters. Anything else cannot exist.
  if (!/^[a-f0-9]{12}$/.test(roomId)) {
    notFound();
  }

  // Deny by default: only members get in. A missing room and a room you
  // are not a member of look exactly the same from the outside.
  const role = await getWorkspaceRole(roomId, session.user.id);
  if (role === null) {
    notFound();
  }

  const name = (await getWorkspaceName(roomId)) ?? "Workspace";
  const members = await listMembers(roomId);
  const board = await loadBoard(roomId);

  return (
    // Covers the whole window, including the site's navbar and footer.
    <main className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-violet-50 lg:overflow-hidden">
      <header className="m-3 mb-0 flex items-center gap-3 rounded-2xl bg-white px-4 py-2 shadow-sm">
        <Link
          href="/workspaces"
          aria-label="Back to my workspaces"
          className="rounded-lg px-2 py-1 text-lg text-slate-600 hover:bg-slate-100"
        >
          ←
        </Link>
        <span className="hidden font-bold text-violet-700 sm:inline">CoSpace</span>
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{name}</h1>
        <SharePanel>
          {role === "owner" && <RenameRoom roomId={roomId} currentName={name} />}
          <MemberList roomId={roomId} members={members} canRemove={role === "owner"} />
          {/* The key clears the link on screen when the member count changes. */}
          {role === "owner" && <InvitePanel key={members.length} roomId={roomId} />}
          {role === "owner" && (
            <div className="mt-6 border-t border-slate-200 pt-6">
              <ArchiveButton roomId={roomId} archived={false} />
            </div>
          )}
        </SharePanel>
      </header>

      <div className="flex flex-col gap-3 p-3 lg:min-h-0 lg:flex-1 lg:flex-row">
        {/* The dotted area around the board. */}
        <section className="min-w-0 flex-1 rounded-2xl bg-white bg-[radial-gradient(#c4b5fd_1px,transparent_1px)] bg-[size:20px_20px] px-4 pb-4 lg:overflow-auto">
          {/* Narrows the board on short screens so that all of it stays in view. */}
          <div className="mx-auto w-full max-w-[max(20rem,calc((100dvh-12rem)*1.6))]">
            <Board
              roomId={roomId}
              initialElements={board.elements as BoardElement[]}
              initialVersion={board.version}
            />
          </div>
        </section>

        {/* People now; the video call will join this panel later. */}
        <aside className="rounded-2xl bg-white p-4 shadow-sm lg:w-64 lg:overflow-y-auto">
          <h2 className="text-sm font-semibold text-slate-900">People here</h2>
          <OnlineList roomId={roomId} />
        </aside>
      </div>
    </main>
  );
}