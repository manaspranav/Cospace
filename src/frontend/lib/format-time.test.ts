import { describe, expect, it } from "vitest";
import {
  formatAbsoluteDate,
  formatActivityLabel,
  formatCreatedLabel,
  formatRelativeTime,
} from "./format-time";

const NOW = new Date("2026-12-28T12:00:00.000Z");

describe("format-time helpers", () => {
  it("returns null gracefully when timestamp is missing or invalid", () => {
    expect(formatAbsoluteDate(null)).toBeNull();
    expect(formatAbsoluteDate(undefined)).toBeNull();
    expect(formatRelativeTime(null, NOW)).toBeNull();
    expect(formatRelativeTime("not-a-date", NOW)).toBeNull();
    expect(formatCreatedLabel(null)).toBeNull();
    expect(formatActivityLabel("Last active", null, NOW)).toBeNull();
  });

  it("formats recent activity as relative time", () => {
    expect(formatRelativeTime("2026-12-28T11:59:30.000Z", NOW)).toBe("just now");
    expect(formatRelativeTime("2026-12-28T11:45:00.000Z", NOW)).toBe("15 minutes ago");
    expect(formatRelativeTime("2026-12-28T11:59:00.000Z", NOW)).toBe("1 minute ago");
    expect(formatRelativeTime("2026-12-28T10:00:00.000Z", NOW)).toBe("2 hours ago");
    expect(formatRelativeTime("2026-12-25T12:00:00.000Z", NOW)).toBe("3 days ago");
  });

  it("formats older activity (>30 days) as readable date", () => {
    expect(formatRelativeTime("2026-10-01T12:00:00.000Z", NOW)).toBe("1 Oct 2026");
  });

  it("builds human-readable labels", () => {
    expect(formatCreatedLabel("2026-12-23T08:00:00.000Z")).toBe("Created 23 Dec 2026");
    expect(
      formatActivityLabel("Last active", "2026-12-28T11:45:00.000Z", NOW)
    ).toBe("Last active 15 minutes ago");
    expect(
      formatActivityLabel("Updated", "2026-12-28T10:00:00.000Z", NOW)
    ).toBe("Updated 2 hours ago");
    expect(
      formatActivityLabel("Archived", "2026-12-25T12:00:00.000Z", NOW)
    ).toBe("Archived 3 days ago");
  });
});
