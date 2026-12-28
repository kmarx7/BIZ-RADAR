import { NextResponse } from "next/server";
import { appOrigin } from "@/lib/local-config";
import { serverSupabase } from "@/server/supabase";
import { issueRecovery } from "@/server/recovery";

// Standard provider email templates use the PKCE code exchange. Recovery is
// determined by the SDK's saved flow, never a caller-supplied query flag.
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  try {
    if (!code || code.length > 2048) throw new Error("Invalid callback");
    const client = await serverSupabase();
    let recovery = false;
    const { data: listener } = client.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") recovery = true;
    });
    const { data, error } = await client.auth
      .exchangeCodeForSession(code)
      .finally(() => listener.subscription.unsubscribe());
    if (error || !data.user || !data.session)
      throw new Error("Exchange failed");
    if (recovery) await issueRecovery(data.user.id, data.session.access_token);
    return NextResponse.redirect(
      new URL(recovery ? "/reset-password" : "/workspace", appOrigin()),
      {
        status: 303,
        headers: {
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        },
      },
    );
  } catch {
    return NextResponse.redirect(
      new URL("/login?error=link_expired", appOrigin()),
      {
        status: 303,
        headers: {
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        },
      },
    );
  }
}
