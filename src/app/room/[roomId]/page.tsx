import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";

function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{text}</p>
      </div>
    </main>
  );
}

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;

  const notFound = (
    <Message
      title="Room not found"
      text="This room does not exist. Check the room ID or ask for a new link."
    />
  );

  // Our room IDs are always 12 hex characters. Anything else cannot exist.
  if (!/^[a-f0-9]{12}$/.test(roomId)) {
    return notFound;
  }

  const session = await auth.api.getSession({ headers: await headers() });

  const { rows } = await pool.query(
    `SELECT w.visibility, (m.user_id IS NOT NULL) AS is_member
     FROM workspace w
     LEFT JOIN workspace_member m
       ON m.workspace_id = w.id AND m.user_id = $2
     WHERE w.id = $1`,
    [roomId, session?.user.id ?? ""]
  );

  if (rows.length === 0) {
    return notFound;
  }

  const room = rows[0];

  if (room.visibility === "private") {
    if (!session) {
      redirect("/login");
    }
    if (!room.is_member) {
      return (
        <Message
          title="No access"
          text="This is a private room and you are not a member."
        />
      );
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Workspace
        </h1>
        <p className="mt-2 text-sm text-slate-600">You are in room:</p>
        <p className="mt-3 inline-block rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-sm text-slate-800">
          {roomId}
        </p>
        <p className="mt-6 text-xs text-slate-500">
          The whiteboard is built in a later milestone.
        </p>
      </div>
    </main>
  );
}