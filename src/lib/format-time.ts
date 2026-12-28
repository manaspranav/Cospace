// Pure timestamp formatting helpers for CoSpace workspaces.
// Never invents a timestamp when a database value is missing.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatAbsoluteDate(
  value: Date | string | null | undefined
): string | null {
  const date = toDate(value);
  if (!date) return null;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatRelativeTime(
  value: Date | string | null | undefined,
  now: Date = new Date()
): string | null {
  const date = toDate(value);
  if (!date) return null;

  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 0) return formatAbsoluteDate(date);
  if (diffMs < MINUTE) return "just now";

  if (diffMs < HOUR) {
    const mins = Math.floor(diffMs / MINUTE);
    return `${mins} ${mins === 1 ? "minute" : "minutes"} ago`;
  }

  if (diffMs < DAY) {
    const hours = Math.floor(diffMs / HOUR);
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }

  if (diffMs < MONTH) {
    const days = Math.floor(diffMs / DAY);
    return `${days} ${days === 1 ? "day" : "days"} ago`;
  }

  return formatAbsoluteDate(date);
}

export function formatCreatedLabel(
  value: Date | string | null | undefined
): string | null {
  const formatted = formatAbsoluteDate(value);
  return formatted ? `Created ${formatted}` : null;
}

export function formatActivityLabel(
  prefix: "Last active" | "Updated" | "Archived",
  value: Date | string | null | undefined,
  now: Date = new Date()
): string | null {
  const relative = formatRelativeTime(value, now);
  return relative ? `${prefix} ${relative}` : null;
}
