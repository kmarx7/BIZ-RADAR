import { config } from "dotenv";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { assertLoopbackUrl } from "../src/lib/local-config";

config({ path: ".env.local", quiet: true });
export function localDatabase() {
  const text = process.env.LOCAL_DATABASE_URL;
  if (!text)
    throw new Error(
      "LOCAL_DATABASE_URL missing; start the approved local Auth stack first.",
    );
  const url = new URL(text);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/postgres"
  )
    throw new Error("Only the local test database is permitted.");
  if (url.port !== "54322")
    throw new Error(
      "Unexpected local database port. Confirm the dedicated WP-101 config.",
    );
  return postgres(text, {
    max: 2,
    onnotice: () => undefined,
    connect_timeout: 8,
  });
}
export function localAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || key.startsWith("replace-"))
    throw new Error("Local Auth fixture configuration is missing.");
  assertLoopbackUrl(url);
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
