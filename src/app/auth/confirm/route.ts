import { NextResponse } from "next/server";
import { appOrigin } from "@/lib/local-config";
import { safeNext } from "@/lib/contracts";
import { serverSupabase } from "@/server/supabase";
import { issueRecovery } from "@/server/recovery";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const failTo =
    type === "recovery"
      ? "/forgot-password?error=link_expired"
      : "/login?error=link_expired";
  try {
    if (
      !token ||
      token.length > 1024 ||
      (type !== "signup" && type !== "recovery")
    )
      throw new Error("Invalid link");
    const client = await serverSupabase();
    const { data, error } = await client.auth.verifyOtp({
      token_hash: token,
      type,
    });
    if (error || !data.user || !data.session)
      throw new Error("Invalid or expired");
    if (type === "recovery")
      await issueRecovery(data.user.id, data.session.access_token);
    const target =
      type === "recovery"
        ? "/reset-password"
        : safeNext(url.searchParams.get("next"));
    return NextResponse.redirect(new URL(target, appOrigin()), {
      status: 303,
      headers: {
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return NextResponse.redirect(new URL(failTo, appOrigin()), {
      status: 303,
      headers: {
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  }
}
