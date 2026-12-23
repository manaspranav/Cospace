import { headers } from "next/headers";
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
    <main className="flex flex-1 justify-center px-4 py-10">
      <div className="w-full max-w-3xl">
        <h1 className="break-words text-2xl font-bold tracking-tight text-slate-900">
          {name}
        </h1>
        <p className="mt-1 font-mono text-xs text-slate-500">{roomId}</p>
        <OnlineList roomId={roomId} />

        <Board
          roomId={roomId}
          initialElements={board.elements as BoardElement[]}
          initialVersion={board.version}
        />

        <div className="mx-auto mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          {role === "owner" && <RenameRoom roomId={roomId} currentName={name} />}
          <MemberList roomId={roomId} members={members} canRemove={role === "owner"} />
          {/* The key clears the link on screen when the member count changes. */}
          {role === "owner" && <InvitePanel key={members.length} roomId={roomId} />}
          {role === "owner" && (
            <div className="mt-6 border-t border-slate-200 pt-6">
              <ArchiveButton roomId={roomId} archived={false} />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}