// Server-only environment configuration helpers.
// Read dynamically via functions so tests and deployments can override values at runtime.

export function getDatabaseUrl(): string | undefined {
  return process.env.DATABASE_URL;
}

export function getAppUrl(): string {
  return process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
}

export function getAppOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function getGoogleOAuthConfig(): { clientId: string; clientSecret: string } {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID as string,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
  };
}

export function getLiveKitConfig(): { url: string; key: string; secret: string } | null {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
  return url && key && secret ? { url, key, secret } : null;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}
