import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ArchiveButton from "@/components/ArchiveButton";
import { auth } from "@/lib/auth";
import type { BoardElement } from "@/lib/validation/board";
import { canEditBoard, getAccessList, getSharingDetails } from "@/server/access";
import { loadBoard } from "@/server/board";
import { getWorkspaceRole } from "@/server/invitations";
import { getWorkspaceName, listMembers } from "@/server/workspaces";
import Board from "./Board";
import InvitePanel from "./InvitePanel";
import JoinRequests from "./JoinRequests";
import Meeting from "./Meeting";
import MeetingSettings from "./MeetingSettings";
import MemberList from "./MemberList";
import OnlineList from "./OnlineList";
import PeoplePanel from "./PeoplePanel";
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
  const canEdit = await canEditBoard(roomId, session.user.id);
  const access = role === "owner" ? await getAccessList(roomId) : undefined;
  const sharing = role === "owner" ? await getSharingDetails(roomId) : undefined;

  return (
    // Covers the whole window, including the site's navbar and footer.
    <main className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#f7f7f8] text-[#17132e]">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#e9e9ee] bg-white px-3">
        <Link href="/workspaces" aria-label="Back to my workspaces" className="cs-btn px-2.5 py-1">←</Link>
        <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-[#17132e] text-sm font-bold text-white">C</span>
        <span className="hidden text-base font-semibold tracking-tight sm:inline">CoSpace</span>
        <div className="flex min-w-0 flex-1 items-center gap-2 border-l border-[#e9e9ee] pl-3">
          <h1 className="truncate text-sm font-medium">{name}</h1>
          {role === "owner" && (
            <RenameRoom roomId={roomId} currentName={name} />
          )}
        </div>
        <ul aria-label="Room members" className="hidden -space-x-2 sm:flex">
          {members.slice(0, 4).map((member) => (
            <li key={member.userId} title={member.name} className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-[#efeff3] text-xs font-semibold text-[#17132e]">
              {member.name.slice(0, 1).toUpperCase()}
            </li>
          ))}
          {members.length > 4 && <li className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-[#f7f7f8] text-xs">+{members.length - 4}</li>}
        </ul>
        <PeoplePanel>
          <h2 className="text-sm font-semibold text-slate-900">Collaborating now</h2>
          <OnlineList roomId={roomId} />
        </PeoplePanel>
        <Meeting roomId={roomId} />
        {role === "owner" && <JoinRequests roomId={roomId} />}
        <SharePanel secondary label={role === "owner" ? "Settings" : "Members"} title={role === "owner" ? "Room settings" : "Members"} subtitle={role === "owner" ? "Members, access and archive" : "Who is in this room"}>
          <MemberList roomId={roomId} members={members} access={access} sharing={sharing} userId={session.user.id} />
          {role === "owner" && <MeetingSettings roomId={roomId} />}
          {role === "owner" && (
            <section className="rounded-xl border border-[#e9e9ee] bg-white p-4">
              <h3 className="text-sm font-semibold">Archive room</h3>
              <p className="mb-3 mt-1 text-xs text-slate-600">Closes the room and stops invite links. You can restore it later.</p>
              <ArchiveButton roomId={roomId} archived={false} />
            </section>
          )}
        </SharePanel>
        {role === "owner" && (
          <SharePanel label="Share" title="Share this room" subtitle="Invite people with a link">
            <InvitePanel roomId={roomId} memberCount={members.length} />
          </SharePanel>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1">
        <section className="min-w-0 flex-1">
            <Board
              roomId={roomId}
              initialCanEdit={canEdit}
              initialElements={board.elements as BoardElement[]}
              initialVersion={board.version}
              initialBackground={board.background}
              initialEditors={board.editors}
            />
        </section>

      </div>
    </main>
  );
}