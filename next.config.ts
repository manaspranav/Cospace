import type { NextConfig } from "next";
import { buildStaticSecurityHeaders } from "./src/shared/security/headers";

const isDev = process.env.NODE_ENV === "development";
const securityHeaders = buildStaticSecurityHeaders({ isDev });

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
