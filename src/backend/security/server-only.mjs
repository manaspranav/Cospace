// The guard in server-only.ts, for the plain JavaScript modules that `node` runs
// directly and that therefore cannot import TypeScript.
if (typeof window !== "undefined") {
  throw new Error(
    "Security boundary violation: a server-only backend module was imported into client code."
  );
}
