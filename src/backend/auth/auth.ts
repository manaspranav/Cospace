import { betterAuth } from "better-auth";
import { getAppUrl, getGoogleOAuthConfig } from "@/backend/config/env";
import { pool } from "@/backend/db/pool";

const google = getGoogleOAuthConfig();

export const auth = betterAuth({
  baseURL: getAppUrl(),
  database: pool,
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: google.clientId,
      clientSecret: google.clientSecret,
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