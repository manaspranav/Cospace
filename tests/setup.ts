import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env.local");
} catch {
  // No .env.local (for example on a build server): rely on the real environment.
}

const testUrl = process.env.DATABASE_URL_TEST;

// Tests must never reach the real database, even by accident.
delete process.env.DATABASE_URL;

if (testUrl) {
  const dbName = new URL(testUrl).pathname.slice(1);
  if (!dbName.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests: database "${dbName}" does not end in "_test".`
    );
  }
  process.env.DATABASE_URL = testUrl;
} else {
  // No test database configured: point at an address that cannot connect.
  process.env.DATABASE_URL = "postgres://tests-not-configured.invalid:5432/none";
}
