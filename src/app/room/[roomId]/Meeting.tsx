"use client";

import { useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  VideoTrack,
  isTrackReference,
  useLocalParticipant,
  useTracks,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import {
  declineMeeting,
  fetchMeetingState,
  leaveMeeting,
  pingMeeting,
  requestMeetingToken,
  sendReaction,
} from "@/frontend/services/meeting";
import { Track } from "livekit-client";
import {
  Eye,
  EyeOff,
  Mic,
  MicOff,
  Minus,
  MonitorUp,
  PhoneOff,
  Plus,
  Smile,
  Video,
  VideoOff,
} from "lucide-react";
import { QUICK } from "@/shared/domain/reactions";

type Pass = { url: string; token: string };

const round = "grid h-11 w-11 place-items-center rounded-full transition-colors";
const toggle = (on: boolean) =>
  `${round} ${on ? "bg-white/12 text-white hover:bg-white/22" : "bg-[#943449] text-white hover:bg-[#943449]"}`;

function Controls({
  mic,
  cam,
  onMic,
  onCam,
}: {
  mic: boolean;
  cam: boolean;
  onMic: () => void;
  onCam: () => void;
}) {
  return (
    <>
      <button
        type="button"
        title={mic ? "Mute microphone" : "Unmute microphone"}
        aria-label="Microphone"
        aria-pressed={mic}
        onClick={onMic}
        className={toggle(mic)}
      >
        {mic ? <Mic className="h-[18px] w-[18px]" /> : <MicOff className="h-[18px] w-[18px]" />}
      </button>
      <button
        type="button"
        title={cam ? "Turn camera off" : "Turn camera on"}
        aria-label="Camera"
        aria-pressed={cam}
        onClick={onCam}
        className={toggle(cam)}
      >
        {cam ? <Video className="h-[18px] w-[18px]" /> : <VideoOff className="h-[18px] w-[18px]" />}
      </button>
    </>
  );
}

// Camera check before joining.
function Preview({ on }: { on: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | undefined;
    let stopped = false;
    navigator.mediaDevices?.getUserMedia({ video: true }).then(
      (s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        setError("");
        if (ref.current) ref.current.srcObject = s;
      },
      () => setError("Camera unavailable. Check your browser’s permission.")
    );
    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [on]);

  return (
    <div className="grid aspect-video w-full max-w-md place-items-center overflow-hidden rounded-2xl border border-white/10 bg-black/35 text-sm text-white/75">
      {on && !error ? (
        <video
          ref={ref}
          autoPlay
          muted
          playsInline
          className="h-full w-full -scale-x-100 object-cover"
        />
      ) : (
        <p className="px-4">{on ? error : "Camera is off"}</p>
      )}
    </div>
  );
}

type Box = { x?: number; y?: number; w?: number; min?: boolean };

// One draggable, resizable window. Only the window itself takes pointer events,
// so the whiteboard around it stays editable.
function Tile({
  track,
  index,
}: {
  track: TrackReferenceOrPlaceholder;
  index: number;
}) {
  const [box, setBox] = useState<Box>({});
  const p = track.participant;
  const screen = track.source === Track.Source.ScreenShare;
  const name = `${p.name || "Member"}${p.isLocal ? " (you)" : ""}${screen ? "’s screen" : ""}`;

  const small = window.innerWidth < 640;
  const base = small ? 112 : 196;
  const w = Math.min(box.w ?? (screen ? base * 2 : base), window.innerWidth - 16);
  const h = box.min ? 34 : (w * 9) / 16;
  // Default: stacked down the right side, starting a new column when full.
  const step = (base * 9) / 16 + 10;
  const rows = Math.max(1, Math.floor((window.innerHeight - 220) / step));
  const clamp = (v: number, max: number) => Math.max(8, Math.min(v, max - 8));
  const x = clamp(
    box.x ?? window.innerWidth - w - 14 - Math.floor(index / rows) * (base + 10),
    window.innerWidth - w
  );
  const y = clamp(box.y ?? 128 + (index % rows) * step, window.innerHeight - h);

  // Follows the pointer until it is released, for both moving and resizing.
  function drag(e: React.PointerEvent, to: (dx: number, dy: number) => Box) {
    if (
      (e.target as Element).closest("button") &&
      e.currentTarget.tagName !== "BUTTON"
    ) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const { clientX, clientY } = e;
    const move = (m: PointerEvent) =>
      setBox((b) => ({ ...b, ...to(m.clientX - clientX, m.clientY - clientY) }));
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  return (
    <div
      onPointerDown={(e) => drag(e, (dx, dy) => ({ x: x + dx, y: y + dy }))}
      style={{ left: x, top: y, width: w, height: h }}
      className={`fixed z-20 cursor-move touch-none select-none overflow-hidden rounded-2xl bg-[#292333] text-white shadow-[0_14px_34px_-10px_rgba(41,35,51,0.45)] ring-2 ${
        p.isSpeaking ? "ring-[#6D4B83]" : "ring-white/80"
      }`}
    >
      {!box.min &&
        (isTrackReference(track) && !track.publication.isMuted ? (
          <VideoTrack
            trackRef={track}
            className={`pointer-events-none h-full w-full ${screen ? "object-contain" : "object-cover"} ${p.isLocal && !screen ? "-scale-x-100" : ""}`}
          />
        ) : (
          <span
            className="grid h-full place-items-center text-xl font-semibold text-white/95"
            style={{
              background:
                "linear-gradient(135deg, rgba(109,75,131,0.3) 0%, rgba(189,166,211,0.22) 100%)",
            }}
          >
            {name.slice(0, 1).toUpperCase()}
          </span>
        ))}
      <div className="absolute inset-x-0 bottom-0 flex h-[34px] items-center gap-1.5 bg-[#292333]/70 pl-2.5 pr-6 text-xs backdrop-blur-sm">
        {p.isMicrophoneEnabled ? (
          <Mic aria-label="Microphone on" className="h-3 w-3 shrink-0" />
        ) : (
          <MicOff
            aria-label="Muted"
            className="h-3 w-3 shrink-0 text-[#E5B4BF]"
          />
        )}
        {!p.isCameraEnabled && !screen && (
          <VideoOff
            aria-label="Camera off"
            className="h-3 w-3 shrink-0 text-[#E5B4BF]"
          />
        )}
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <button
          type="button"
          aria-label={box.min ? "Restore video" : "Minimise video"}
          onClick={() => setBox({ ...box, x, y, min: !box.min })}
          className="rounded p-0.5 hover:bg-white/20"
        >
          {box.min ? (
            <Plus className="h-3.5 w-3.5" />
          ) : (
            <Minus className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
      {!box.min && (
        <button
          type="button"
          aria-label="Resize video"
          onPointerDown={(e) =>
            drag(e, (dx) => ({
              x,
              y,
              w: Math.max(112, Math.min(w + dx, 640)),
            }))
          }
          className="absolute bottom-0 right-0 h-6 w-6 cursor-nwse-resize touch-none text-[10px] text-white/70 hover:text-white"
        >
          ◢
        </button>
      )}
    </div>
  );
}

function Tiles() {
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ]);
  const [, redraw] = useState(0);
  useEffect(() => {
    const resized = () => redraw((n) => n + 1);
    window.addEventListener("resize", resized);
    return () => window.removeEventListener("resize", resized);
  }, []);
  return tracks.map((t, i) => (
    <Tile key={`${t.participant.identity}-${t.source}`} track={t} index={i} />
  ));
}

const bar =
  "fixed bottom-16 left-1/2 z-20 flex w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#292333]/95 p-2 text-white shadow-[0_20px_50px_-14px_rgba(41,35,51,0.45)] backdrop-blur-md sm:bottom-3";
const plain = `${round} bg-white/12 text-white hover:bg-white/22`;

function CallBar({
  roomId,
  hidden,
  onHide,
  onLeave,
}: {
  roomId: string;
  hidden: boolean;
  onHide: () => void;
  onLeave: () => void;
}) {
  const {
    localParticipant,
    isMicrophoneEnabled: mic,
    isCameraEnabled: cam,
    isScreenShareEnabled: sharing,
  } = useLocalParticipant();
  const [error, setError] = useState("");
  const [reacting, setReacting] = useState(false);
  const run = (
    job: Promise<unknown>,
    message = "Allow camera and microphone access in your browser."
  ) => job.then(() => setError(""), () => setError(message));

  // The same reactions as the people panel, so everyone in the room sees them.
  function react(reaction: string) {
    setReacting(false);
    run(
      sendReaction(roomId, reaction).then((res) => {
        if (!res.ok) throw new Error();
      }),
      "Could not send the reaction."
    );
  }

  return (
    <div className={bar}>
      {error && (
        <p role="alert" className="w-full text-center text-xs text-[#E5B4BF]">
          {error}
        </p>
      )}
      {reacting && (
        <div className="flex w-full justify-center gap-1 border-b border-white/10 pb-2">
          {QUICK.map(({ emoji, label }) => (
            <button
              key={emoji}
              type="button"
              aria-label={label}
              onClick={() => react(emoji)}
              className="h-9 w-9 rounded-xl text-lg hover:bg-white/15"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
      <StartAudio
        label="Enable sound"
        className="rounded-full bg-[#6D4B83] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5A3C6E]"
      />
      <Controls
        mic={mic}
        cam={cam}
        onMic={() => run(localParticipant.setMicrophoneEnabled(!mic))}
        onCam={() => run(localParticipant.setCameraEnabled(!cam))}
      />
      <button
        type="button"
        title="Share screen"
        aria-label="Share screen"
        aria-pressed={sharing}
        className={
          sharing ? `${round} bg-[#6D4B83] text-white hover:bg-[#5A3C6E]` : plain
        }
        onClick={() =>
          run(
            localParticipant.setScreenShareEnabled(!sharing, { audio: true }),
            "Screen sharing was cancelled, or isn’t allowed for you."
          )
        }
      >
        <MonitorUp className="h-[18px] w-[18px]" />
      </button>
      <button
        type="button"
        title="Reactions"
        aria-label="Reactions"
        aria-expanded={reacting}
        onClick={() => setReacting(!reacting)}
        className={plain}
      >
        <Smile className="h-[18px] w-[18px]" />
      </button>
      <button
        type="button"
        title={hidden ? "Show videos" : "Hide videos"}
        aria-label={hidden ? "Show videos" : "Hide videos"}
        onClick={onHide}
        className={plain}
      >
        {hidden ? (
          <Eye className="h-[18px] w-[18px]" />
        ) : (
          <EyeOff className="h-[18px] w-[18px]" />
        )}
      </button>
      <button
        type="button"
        title="Leave meeting"
        aria-label="Leave meeting"
        onClick={onLeave}
        className={`${round} bg-[#943449] text-white hover:bg-[#943449]`}
      >
        <PhoneOff className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

export default function Meeting({ roomId }: { roomId: string }) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [pass, setPass] = useState<Pass | null>(null);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [status, setStatus] = useState<{
    active: boolean;
    canStart: boolean;
    startedAt: string | null;
    startedBy: string | null;
    declined: boolean;
    attendance?: {
      userId: string;
      name: string;
      status: "in" | "left" | "declined" | "waiting";
    }[];
  } | null>(null);
  const [dismissed, setDismissed] = useState("");
  const inCall = pass !== null;

  // Watches for a meeting, and reports that we are still in it.
  useEffect(() => {
    let stopped = false;
    async function check() {
      try {
        if (inCall) await pingMeeting(roomId);
        const res = await fetchMeetingState(roomId);
        if (res.ok && !stopped) setStatus(await res.json());
      } catch {
        // Offline for a moment: the next check will try again.
      }
    }
    check();
    const timer = setInterval(check, 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [roomId, inCall]);

  const live = status?.active ?? false;
  const locked = !inCall && !live && !status?.canStart;
  const invite =
    live &&
    !inCall &&
    !open &&
    status?.startedAt !== dismissed &&
    !status?.declined;
  const people = live ? status?.attendance : undefined;

  async function join() {
    setBusy(true);
    setError("");
    try {
      const res = await requestMeetingToken(roomId);
      const data = await res.json();
      if (res.ok) setPass(data);
      else setError(data.error ?? "Could not join the meeting.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  }

  function leave() {
    // Only clear server joined status if this user actually joined the call.
    if (inCall) {
      leaveMeeting(roomId).catch(() => {});
    }
    // No popup for the meeting we just left.
    setDismissed(status?.startedAt ?? "");
    setPass(null);
    setOpen(false);
    setHidden(false);
  }

  return (
    <>
      <button
        type="button"
        disabled={locked}
        onClick={() => setOpen(true)}
        title={
          locked
            ? "The owner hasn’t allowed you to start meetings"
            : undefined
        }
        className={`flex h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83] disabled:opacity-50 ${
          inCall
            ? "border-[#BDA6D3] bg-[#EEE7F6] text-[#5A3C6E]"
            : "border-[#E8E0EF] bg-white text-[#292333] shadow-[0_1px_2px_rgba(41,35,51,0.03)] hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
        }`}
      >
        <Video className="h-4 w-4" aria-hidden="true" />
        {inCall ? "In meeting" : live ? "Join" : "Meet"}
        {live && (
          <span
            aria-label="Meeting in progress"
            className="cs-pulse-soft h-2 w-2 rounded-full bg-[#6D4B83]"
          />
        )}
      </button>
      {people && (
        <details className="relative">
          <summary
            title="Who joined"
            className="flex h-9 cursor-pointer list-none items-center rounded-xl border border-[#E8E0EF] bg-white px-3 text-xs font-semibold text-[#292333] shadow-[0_1px_2px_rgba(41,35,51,0.03)] hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
          >
            {people.filter((p) => p.status === "in").length}/{people.length}{" "}
            joined
          </summary>
          <div className="fixed right-3 top-16 z-30 max-h-[60dvh] w-64 overflow-y-auto rounded-2xl border border-[#E8E0EF] bg-white p-4 shadow-[0_20px_48px_-14px_rgba(41,35,51,0.2)]">
            {(
              [
                ["in", "In the meeting"],
                ["left", "Left"],
                ["declined", "Declined"],
                ["waiting", "No answer yet"],
              ] as const
            ).map(([key, title]) => {
              const group = people.filter((p) => p.status === key);
              return (
                group.length > 0 && (
                  <div key={key} className="mb-3 last:mb-0">
                    <h3 className="text-xs font-semibold text-[#756B80]">
                      {title} ({group.length})
                    </h3>
                    <ul className="mt-1 space-y-0.5 text-sm text-[#292333]">
                      {group.map((p) => (
                        <li key={p.userId} className="truncate py-0.5">
                          {p.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              );
            })}
          </div>
        </details>
      )}
      {invite && (
        <div
          role="alert"
          className="cs-pop fixed right-3 top-16 z-30 w-72 rounded-2xl border border-[#D7C9E4] bg-white p-4 shadow-[0_20px_48px_-14px_rgba(41,35,51,0.22)]"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[#6D4B83]">
            Meeting live
          </p>
          <p className="mt-1 text-sm font-semibold text-[#292333]">
            {status?.startedBy ?? "Someone"} started a meeting
          </p>
          <div className="mt-3.5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDismissed(status?.startedAt ?? "");
                declineMeeting(roomId).catch(
                  () => {}
                );
              }}
              className="rounded-xl border border-[#E8E0EF] bg-white px-3 py-1.5 text-xs font-medium text-[#756B80] hover:bg-[#EEE7F6] hover:text-[#292333]"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="rounded-xl bg-[#6D4B83] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#5A3C6E]"
            >
              Join
            </button>
          </div>
        </div>
      )}
      {open && (
        <>
          {!pass ? (
            <div
              role="dialog"
              aria-label="Join meeting"
              className="fixed bottom-4 left-1/2 z-20 flex max-h-[82dvh] w-[min(23rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col items-center gap-4 overflow-y-auto rounded-2xl border border-white/10 bg-[#292333]/95 p-5 text-center text-white shadow-[0_24px_60px_-14px_rgba(41,35,51,0.5)] backdrop-blur-md"
            >
              <div>
                <h2 className="text-lg font-bold">Ready to join?</h2>
                <p className="mt-0.5 text-xs text-white/65">
                  Videos float separately so you can keep working on the board.
                </p>
              </div>
              <Preview on={cam} />
              <div className="flex gap-3">
                <Controls
                  mic={mic}
                  cam={cam}
                  onMic={() => setMic(!mic)}
                  onCam={() => setCam(!cam)}
                />
              </div>
              {error && (
                <p role="alert" className="text-xs text-[#E5B4BF]">
                  {error}
                </p>
              )}
              <div className="flex w-full gap-2.5">
                <button
                  type="button"
                  onClick={leave}
                  className="flex-1 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-medium text-white/90 transition-colors hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={join}
                  className="flex-1 rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5A3C6E] disabled:opacity-60"
                >
                  {busy ? "Joining…" : "Join meeting"}
                </button>
              </div>
            </div>
          ) : (
            <LiveKitRoom
              serverUrl={pass.url}
              token={pass.token}
              connect
              audio={mic}
              video={cam}
              onDisconnected={leave}
              onError={() =>
                setError("Connection problem. Leave and join again.")
              }
              onMediaDeviceFailure={() =>
                setError("Could not use your camera or microphone.")
              }
              className="contents"
            >
              {error && (
                <p
                  role="alert"
                  className="fixed left-1/2 top-16 z-20 -translate-x-1/2 rounded-xl bg-[#292333] px-3.5 py-2 text-xs text-[#E5B4BF] shadow-lg"
                >
                  {error}
                </p>
              )}
              {!hidden && <Tiles />}
              <RoomAudioRenderer />
              <CallBar
                roomId={roomId}
                hidden={hidden}
                onHide={() => setHidden(!hidden)}
                onLeave={leave}
              />
            </LiveKitRoom>
          )}
        </>
      )}
    </>
  );
}
