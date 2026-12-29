import "@/backend/security/server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import {
  getAppUrl,
  getGoogleOAuthConfig,
  validateBetterAuthSecret,
} from "@/backend/config/env";
import { resolveProxyIpConfig } from "@/backend/config/proxy";
import { pool } from "@/backend/db/pool";
import {
  EmailDeliveryError,
  sendPasswordResetEmailMessage,
  sendVerificationEmailMessage,
} from "@/backend/services/email";
import { validateDisplayName } from "@/shared/validation/user";

// Builds a configured Better Auth instance. Exported as a factory so security
// integration tests can verify exact production proxy and auth behavior.
export function createAuth(
  env: Record<string, string | undefined> = process.env
) {
  const google = getGoogleOAuthConfig();
  const proxyIp = resolveProxyIpConfig(env);
  const baseURL = env.BETTER_AUTH_URL ?? getAppUrl();
  const secret = validateBetterAuthSecret(env);

  return betterAuth({
    baseURL,
    secret,
    database: pool,
    advanced: {
      ipAddress: {
        ipAddressHeaders: proxyIp.ipAddressHeaders,
        ipv6Subnet: proxyIp.ipv6Subnet,
        ...(proxyIp.trustedProxies && {
          trustedProxies: proxyIp.trustedProxies,
        }),
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }) {
        try {
          await sendPasswordResetEmailMessage(user.email, user.name, url);
        } catch (error) {
          // Return normally so Better Auth sends the exact same generic HTTP 200
          // response whether the email exists or not (prevents enumeration).
          const category =
            error instanceof EmailDeliveryError ? error.name : "UnexpectedError";
          console.error(
            `[auth] Failed to deliver password-reset email (${category}).`
          );
        }
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: true,
      expiresIn: 3600,
      async sendVerificationEmail({ user, url }) {
        await sendVerificationEmailMessage(user.email, user.name, url);
      },
    },
    socialProviders: {
      google: {
        clientId: google.clientId,
        clientSecret: google.clientSecret,
      },
    },
    account: {
      // Encrypt OAuth access/refresh/ID tokens at rest using XChaCha20-Poly1305
      // (keyed by BETTER_AUTH_SECRET). Existing plaintext rows remain readable
      // and are re-encrypted automatically on the user's next sign-in.
      encryptOAuthTokens: true,
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        // Blocks pre-registration takeover: Google OAuth will not implicitly link
        // into an unverified local email/password row.
        requireLocalEmailVerified: true,
      },
    },
    // Database-backed rate limiting (shared across server instances).
    // Sign-in/sign-up: 3 per 10 s. Password reset & resend verification: 3 per 60 s.
    rateLimit: {
      enabled: true,
      storage: "database",
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const result = validateDisplayName(user.name);
            if (!result.ok) {
              throw new APIError("BAD_REQUEST", { message: result.error });
            }
            return { data: { ...user, name: result.value } };
          },
        },
        update: {
          before: async (user) => {
            if ("name" in user && user.name !== undefined) {
              const result = validateDisplayName(user.name);
              if (!result.ok) {
                throw new APIError("BAD_REQUEST", { message: result.error });
              }
              return { data: { ...user, name: result.value } };
            }
            return { data: user };
          },
        },
      },
    },
  });
}

export const auth = createAuth();
