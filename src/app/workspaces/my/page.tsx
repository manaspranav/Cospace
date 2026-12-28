import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AppShell from "@/frontend/components/AppShell";
import { auth } from "@/backend/auth/auth";
import {
  listArchivedWorkspaces,
  listWorkspacesForUser,
} from "@/backend/services/workspaces";
import MyWorkspacesClient from "./MyWorkspacesClient";

export default async function MyWorkspacesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const workspaces = await listWorkspacesForUser(session.user.id);
  const archived = await listArchivedWorkspaces(session.user.id);

  return (
    <AppShell
      activePath="/workspaces/my"
      userName={session.user.name}
      userEmail={session.user.email}
      background="dashboard"
    >
      <MyWorkspacesClient
        active={workspaces.map((w) => ({
          id: w.id,
          name: w.name,
          role: w.role,
          createdAt: w.createdAt.toISOString(),
          updatedAt: w.updatedAt?.toISOString() ?? null,
          lastActiveAt: w.lastActiveAt?.toISOString() ?? null,
          memberCount: w.memberCount,
          ownerName: w.ownerName,
        }))}
        archivedCount={archived.length}
      />
    </AppShell>
  );
}
