import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AppShell from "@/frontend/components/AppShell";
import DashboardClient from "@/frontend/components/DashboardClient";
import { auth } from "@/backend/auth/auth";
import {
  listArchivedWorkspaces,
  listWorkspacesForUser,
} from "@/backend/services/workspaces";

export default async function WorkspacesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const workspaces = await listWorkspacesForUser(session.user.id);
  const archived = await listArchivedWorkspaces(session.user.id);
  const firstName = session.user.name?.trim().split(/\s+/)[0];

  return (
    <AppShell
      activePath="/workspaces"
      userName={session.user.name}
      userEmail={session.user.email}
      background="dashboard"
    >
      <DashboardClient
        firstName={firstName}
        initialWorkspaces={workspaces.map((w) => ({
          id: w.id,
          name: w.name,
          role: w.role,
          createdAt: w.createdAt.toISOString(),
          updatedAt: w.updatedAt?.toISOString() ?? null,
          lastActiveAt: w.lastActiveAt?.toISOString() ?? null,
          memberCount: w.memberCount,
          ownerName: w.ownerName,
        }))}
        initialArchivedCount={archived.length}
      />
    </AppShell>
  );
}
