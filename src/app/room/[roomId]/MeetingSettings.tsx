"use client";

import { useCallback, useEffect, useState } from "react";

type Rules = { policy: string; members: { userId: string; name: string; allowed: boolean }[] };
const OPTIONS = [
  ["owner", "Only me"],
  ["selected", "Me and selected members"],
  ["everyone", "Everyone in the room"],
];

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
    fetch(url).then(
      async (res) => {
        if (res.ok && !stopped) setRules(await res.json());
      },
      () => {}
    );
    return () => {
      stopped = true;
    };
  }, [url]);

  async function save(rule: object) {
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rule),
    }).catch(() => null);
    setError(res?.ok ? "" : "Could not save. Try again.");
    load();
  }

  return (
    // Reloads on hover, so people admitted since the page opened are listed.
    <section
      onPointerEnter={load}
      className="rounded-2xl border border-[#E7E9F1] bg-white p-4 shadow-[0_1px_2px_rgba(23,26,53,0.03)]"
    >
      <h3 className="text-sm font-semibold text-[#171A35]">
        Who can start meetings
      </h3>
      {!rules && <p className="mt-2 text-xs text-[#687086]">Loading…</p>}
      <div className="mt-2.5 space-y-2">
        {rules &&
          OPTIONS.map(([value, label]) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-transparent px-2 py-1.5 text-sm text-[#171A35] transition-colors hover:bg-[#F7F8FC]"
            >
              <input
                type="radio"
                name="meeting-start"
                checked={rules.policy === value}
                onChange={() => save({ policy: value })}
                className="h-4 w-4 accent-[#4F6FE8]"
              />
              {label}
            </label>
          ))}
      </div>
      {rules?.policy === "selected" && (
        <ul className="mt-3 space-y-1.5 border-t border-[#E7E9F1] pt-3">
          {rules.members.length === 0 && (
            <li className="text-xs text-[#687086]">No other members yet.</li>
          )}
          {rules.members.map((m) => (
            <li key={m.userId}>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1 text-sm text-[#171A35] hover:bg-[#F7F8FC]">
                <input
                  type="checkbox"
                  checked={m.allowed}
                  onChange={(e) =>
                    save({ userId: m.userId, allowed: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[#4F6FE8]"
                />
                {m.name}
              </label>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-[#B42318]">
          {error}
        </p>
      )}
    </section>
  );
}
