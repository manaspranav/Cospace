import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createNoticeTimer } from "./use-notice";

describe("createNoticeTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires after the configured delay", () => {
    const onExpire = vi.fn();
    const timer = createNoticeTimer(onExpire);

    timer.schedule(5000);
    vi.advanceTimersByTime(4999);
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("cancels an earlier success timer so it never clears a newer persistent warning", () => {
    let notice: { kind: "ok" | "warn"; text: string } | null = null;
    const timer = createNoticeTimer(() => {
      notice = null;
    });

    // Success notice A schedules a 5-second auto-dismiss timer.
    notice = { kind: "ok", text: "Archived A" };
    timer.schedule(5000);

    // 2 seconds later, warning notice B arrives and cancels the stale timer.
    vi.advanceTimersByTime(2000);
    timer.cancel();
    notice = { kind: "warn", text: "LiveKit disconnect failed for B" };

    // Well past A's original 5-second mark, B's warning must still be visible.
    vi.advanceTimersByTime(60_000);
    expect(notice).toEqual({
      kind: "warn",
      text: "LiveKit disconnect failed for B",
    });
  });

  it("replaces an earlier timer when a newer success notice is shown", () => {
    const onExpire = vi.fn();
    const timer = createNoticeTimer(onExpire);

    timer.schedule(5000);
    vi.advanceTimersByTime(3000);

    // Reschedule restarts the full 5-second window.
    timer.schedule(5000);
    vi.advanceTimersByTime(3000);
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2000);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});
