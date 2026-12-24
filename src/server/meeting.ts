import { AccessToken, RoomServiceClient, TrackSource } from "livekit-server-sdk";
import { pool } from "@/lib/db";

// Read on each call, so tests and deployments can set them at run time.
function config() {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
  return url && key && secret ? { url, key, secret } : null;
}

// View-only members may talk and be seen, but not share their screen.
const sources = (canShare: boolean) => [
  TrackSource.CAMERA,
  TrackSource.MICROPHONE,
  ...(canShare ? [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO] : []),
];

// Applies an edit-permission change to people already in the call.
export async function setScreenShare(roomId: string, userId: string | null, allowed: boolean) {
  const c = config();
  if (!c) return;
  const { rows } = await pool.query(
    "SELECT user_id FROM workspace_member WHERE workspace_id = $1 AND role <> 'owner' AND ($2::text IS NULL OR user_id = $2)",
    [roomId, userId]
  );
  const permission = { canSubscribe: true, canPublish: true, canPublishData: false, canPublishSources: sources(allowed) };
  await Promise.all(
    rows.map((r) =>
      service(c)
        .updateParticipant(roomId, r.user_id, { permission })
        .catch((error) => console.warn("[meeting] permission update skipped", error.message))
    )
  );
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
// A failure is logged, never thrown: the database change has already happened.
export async function disconnectFromMeeting(roomId: string, userId: string) {
  const c = config();
  if (!c) return;
  try {
    await service(c).removeParticipant(roomId, userId, {
      revokeTokenTs: BigInt(Math.floor(Date.now() / 1000) + 1),
    });
  } catch (error) {
    // Usually means they were not in a call.
    console.warn("[meeting] disconnect skipped", (error as Error).message);
  }
}

// Disconnects every member, for when a room is archived.
export async function endMeeting(roomId: string) {
  if (!config()) return;
  try {
    const { rows } = await pool.query("SELECT user_id FROM workspace_member WHERE workspace_id = $1", [roomId]);
    await Promise.all(rows.map((r) => disconnectFromMeeting(roomId, r.user_id)));
  } catch (error) {
    console.error("[meeting] could not end the meeting", error);
  }
}
