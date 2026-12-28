const STORAGE_KEY = "cospace:pending-warning";

// Reads an optional server warning from a 200 OK response (never consumes 204).
export async function readActionWarning(res: Response): Promise<string | undefined> {
  if (res.status !== 200) return undefined;
  const data = (await res.json().catch(() => null)) as { warning?: unknown } | null;
  return typeof data?.warning === "string" && data.warning.trim()
    ? data.warning
    : undefined;
}

// Stores a one-shot warning across Next.js App Router navigation (e.g. archiving
// inside a room redirects to /workspaces).
export function savePendingWarning(message: string): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, message);
  } catch {
    // Ignore storage errors (private browsing / restricted storage).
  }
}

export function consumePendingWarning(): string | null {
  try {
    const value = window.sessionStorage.getItem(STORAGE_KEY);
    if (value) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return value;
    }
  } catch {
    // Ignore storage errors.
  }
  return null;
}
