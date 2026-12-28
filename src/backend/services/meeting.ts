import { AccessToken, RoomServiceClient, TrackSource } from "livekit-server-sdk";
import { getLiveKitConfig } from "@/backend/config/env";
import { pool } from "@/backend/db/pool";

// Read on each call, so tests and deployments can set them at run time.
const config = getLiveKitConfig;

export type MeetingSyncResult =
  | { ok: true }
  | { ok: false; failedCount: number };

// Distinguishes benign "participant or room already gone" responses from real
// LiveKit outages, timeouts, auth failures (401/403), generic HTTP 404s (e.g.
// misconfigured LIVEKIT_URL), or 5xx errors.
function isAlreadyAbsentError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  if (candidate.code === "not_found") return true;
  return (
    typeof candidate.message === "string" &&
    /\b(participant|room) does not exist\b/i.test(candidate.message)
  );
}

function summarizeError(error: unknown) {
  const candidate = (error ?? {}) as { status?: unknown; code?: unknown; name?: unknown };
  return {
    name: typeof candidate.name === "string" ? candidate.name : "Error",
    ...(typeof candidate.status === "number" ? { status: candidate.status } : {}),
    ...(typeof candidate.code === "string" ? { code: candidate.code } : {}),
  };
}

// View-only members may talk and be seen, but not share their screen.
const sources = (canShare: boolean) => [
  TrackSource.CAMERA,
  TrackSource.MICROPHONE,
  ...(canShare ? [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO] : []),
];

// Applies an edit-permission change to people already in the call.
export async function setScreenShare(
  roomId: string,
  userId: string | null,
  allowed: boolean
): Promise<MeetingSyncResult> {
  const c = config();
  if (!c) return { ok: true };

  let rows: { user_id: string }[];
  try {
    const result = await pool.query(
      "SELECT user_id FROM workspace_member WHERE workspace_id = $1 AND role <> 'owner' AND ($2::text IS NULL OR user_id = $2)",
      [roomId, userId]
    );
    rows = result.rows;
  } catch (error) {
    console.error("[meeting] permission query failed", { roomId, ...summarizeError(error) });
    return { ok: false, failedCount: 1 };
  }

  const permission = {
    canSubscribe: true,
    canPublish: true,
    canPublishData: false,
    canPublishSources: sources(allowed),
  };

  const results = await Promise.all(
    rows.map(async (r) => {
      try {
        await service(c).updateParticipant(roomId, r.user_id, { permission });
        return true;
      } catch (error) {
        if (isAlreadyAbsentError(error)) {
          console.warn("[meeting] permission update skipped participant does not exist");
          return true;
        }
        console.error("[meeting] permission update failed", {
          roomId,
          userId: r.user_id,
          ...summarizeError(error),
        });
        return false;
      }
    })
  );

  const failedCount = results.filter((ok) => !ok).length;
  return failedCount === 0 ? { ok: true } : { ok: false, failedCount };
}

// A short-lived pass for one person in one room. The caller must check membership first.
export async function createMeetingToken(roomId: string, userId: string, name: string, canShare: boolean) {
  const c = config();
  if (!c) return null;
  const token = new AccessToken(c.key, c.secret, { identity: userId, name, ttl: "2m" });
  token.addGrant({
    roomJoin: true,
    room: roomId,
    canSubscribe: true,
    canPublish: true,
    canPublishData: false,
    canPublishSources: sources(canShare),
  });
  return { url: c.url, token: await token.toJwt() };
}

const service = (c: NonNullable<ReturnType<typeof config>>) =>
  new RoomServiceClient(c.url.replace(/^ws/, "http"), c.key, c.secret);

// Drops someone from the call and cancels the passes they already hold.
// Already-absent participants succeed; real LiveKit failures return { ok: false }.
export async function disconnectFromMeeting(
  roomId: string,
  userId: string
): Promise<MeetingSyncResult> {
  const c = config();
  if (!c) return { ok: true };
  try {
    await service(c).removeParticipant(roomId, userId, {
      revokeTokenTs: BigInt(Math.floor(Date.now() / 1000) + 1),
    });
    return { ok: true };
  } catch (error) {
    if (isAlreadyAbsentError(error)) {
      console.warn("[meeting] disconnect skipped participant does not exist");
      return { ok: true };
    }
    console.error("[meeting] disconnect failed", {
      roomId,
      userId,
      ...summarizeError(error),
    });
    return { ok: false, failedCount: 1 };
  }
}

// Disconnects a known list of users from a room (used after DB deletion commits).
export async function disconnectUsersFromMeeting(
  roomId: string,
  userIds: string[]
): Promise<MeetingSyncResult> {
  if (!config() || userIds.length === 0) return { ok: true };
  const results = await Promise.all(
    userIds.map((userId) => disconnectFromMeeting(roomId, userId))
  );
  const failedCount = results.reduce(
    (sum, r) => sum + (r.ok ? 0 : r.failedCount),
    0
  );
  return failedCount === 0 ? { ok: true } : { ok: false, failedCount };
}

// Disconnects every member, for when a room is archived.
export async function endMeeting(roomId: string): Promise<MeetingSyncResult> {
  if (!config()) return { ok: true };
  try {
    const { rows } = await pool.query(
      "SELECT user_id FROM workspace_member WHERE workspace_id = $1",
      [roomId]
    );
    return await disconnectUsersFromMeeting(
      roomId,
      rows.map((r) => r.user_id as string)
    );
  } catch (error) {
    console.error("[meeting] could not end the meeting", {
      roomId,
      ...summarizeError(error),
    });
    return { ok: false, failedCount: 1 };
  }
}
