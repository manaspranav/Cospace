import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import ArchiveButton from "@/components/ArchiveButton";
import ButtonLink from "@/components/ButtonLink";
import { auth } from "@/lib/auth";
import { listArchivedWorkspaces, listWorkspacesForUser } from "@/server/workspaces";

export default async function WorkspacesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const workspaces = await listWorkspacesForUser(session.user.id);
  const archived = await listArchivedWorkspaces(session.user.id);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My workspaces
        </h1>
        <ButtonLink href="/create-room">Create room</ButtonLink>
      </div>

      {workspaces.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
                   You are not in any workspace yet. Create a room to get started.
        </p>
      ) : (
        <ul className="mt-8 space-y-3">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <Link
                href={`/room/${workspace.id}`}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300"
              >
                <span>
                  <span className="block font-medium text-slate-900">
                    {workspace.name}
                  </span>
                  <span className="block text-xs text-slate-500">
                    Created{" "}
                    {workspace.createdAt.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                  {workspace.role}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-slate-900">Archived</h2>
          <ul className="mt-3 space-y-3">
            {archived.map((workspace) => (
              <li
                key={workspace.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <span className="min-w-0 break-words text-slate-700">{workspace.name}</span>
                <ArchiveButton roomId={workspace.id} archived />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}