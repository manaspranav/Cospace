import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AppShell from "@/frontend/components/AppShell";
import { auth } from "@/backend/auth/auth";
import {
  listArchivedSharedWorkspaces,
  listArchivedWorkspaces,
} from "@/backend/services/workspaces";
import ArchivesClient from "./ArchivesClient";

export default async function ArchivesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const ownedArchived = await listArchivedWorkspaces(session.user.id);
  const sharedArchived = await listArchivedSharedWorkspaces(session.user.id);

  return (
    <AppShell
      activePath="/workspaces/archives"
      userName={session.user.name}
      userEmail={session.user.email}
      background="workspace"
    >
      <ArchivesClient
        initialOwned={ownedArchived.map((workspace) => ({
          id: workspace.id,
          name: workspace.name,
          createdAt: workspace.createdAt.toISOString(),
          archivedAt: workspace.archivedAt.toISOString(),
          memberCount: workspace.memberCount,
          ownerName: workspace.ownerName,
        }))}
        sharedArchived={sharedArchived.map((workspace) => ({
          id: workspace.id,
          name: workspace.name,
          createdAt: workspace.createdAt.toISOString(),
          archivedAt: workspace.archivedAt.toISOString(),
          memberCount: workspace.memberCount,
          ownerName: workspace.ownerName,
        }))}
      />
    </AppShell>
  );
}
