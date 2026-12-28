import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AppShell from "@/frontend/components/AppShell";
import { auth } from "@/backend/auth/auth";
import { loadMessagingOverview } from "@/backend/services/chat-overview";
import MessagesClient from "./MessagesClient";

export default async function MessagesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const overview = await loadMessagingOverview(session.user.id);

  return (
    <AppShell
      activePath="/messages"
      userName={session.user.name}
      userEmail={session.user.email}
      background="workspace"
    >
      <MessagesClient
        userId={session.user.id}
        initialTeamChats={overview.teamChats}
        initialPrivateChats={overview.privateChats}
      />
    </AppShell>
  );
}
