// Where to send someone after they log in or sign up.
// The value comes from the address bar, so it cannot be trusted:
// only our own invite pages are allowed. Anything else goes to /workspaces.
export function safeNextPath(next: string | null): string {
  if (next && /^\/invite\/[A-Za-z0-9_-]{43}$/.test(next)) {
    return next;
  }
  return "/workspaces";
}
