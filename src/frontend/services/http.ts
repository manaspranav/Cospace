// Shared same-origin HTTP helper for frontend API service modules.
// Relative `/api/...` paths stay on the same origin as CoSpace, protected by
// server-side origin validation and Better Auth session cookies.

export function apiRequest(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, init);
}

export function jsonRequest(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body: unknown,
  extraInit?: Omit<RequestInit, "method" | "body" | "headers">
): Promise<Response> {
  return fetch(path, {
    ...extraInit,
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
