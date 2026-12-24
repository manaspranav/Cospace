"use client";

import { useCallback, useEffect, useState } from "react";

type Rules = { policy: string; members: { userId: string; name: string; allowed: boolean }[] };
const OPTIONS = [["owner", "Only me"], ["selected", "Me and selected members"], ["everyone", "Everyone in the room"]];

export default function MeetingSettings({ roomId }: { roomId: string }) {
  const [rules, setRules] = useState<Rules | null>(null);
  const [error, setError] = useState("");
  const url = `/api/rooms/${roomId}/meeting`;

  const load = useCallback(async () => {
    const res = await fetch(url).catch(() => null);
    if (res?.ok) setRules(await res.json());
  }, [url]);

  useEffect(() => {
    let stopped = false;
    fetch(url).then(async (res) => { if (res.ok && !stopped) setRules(await res.json()); }, () => {});
    return () => { stopped = true; };
  }, [url]);

  async function save(rule: object) {
    const res = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rule) }).catch(() => null);
    setError(res?.ok ? "" : "Could not save. Try again.");
    load();
  }

  return (
    // Reloads on hover, so people admitted since the page opened are listed.
    <section onPointerEnter={load} className="rounded-xl border border-[#e9e9ee] bg-white p-4">
      <h3 className="text-sm font-semibold">Who can start meetings</h3>
      {!rules && <p className="mt-2 text-xs text-slate-600">Loading…</p>}
      {rules && OPTIONS.map(([value, label]) => (
        <label key={value} className="mt-2 flex items-center gap-2 text-sm">
          <input type="radio" name="meeting-start" checked={rules.policy === value} onChange={() => save({ policy: value })} />
          {label}
        </label>
      ))}
      {rules?.policy === "selected" && (
        <ul className="mt-3 space-y-2 border-t border-[#e9e9ee] pt-3">
          {rules.members.length === 0 && <li className="text-xs text-slate-600">No other members yet.</li>}
          {rules.members.map((m) => (
            <li key={m.userId}>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={m.allowed} onChange={(e) => save({ userId: m.userId, allowed: e.target.checked })} />
                {m.name}
              </label>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
    </section>
  );
}
