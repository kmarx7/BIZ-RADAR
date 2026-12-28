import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { assertLoopbackUrl } from "../../src/lib/local-config";
import type { Database } from "../../src/lib/database.types";

export type Fixture = { id: string; email: string; password: string };
export function fixtures(): Record<string, Fixture> {
  let value;
  try {
    value = JSON.parse(readFileSync(".cache/auth-fixtures.json", "utf8"));
  } catch {
    throw new Error(
      "NOT_RUN: Local Auth fixtures missing. Start the approved runtime, migrate, and run db:fixtures.",
    );
  }
  return value;
}
export function localAnonymousClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || key.startsWith("replace-"))
    throw new Error("NOT_RUN: local Auth environment missing.");
  assertLoopbackUrl(url);
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export async function signedIn(label: string) {
  const fixture = fixtures()[label];
  if (!fixture) throw new Error("Synthetic fixture missing.");
  const client = localAnonymousClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: fixture.email,
    password: fixture.password,
  });
  if (error || !data.session)
    throw new Error(`Cannot authenticate synthetic fixture ${label}.`);
  return { client, fixture };
}
