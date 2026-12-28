import { existsSync } from "node:fs";
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
if (!existsSync(".env.local") || !existsSync(".cache/auth-fixtures.json")) {
  console.error(
    "NOT_RUN: real local Auth/PostgreSQL and synthetic fixtures are required. No RLS assertion has been executed.",
  );
  process.exit(2);
}
for (const name of ["SUPABASE_URL", "LOCAL_DATABASE_URL"]) {
  const url = new URL(process.env[name] || "");
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
    throw new Error("Local test endpoint required.");
}
