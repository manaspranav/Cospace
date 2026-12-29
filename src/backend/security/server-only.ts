// Runtime guard ensuring server-only backend modules cannot execute in the browser.
// Works seamlessly in Next.js App Router, production builds, and Vitest without
// adding external npm dependencies.
if (typeof window !== "undefined") {
  throw new Error(
    "Security boundary violation: a server-only backend module was imported into client code."
  );
}
