import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";
import { localAuthConfig, appOrigin } from "@/lib/local-config";
import { randomBytes } from "node:crypto";

export async function proxy(request: NextRequest) {
  const nonce = randomBytes(16).toString("base64");
  const development = process.env.NODE_ENV === "development";
  const csp = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'${development ? " ws://127.0.0.1:*" : ""}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  let response = NextResponse.next({ request: { headers: requestHeaders } });
  const copyCookies = (target: NextResponse) => {
    for (const cookie of response.cookies.getAll()) target.cookies.set(cookie);
    target.headers.set("Cache-Control", "private, no-store, max-age=0");
    target.headers.set("Vary", "Cookie");
    target.headers.set("Content-Security-Policy", csp);
    return target;
  };
  const protectedPath =
    request.nextUrl.pathname === "/workspace" ||
    request.nextUrl.pathname.startsWith("/workspace/") ||
    request.nextUrl.pathname === "/admin" ||
    request.nextUrl.pathname.startsWith("/admin/");
  if (!protectedPath) return copyCookies(response);
  try {
    const { url, key } = localAuthConfig();
    const client = createServerClient<Database>(url, key, {
      cookieOptions: {
        name: "br-auth",
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/",
      },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          for (const { name, value } of values)
            request.cookies.set(name, value);
          requestHeaders.set("cookie", request.headers.get("cookie") || "");
          response = NextResponse.next({
            request: { headers: requestHeaders },
          });
          for (const { name, value, options } of values)
            response.cookies.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: false,
            });
        },
      },
    });
    const { data, error } = await client.auth.getUser();
    if (
      error &&
      (!error.status || error.status >= 500) &&
      error.name !== "AuthSessionMissingError"
    )
      throw error;
    if (!data.user || error || !data.user.email_confirmed_at) {
      const next = new URL("/login", appOrigin());
      next.searchParams.set("next", request.nextUrl.pathname);
      return copyCookies(NextResponse.redirect(next));
    }
    if (request.nextUrl.pathname.startsWith("/admin")) {
      const { data: rows, error: rolesError } = await client
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id);
      if (rolesError) throw rolesError;
      const allowed = request.nextUrl.pathname.startsWith("/admin/users")
        ? ["super_admin"]
        : ["admin", "super_admin"];
      if (!rows?.some((row) => allowed.includes(row.role)))
        return copyCookies(
          NextResponse.rewrite(new URL("/access-denied", appOrigin()), {
            status: 403,
            request: { headers: requestHeaders },
          }),
        );
    }
    return copyCookies(response);
  } catch {
    return copyCookies(
      NextResponse.rewrite(new URL("/service-unavailable", appOrigin()), {
        status: 503,
        request: { headers: requestHeaders },
      }),
    );
  }
}
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
