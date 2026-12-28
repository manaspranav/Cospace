import { describe, expect, it } from "vitest";
import {
  buildMessagingOverview,
  type OverviewThreadStat,
  type OverviewWorkspace,
} from "./messaging-overview";

const ME = "u_me";
const ARJUN = "u_arjun";
const SNEHA = "u_sneha";
const RAHUL = "u_rahul";

const workspaces: OverviewWorkspace[] = [
  {
    id: "room_alpha",
    name: "Project Alpha",
    role: "owner",
    members: [
      { userId: ME, name: "Manas", role: "owner" },
      { userId: ARJUN, name: "Arjun Kumar", role: "member" },
      { userId: RAHUL, name: "Rahul Sharma", role: "member" },
    ],
  },
  {
    id: "room_dsa",
    name: "DSA Study Group",
    role: "member",
    members: [
      { userId: ME, name: "Manas", role: "member" },
      { userId: ARJUN, name: "Arjun Kumar", role: "owner" },
    ],
  },
  {
    id: "room_trip",
    name: "College Trip Planning",
    role: "member",
    members: [
      { userId: ME, name: "Manas", role: "member" },
      { userId: SNEHA, name: "Sneha Reddy", role: "owner" },
    ],
  },
];

const dmKey = (a: string, b: string) => `dm:${[a, b].sort().join(":")}`;

describe("buildMessagingOverview", () => {
  it("maps every team chat strictly to its own workspace with never-mixed previews", () => {
    const stats: OverviewThreadStat[] = [
      {
        workspaceId: "room_alpha",
        conversation: "general",
        lastId: 10,
        preview: "Finalise roadmap",
        lastSender: ARJUN,
        at: "2026-12-28T10:00:00.000Z",
        unread: 2,
      },
      {
        workspaceId: "room_dsa",
        conversation: "general",
        lastId: 20,
        preview: "Graphs practice tonight",
        lastSender: ARJUN,
        at: "2026-12-28T12:00:00.000Z",
        unread: 0,
      },
    ];

    const { teamChats } = buildMessagingOverview(ME, workspaces, stats);

    expect(teamChats).toHaveLength(3);
    // Ordered by newest activity first, then alphabetically
    expect(teamChats.map((c) => c.workspaceName)).toEqual([
      "DSA Study Group",
      "Project Alpha",
      "College Trip Planning",
    ]);

    const alpha = teamChats.find((c) => c.workspaceId === "room_alpha")!;
    expect(alpha.preview).toBe("Finalise roadmap");
    expect(alpha.unread).toBe(2);
    expect(alpha.members).toHaveLength(3);

    const trip = teamChats.find((c) => c.workspaceId === "room_trip")!;
    expect(trip.preview).toBe("");
    expect(trip.unread).toBe(0);
    expect(trip.members).toHaveLength(2);
  });

  it("deduplicates private chats per person and lists only genuinely shared workspaces", () => {
    const stats: OverviewThreadStat[] = [
      {
        workspaceId: "room_alpha",
        conversation: dmKey(ME, ARJUN),
        lastId: 5,
        preview: "Older message in Alpha",
        lastSender: ARJUN,
        at: "2026-12-28T09:00:00.000Z",
        unread: 1,
      },
      {
        workspaceId: "room_dsa",
        conversation: dmKey(ME, ARJUN),
        lastId: 12,
        preview: "Latest message in DSA",
        lastSender: ARJUN,
        at: "2026-12-28T11:30:00.000Z",
        unread: 3,
      },
    ];

    const { privateChats } = buildMessagingOverview(ME, workspaces, stats);

    // Three distinct collaborators (excludes current user)
    expect(privateChats).toHaveLength(3);

    const arjun = privateChats.find((p) => p.peerId === ARJUN)!;
    expect(arjun.sharedWorkspaces.map((sw) => sw.workspaceName)).toEqual([
      "DSA Study Group",
      "Project Alpha",
    ]);
    expect(arjun.primaryWorkspaceId).toBe("room_dsa");
    expect(arjun.preview).toBe("Latest message in DSA");
    expect(arjun.unread).toBe(4);

    const sneha = privateChats.find((p) => p.peerId === SNEHA)!;
    expect(sneha.sharedWorkspaces.map((sw) => sw.workspaceName)).toEqual([
      "College Trip Planning",
    ]);

    const rahul = privateChats.find((p) => p.peerId === RAHUL)!;
    expect(rahul.sharedWorkspaces.map((sw) => sw.workspaceName)).toEqual([
      "Project Alpha",
    ]);
  });

  it("ignores stats from workspaces the current user does not belong to", () => {
    const leaked: OverviewThreadStat[] = [
      {
        workspaceId: "room_secret",
        conversation: "general",
        lastId: 99,
        preview: "Top secret",
        lastSender: ARJUN,
        at: "2026-12-28T15:00:00.000Z",
        unread: 5,
      },
      {
        workspaceId: "room_secret",
        conversation: dmKey(ME, ARJUN),
        lastId: 100,
        preview: "Secret DM",
        lastSender: ARJUN,
        at: "2026-12-28T15:01:00.000Z",
        unread: 5,
      },
    ];

    const result = buildMessagingOverview(ME, workspaces, leaked);
    expect(result.teamChats.some((c) => c.workspaceId === "room_secret")).toBe(false);
    const arjun = result.privateChats.find((p) => p.peerId === ARJUN)!;
    expect(arjun.preview).toBe("");
    expect(arjun.unread).toBe(0);
    expect(arjun.sharedWorkspaces.some((sw) => sw.workspaceId === "room_secret")).toBe(false);
  });

  it("distinguishes workspaces with identical names using their distinct room IDs", () => {
    const sameName: OverviewWorkspace[] = [
      {
        id: "a82f91c40001",
        name: "manas",
        role: "owner",
        members: [
          { userId: ME, name: "Manas", role: "owner" },
          { userId: ARJUN, name: "Arjun Kumar", role: "member" },
        ],
      },
      {
        id: "c53e18a60002",
        name: "manas",
        role: "member",
        members: [
          { userId: ME, name: "Manas", role: "member" },
          { userId: SNEHA, name: "Sneha Reddy", role: "owner" },
        ],
      },
    ];
    const stats: OverviewThreadStat[] = [
      {
        workspaceId: "a82f91c40001",
        conversation: "general",
        lastId: 1,
        preview: "First workspace note",
        lastSender: ARJUN,
        at: "2026-12-28T10:00:00.000Z",
        unread: 1,
      },
      {
        workspaceId: "c53e18a60002",
        conversation: "general",
        lastId: 2,
        preview: "Second workspace note",
        lastSender: SNEHA,
        at: "2026-12-28T11:00:00.000Z",
        unread: 0,
      },
    ];

    const { teamChats } = buildMessagingOverview(ME, sameName, stats);
    expect(teamChats).toHaveLength(2);
    expect(teamChats.map((c) => c.workspaceId)).toEqual([
      "c53e18a60002",
      "a82f91c40001",
    ]);
    expect(teamChats.find((c) => c.workspaceId === "a82f91c40001")?.preview).toBe(
      "First workspace note"
    );
    expect(teamChats.find((c) => c.workspaceId === "c53e18a60002")?.preview).toBe(
      "Second workspace note"
    );
  });

  it("handles empty workspaces cleanly", () => {
    const result = buildMessagingOverview(ME, [], []);
    expect(result).toEqual({ teamChats: [], privateChats: [] });
  });
});
