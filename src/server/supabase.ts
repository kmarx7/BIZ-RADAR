import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { localAuthConfig } from "@/lib/local-config";
import type { Database } from "@/lib/database.types";

export async function serverSupabase() {
  const { url, key } = localAuthConfig();
  const store = await cookies();
  return createServerClient<Database>(url, key, {
    cookieOptions: {
      name: "br-auth",
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
    },
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        for (const { name, value, options } of values)
          store.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            secure: false,
          });
      },
    },
  });
}

export async function pageSupabase() {
  const { url, key } = localAuthConfig();
  const store = await cookies();
  return createServerClient<Database>(url, key, {
    cookieOptions: {
      name: "br-auth",
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
    },
    cookies: {
      getAll: () => store.getAll(),
      setAll() {
        /* Proxy performs session refresh before Server Component render. */
      },
    },
  });
}
