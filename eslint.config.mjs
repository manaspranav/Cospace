import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Custom ESLint rule ensuring any `"use client"` file (including those under
// src/app/) cannot import backend/server modules.
const cospaceBoundariesPlugin = {
  rules: {
    "no-backend-in-client": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          forbidden:
            "Client components ('use client') must not import '{{source}}'. Communicate through frontend API services instead.",
        },
      },
      create(context) {
        let isClientComponent = false;
        return {
          Program(node) {
            const first = node.body[0];
            if (
              first?.type === "ExpressionStatement" &&
              first.expression.type === "Literal" &&
              first.expression.value === "use client"
            ) {
              isClientComponent = true;
            }
          },
          ImportDeclaration(node) {
            if (!isClientComponent) return;
            const source = String(node.source.value);
            if (
              source === "@/backend" ||
              source.startsWith("@/backend/") ||
              source === "pg" ||
              source === "livekit-server-sdk" ||
              source === "better-auth" ||
              source.startsWith("node:")
            ) {
              context.report({
                node,
                messageId: "forbidden",
                data: { source },
              });
            }
          },
        };
      },
    },
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Enforce clean frontend / shared / backend module boundaries.
  {
    files: ["src/frontend/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "pg", message: "Frontend code cannot import PostgreSQL directly." },
            { name: "livekit-server-sdk", message: "Use backend API routes for LiveKit server tokens." },
            { name: "better-auth", message: "Use @/frontend/auth/auth-client in browser code." },
          ],
          patterns: [
            {
              group: [
                "@/backend/*",
                "@/backend",
                "@/server/*",
                "@/lib/db",
                "@/lib/auth",
                "node:*",
              ],
              message:
                "Frontend code must communicate with the backend via HTTP API services, not server imports.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "pg", message: "Shared code must stay isomorphic and cannot import pg." },
            { name: "react", message: "Shared code must stay framework-agnostic." },
          ],
          patterns: [
            {
              group: [
                "@/backend/*",
                "@/backend",
                "@/frontend/*",
                "@/frontend",
                "@/server/*",
                "@/lib/db",
                "@/lib/auth",
                "node:*",
              ],
              message: "Shared modules must be safe for both client and server.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/app/api/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "pg",
              message: "API routes must access PostgreSQL via backend repositories or services.",
            },
          ],
          patterns: [
            {
              group: ["@/backend/db/*", "@/backend/db", "@/lib/db"],
              message: "API routes must not query the database directly. Use a backend repository or service.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}"],
    ignores: ["src/app/api/**/*.{ts,tsx}"],
    plugins: { cospace: cospaceBoundariesPlugin },
    rules: {
      "cospace/no-backend-in-client": "error",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "pg", message: "App routes must not import PostgreSQL directly." },
            {
              name: "livekit-server-sdk",
              message: "Use backend API routes for LiveKit server tokens.",
            },
            {
              name: "better-auth",
              message: "Use @/backend/auth/auth (server) or @/frontend/auth/auth-client (client).",
            },
          ],
          patterns: [
            {
              group: ["@/backend/db/*", "@/backend/db", "node:*"],
              message: "App routes must use backend services rather than direct DB or Node imports.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
