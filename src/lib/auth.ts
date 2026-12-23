import { betterAuth } from "better-auth";
import { pool } from "@/lib/db";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  database: pool,
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
  // Limits repeated requests to the login system. Sign-in and sign-up allow
  // 3 tries per 10 seconds. Counts are kept in the database, so the limit
  // still works when more than one server is running.
  rateLimit: {
    enabled: true,
    storage: "database",
  },
});