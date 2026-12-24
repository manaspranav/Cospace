"use client";

import { useEffect, useRef, useState } from "react";
import {
  LiveKitRoom, RoomAudioRenderer, StartAudio, VideoTrack, isTrackReference,
  useLocalParticipant, useTracks,
} from "@livekit/components-react";
import { Track } from "livekit-client";
import { Maximize2, Mic, MicOff, Minimize2, PhoneOff, Video, VideoOff } from "lucide-react";

type Pass = { url: string; token: string };

const round = "grid h-12 w-12 place-items-center rounded-full";
const toggle = (on: boolean) => `${round} ${on ? "bg-white/10 hover:bg-white/20" : "bg-[#D96C55] hover:bg-[#c55b45]"}`;

function Controls({ mic, cam, onMic, onCam }: { mic: boolean; cam: boolean; onMic: () => void; onCam: () => void }) {
  return (
    <>
      <button type="button" title={mic ? "Mute microphone" : "Unmute microphone"} aria-label="Microphone" aria-pressed={mic} onClick={onMic} className={toggle(mic)}>
        {mic ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
      </button>
      <button type="button" title={cam ? "Turn camera off" : "Turn camera on"} aria-label="Camera" aria-pressed={cam} onClick={onCam} className={toggle(cam)}>
        {cam ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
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
    <div className="grid aspect-video w-full max-w-md place-items-center overflow-hidden rounded-2xl bg-black/40 text-sm text-white/70">
      {on && !error ? <video ref={ref} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" /> : <p className="px-4">{on ? error : "Camera is off"}</p>}
    </div>
  );
}

function Stage({ full }: { full: boolean }) {
  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }]);
  if (!full) return null;
  return (
    <ul className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 overflow-y-auto p-3 sm:grid-cols-2 lg:grid-cols-3">
      {tracks.map((t) => {
        const p = t.participant;
        const name = p.name || "Member";
        return (
          <li key={p.identity} className={`relative grid min-h-40 place-items-center overflow-hidden rounded-2xl bg-white/5 ring-2 ${p.isSpeaking ? "ring-[#6fc2b2]" : "ring-transparent"}`}>
            {isTrackReference(t) && !t.publication.isMuted ? (
              <VideoTrack trackRef={t} className={`absolute inset-0 h-full w-full object-cover ${p.isLocal ? "-scale-x-100" : ""}`} />
            ) : (
              <span className="grid h-20 w-20 place-items-center rounded-full bg-[#3D8277] text-2xl font-semibold">{name.slice(0, 1).toUpperCase()}</span>
            )}
            <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1 text-xs">
              {!p.isMicrophoneEnabled && <MicOff aria-label="Muted" className="h-3 w-3 text-[#f09a86]" />}
              {name}{p.isLocal && " (you)"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function CallBar({ full, onSize, onLeave }: { full: boolean; onSize: () => void; onLeave: () => void }) {
  const { localParticipant, isMicrophoneEnabled: mic, isCameraEnabled: cam } = useLocalParticipant();
  const [error, setError] = useState("");
  const run = (job: Promise<unknown>) => job.then(() => setError(""), () => setError("Allow camera and microphone access in your browser."));
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 p-3">
      {error && <p role="alert" className="w-full text-center text-xs text-[#f09a86]">{error}</p>}
      <StartAudio label="Enable sound" className="rounded-full bg-[#3D8277] px-4 py-2 text-sm" />
      <Controls mic={mic} cam={cam} onMic={() => run(localParticipant.setMicrophoneEnabled(!mic))} onCam={() => run(localParticipant.setCameraEnabled(!cam))} />
      <button type="button" title={full ? "Show whiteboard" : "Show meeting"} aria-label={full ? "Show whiteboard" : "Show meeting"} onClick={onSize} className={`${round} bg-white/10 hover:bg-white/20`}>
        {full ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
      </button>
      <button type="button" title="Leave meeting" aria-label="Leave meeting" onClick={onLeave} className={`${round} bg-[#c0432b] hover:bg-[#a8371f]`}>
        <PhoneOff className="h-5 w-5" />
      </button>
    </div>
  );
}

export default function Meeting({ roomId }: { roomId: string }) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(true);
  const [pass, setPass] = useState<Pass | null>(null);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function join() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/rooms/${roomId}/meeting-token`, { method: "POST" });
      const data = await res.json();
      if (res.ok) setPass(data);
      else setError(data.error ?? "Could not join the meeting.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  }

  function leave() {
    setPass(null);
    setOpen(false);
    setFull(true);
  }

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setFull(true); }} className="flex h-9 items-center gap-2 rounded-lg border border-[#e4e1d8] px-3 text-sm font-semibold hover:bg-[#F5F3ED]">
        <Video className="h-4 w-4" /> Meet
      </button>
      {open && (
        <section aria-label="Video meeting" className={`fixed z-20 flex flex-col bg-[#202A2E] text-white ${full ? "inset-0" : "bottom-4 left-1/2 -translate-x-1/2 rounded-full shadow-2xl"}`}>
          {!pass ? (
            <div className="m-auto flex w-full flex-col items-center gap-4 p-6 text-center">
              <h2 className="text-xl font-semibold">Ready to join?</h2>
              <Preview on={cam} />
              <div className="flex gap-3">
                <Controls mic={mic} cam={cam} onMic={() => setMic(!mic)} onCam={() => setCam(!cam)} />
              </div>
              {error && <p role="alert" className="text-sm text-[#f09a86]">{error}</p>}
              <div className="flex gap-3">
                <button type="button" onClick={leave} className="rounded-lg border border-white/20 px-5 py-2.5 text-sm">Cancel</button>
                <button type="button" disabled={busy} onClick={join} className="rounded-lg bg-[#3D8277] px-6 py-2.5 text-sm font-semibold disabled:opacity-60">{busy ? "Joining…" : "Join meeting"}</button>
              </div>
            </div>
          ) : (
            <LiveKitRoom serverUrl={pass.url} token={pass.token} connect audio={mic} video={cam} onDisconnected={leave}
              onError={() => setError("Connection problem. Leave and join again.")}
              onMediaDeviceFailure={() => setError("Could not use your camera or microphone.")}
              className="flex min-h-0 flex-1 flex-col">
              {error && <p role="alert" className="p-2 text-center text-xs text-[#f09a86]">{error}</p>}
              <Stage full={full} />
              <RoomAudioRenderer />
              <CallBar full={full} onSize={() => setFull(!full)} onLeave={leave} />
            </LiveKitRoom>
          )}
        </section>
      )}
    </>
  );
}
