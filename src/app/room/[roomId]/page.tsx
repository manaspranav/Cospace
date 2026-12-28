import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Settings, Share2, Users } from "lucide-react";
import ArchiveButton from "@/frontend/components/ArchiveButton";
import { auth } from "@/backend/auth/auth";
import type { BoardElement } from "@/shared/validation/board";
import { canEditBoard, getAccessList, getSharingDetails } from "@/backend/services/access";
import { loadBoard } from "@/backend/services/board";
import { getWorkspaceRole } from "@/backend/services/invitations";
import { getWorkspaceName, listMembers } from "@/backend/services/workspaces";
import Board from "./Board";
import InvitePanel from "./InvitePanel";
import JoinRequests from "./JoinRequests";
import Meeting from "./Meeting";
import Chat from "./Chat";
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
    <main className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#F5F0FA] text-[#292333]">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-2.5 gap-y-2 border-b border-[#E8E0EF] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(41,35,51,0.03)] sm:px-4">
        <Link
          href="/workspaces"
          aria-label="Back to my workspaces"
          title="Back to my workspaces"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8E0EF] bg-white text-[#756B80] transition-colors hover:border-[#BDA6D3] hover:bg-[#FAF7FD] hover:text-[#292333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>

        <span
          aria-hidden="true"
          className="hidden h-8 w-8 shrink-0 place-items-center rounded-[10px] text-white shadow-[0_2px_6px_-1px_rgba(109,75,131,0.45)] sm:grid"
          style={{
            background: "linear-gradient(135deg, #6D4B83 0%, #8C6AA6 65%, #BDA6D3 100%)",
          }}
        >
          <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none">
            <path
              d="M16.5 7.9a5.8 5.8 0 1 0 0 8.2"
              stroke="white"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="17.2" cy="12" r="2" fill="white" fillOpacity="0.92" />
          </svg>
        </span>
        <span className="hidden text-[15px] font-bold tracking-tight text-[#292333] sm:inline">
          CoSpace
        </span>

        <div className="flex min-w-0 flex-1 items-center gap-2 border-l border-[#E8E0EF] pl-3">
          <h1 className="truncate text-sm font-semibold text-[#292333]">
            {name}
          </h1>
          {role === "owner" && (
            <RenameRoom roomId={roomId} currentName={name} />
          )}
        </div>

        <div className="flex w-full flex-wrap items-center justify-end gap-2 md:w-auto">
          <PeoplePanel names={members.map((member) => member.name)}>
            <h2 className="text-sm font-semibold text-[#292333]">
              Collaborating now
            </h2>
            <OnlineList roomId={roomId} />
          </PeoplePanel>
          <Chat roomId={roomId} roomName={name} />
          <Meeting roomId={roomId} />
          {role === "owner" && <JoinRequests roomId={roomId} />}
          <SharePanel
            secondary
            label={role === "owner" ? "Settings" : "Members"}
            icon={
              role === "owner" ? (
                <Settings className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Users className="h-4 w-4" aria-hidden="true" />
              )
            }
            title={role === "owner" ? "Room settings" : "Members"}
            subtitle={
              role === "owner"
                ? "Members, access and archive"
                : "Who is in this room"
            }
          >
            <MemberList
              roomId={roomId}
              members={members}
              access={access}
              sharing={sharing}
              userId={session.user.id}
            />
            {role === "owner" && <MeetingSettings roomId={roomId} />}
            {role === "owner" && (
              <section className="rounded-2xl border border-[#E8E0EF] bg-white p-4 shadow-[0_1px_2px_rgba(41,35,51,0.03)]">
                <h3 className="text-sm font-semibold text-[#292333]">
                  Archive room
                </h3>
                <p className="mb-3 mt-1 text-xs leading-5 text-[#756B80]">
                  Closes the room and stops invite links. You can restore it later.
                </p>
                <ArchiveButton roomId={roomId} archived={false} />
              </section>
            )}
          </SharePanel>
          {role === "owner" && (
            <SharePanel
              label="Share"
              icon={<Share2 className="h-4 w-4" aria-hidden="true" />}
              title="Share this room"
              subtitle="Invite people with a link"
            >
              <InvitePanel roomId={roomId} memberCount={members.length} />
            </SharePanel>
          )}
        </div>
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
