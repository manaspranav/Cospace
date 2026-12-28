// Pure data types & aggregation for CoSpace's workspace-aware messaging hub.
// Kept pure so it can be thoroughly unit-tested without a database connection.

export type OverviewMember = {
  userId: string;
  name: string;
  role: string;
};

export type OverviewWorkspace = {
  id: string;
  name: string;
  role: string;
  members: OverviewMember[];
};

export type OverviewThreadStat = {
  workspaceId: string;
  conversation: string;
  lastId: number;
  preview: string;
  lastSender: string;
  at: string | null;
  unread: number;
};

export type TeamChatItem = {
  workspaceId: string;
  workspaceName: string;
  channelLabel: string;
  role: string;
  members: OverviewMember[];
  lastId: number;
  preview: string;
  lastSender: string;
  at: string | null;
  unread: number;
};

export type SharedWorkspaceThread = {
  workspaceId: string;
  workspaceName: string;
  lastId: number;
  preview: string;
  at: string | null;
  unread: number;
};

export type PrivateChatItem = {
  peerId: string;
  name: string;
  // Only non-archived workspaces where BOTH current user and peer are members.
  sharedWorkspaces: SharedWorkspaceThread[];
  // Workspace used by default when opening this person's direct chat.
  primaryWorkspaceId: string;
  lastId: number;
  preview: string;
  lastSender: string;
  at: string | null;
  unread: number;
};

export type MessagingOverview = {
  teamChats: TeamChatItem[];
  privateChats: PrivateChatItem[];
};

const GENERAL = "general";

function buildDirectKey(a: string, b: string): string {
  return `dm:${[a, b].sort().join(":")}`;
}

function compareDescTime(aAt: string | null, bAt: string | null, aName: string, bName: string): number {
  if (aAt && bAt) {
    const diff = Date.parse(bAt) - Date.parse(aAt);
    if (diff !== 0) return diff;
  } else if (aAt) {
    return -1;
  } else if (bAt) {
    return 1;
  }
  return aName.localeCompare(bName);
}

/**
 * Organises raw membership + thread summary data into:
 *  - teamChats: strictly one entry per active workspace the current user belongs to.
 *  - privateChats: strictly one entry per collaborator sharing at least one active
 *    workspace with the current user, with exact genuinely-shared workspaces listed.
 */
export function buildMessagingOverview(
  currentUserId: string,
  workspaces: OverviewWorkspace[],
  stats: OverviewThreadStat[]
): MessagingOverview {
  // Only trust workspaces the current user is explicitly passed as a member of.
  const allowedWorkspaceIds = new Set(workspaces.map((w) => w.id));
  const statMap = new Map<string, OverviewThreadStat>();
  for (const s of stats) {
    if (!allowedWorkspaceIds.has(s.workspaceId)) continue;
    statMap.set(`${s.workspaceId}|${s.conversation}`, s);
  }

  // 1. Team chats: strictly workspace-based
  const teamChats: TeamChatItem[] = workspaces.map((ws) => {
    const stat = statMap.get(`${ws.id}|${GENERAL}`);
    return {
      workspaceId: ws.id,
      workspaceName: ws.name,
      channelLabel: "General Team Chat",
      role: ws.role,
      members: ws.members,
      lastId: stat?.lastId ?? 0,
      preview: stat?.preview ?? "",
      lastSender: stat?.lastSender ?? "",
      at: stat?.at ?? null,
      unread: stat?.unread ?? 0,
    };
  });

  teamChats.sort((a, b) => compareDescTime(a.at, b.at, a.workspaceName, b.workspaceName));

  // 2. Private chats: strictly person-based, deduplicated across shared workspaces
  const people = new Map<
    string,
    {
      peerId: string;
      name: string;
      sharedWorkspaces: SharedWorkspaceThread[];
      latest: OverviewThreadStat | null;
      unread: number;
    }
  >();

  for (const ws of workspaces) {
    for (const member of ws.members) {
      if (member.userId === currentUserId) continue;
      const key = buildDirectKey(currentUserId, member.userId);
      const stat = statMap.get(`${ws.id}|${key}`) ?? null;

      let entry = people.get(member.userId);
      if (!entry) {
        entry = {
          peerId: member.userId,
          name: member.name,
          sharedWorkspaces: [],
          latest: null,
          unread: 0,
        };
        people.set(member.userId, entry);
      }

      // Guard against duplicate workspace entries for the same person.
      if (!entry.sharedWorkspaces.some((sw) => sw.workspaceId === ws.id)) {
        entry.sharedWorkspaces.push({
          workspaceId: ws.id,
          workspaceName: ws.name,
          lastId: stat?.lastId ?? 0,
          preview: stat?.preview ?? "",
          at: stat?.at ?? null,
          unread: stat?.unread ?? 0,
        });
        entry.unread += stat?.unread ?? 0;

        if (stat && stat.at) {
          if (
            !entry.latest ||
            !entry.latest.at ||
            Date.parse(stat.at) > Date.parse(entry.latest.at) ||
            (Date.parse(stat.at) === Date.parse(entry.latest.at) &&
              stat.lastId > entry.latest.lastId)
          ) {
            entry.latest = stat;
          }
        }
      }
    }
  }

  const privateChats: PrivateChatItem[] = [...people.values()].map((p) => {
    // Sort shared workspaces so the most recently active DM thread comes first.
    const sortedShared = [...p.sharedWorkspaces].sort((a, b) =>
      compareDescTime(a.at, b.at, a.workspaceName, b.workspaceName)
    );
    return {
      peerId: p.peerId,
      name: p.name,
      sharedWorkspaces: sortedShared,
      primaryWorkspaceId:
        p.latest?.workspaceId ?? sortedShared[0].workspaceId,
      lastId: p.latest?.lastId ?? 0,
      preview: p.latest?.preview ?? "",
      lastSender: p.latest?.lastSender ?? "",
      at: p.latest?.at ?? null,
      unread: p.unread,
    };
  });

  privateChats.sort((a, b) => compareDescTime(a.at, b.at, a.name, b.name));

  return { teamChats, privateChats };
}
