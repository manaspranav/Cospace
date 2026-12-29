import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const src = path.resolve(__dirname, "../..");
const GUARDS = ["backend/security/server-only.ts", "backend/security/server-only.mjs"];
const EXTENSIONS = [".ts", ".tsx", ".mjs", ".js", ".json"];

function isFile(file: string): boolean {
  return statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;
}

// The specifiers a module still loads once types are erased. TypeScript does the
// erasing, so unused and type-only imports drop out exactly as in a real build.
// Dynamic import() is not counted: it does not run the guard at load time.
function loadedSpecifiers(file: string): string[] {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext, allowJs: true },
  });
  const output = ts.createSourceFile("output.js", outputText, ts.ScriptTarget.ESNext);
  return output.statements.flatMap((node) =>
    (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
    node.moduleSpecifier &&
    ts.isStringLiteral(node.moduleSpecifier)
      ? [node.moduleSpecifier.text]
      : []
  );
}

// Returns the file a specifier points to, or null for a package or Node module.
function resolveLocal(specifier: string, importer: string, root: string): string | null {
  const alias = specifier.startsWith("@/");
  if (!alias && !/^\.\.?(\/|$)/.test(specifier)) return null;

  const base = alias
    ? path.resolve(root, specifier.slice(2))
    : path.resolve(path.dirname(importer), specifier);
  const found = [
    base,
    ...EXTENSIONS.map((extension) => base + extension),
    ...EXTENSIONS.map((extension) => path.join(base, `index${extension}`)),
  ].find(isFile);
  const from = path.relative(root, importer);
  if (!found) throw new Error(`Cannot resolve "${specifier}" imported by ${from}`);

  const inside = path.relative(root, found);
  if (inside.startsWith("..") || path.isAbsolute(inside)) {
    throw new Error(`"${specifier}" imported by ${from} is outside the source folder`);
  }
  return found;
}

// Walks every module loaded by `entry`. All of them are visited, so an import
// that cannot be resolved fails even when another path reaches the guard.
function reachesGuard(entry: string, root = src): boolean {
  const guards = new Set(GUARDS.map((guard) => path.resolve(root, guard)));
  const queue = [path.resolve(root, entry)];
  const seen = new Set(queue);
  let reached = false;

  // The queue grows while it is read; `seen` stops import cycles.
  for (const file of queue) {
    if (guards.has(file)) reached = true;
    if (file.endsWith(".json")) continue;
    for (const specifier of loadedSpecifiers(file)) {
      const next = resolveLocal(specifier, file, root);
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return reached;
}

describe("server-only boundary", () => {
  const modules = readdirSync(path.join(src, "backend"), { recursive: true, encoding: "utf8" })
    .map((file) => `backend/${file.replaceAll("\\", "/")}`)
    .filter((file) => /\.(ts|tsx|mjs)$/.test(file) && !/\.test\.\w+$/.test(file))
    .filter((file) => !GUARDS.includes(file));

  it("checks both TypeScript and plain JavaScript modules", () => {
    expect(modules).toContain("backend/db/pool.ts");
    expect(modules).toContain("backend/db/pool-config.mjs");
  });

  it.each(modules)("%s cannot run in the browser", (file) => {
    expect(reachesGuard(file)).toBe(true);
  });
});

describe("the guard itself", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(["./server-only", "./server-only.mjs"])("%s throws in a browser", async (guard) => {
    vi.resetModules();
    vi.stubGlobal("window", {});
    await expect(import(/* @vite-ignore */ guard)).rejects.toThrow(/Security boundary violation/);
  });
});

// Proves the check above can fail.
describe("boundary checker", () => {
  let root: string;
  const files: Record<string, string> = {
    "backend/security/server-only.ts": "export {};",
    "backend/guarded.ts": 'import "@/backend/security/server-only";\nexport const value = 1;\nexport type Shape = { a: number };',
    "backend/relative.ts": 'import "./security/server-only";',
    "backend/reexport.ts": 'export { value } from "./guarded";',
    "backend/star.mjs": 'export * from "./guarded";',
    "backend/bare.ts": 'import { join } from "node:path";\nexport const x = join("a");',
    "backend/type-only.ts": 'import type { Shape } from "./guarded";\nexport const x: Shape = { a: 1 };',
    "backend/unused-type.ts": 'import { Shape } from "./guarded";\nexport const x: Shape = { a: 1 };',
    "backend/dynamic.ts": 'export const load = () => import("./guarded");',
    "backend/comment.ts": '// import "@/backend/security/server-only";\nexport const x = 1;',
    "backend/cycle-a.ts": 'export * from "./cycle-b";',
    "backend/cycle-b.ts": 'export * from "./cycle-a";',
    "backend/cycle-c.ts": 'export * from "./cycle-d";\nimport "./guarded";',
    "backend/cycle-d.ts": 'export * from "./cycle-c";',
    "backend/missing.ts": 'import "./guarded";\nimport "./nope";',
    "backend/missing-alias.ts": 'import "@/backend/nope";',
    "backend/escape.ts": 'import "../../outside";',
  };

  beforeAll(() => {
    const temp = mkdtempSync(path.join(tmpdir(), "boundary-"));
    root = path.join(temp, "src");
    mkdirSync(path.join(root, "backend/security"), { recursive: true });
    for (const [name, code] of Object.entries(files)) writeFileSync(path.join(root, name), code);
    writeFileSync(path.join(temp, "outside.ts"), "export {};");
  });

  afterAll(() => rmSync(path.dirname(root), { recursive: true, force: true }));

  it.each(["guarded.ts", "relative.ts", "reexport.ts", "star.mjs", "cycle-c.ts", "cycle-d.ts"])(
    "accepts %s",
    (file) => expect(reachesGuard(`backend/${file}`, root)).toBe(true)
  );

  it.each(["bare.ts", "type-only.ts", "unused-type.ts", "dynamic.ts", "comment.ts", "cycle-a.ts"])(
    "rejects %s",
    (file) => expect(reachesGuard(`backend/${file}`, root)).toBe(false)
  );

  it.each(["missing.ts", "missing-alias.ts"])("fails on the unresolved import in %s", (file) => {
    expect(() => reachesGuard(`backend/${file}`, root)).toThrow(/Cannot resolve/);
  });

  it("fails on an import that leaves the source folder", () => {
    expect(() => reachesGuard("backend/escape.ts", root)).toThrow(/outside the source folder/);
  });
});
