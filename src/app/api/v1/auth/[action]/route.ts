import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {
  emptySchema,
  signInSchema,
  signUpSchema,
  forgotSchema,
  resetSchema,
  safeNext,
} from "@/lib/contracts";
import { AppError, appOrigin } from "@/lib/local-config";
import { serverSupabase } from "@/server/supabase";
import { csrfCookie, failure, mutationInput, success } from "@/server/http";
import { requireIdentity } from "@/server/identity";
import { clearRecovery, requireRecovery } from "@/server/recovery";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ action: string }> };

function authFailure(status: number | undefined, mode: string): never {
  if (status === 429)
    throw new AppError(
      "RATE_LIMIT",
      429,
      "요청이 많습니다. 잠시 후 다시 시도해 주세요.",
    );
  if (!status || status >= 500)
    throw new AppError(
      "AUTH_UNAVAILABLE",
      503,
      "인증 서비스에 연결할 수 없습니다.",
    );
  throw new AppError(
    "AUTH_FAILED",
    mode === "sign-in" ? 401 : 400,
    mode === "sign-in"
      ? "이메일과 비밀번호를 확인해 주세요. 이메일 인증도 필요합니다."
      : "입력 정보를 확인한 후 다시 시도해 주세요.",
  );
}

export async function GET(_request: Request, context: Context) {
  if ((await context.params).action !== "csrf")
    return failure(
      new AppError("METHOD_NOT_ALLOWED", 405, "지원하지 않는 요청입니다."),
    );
  const store = await cookies();
  const existing = store.get(csrfCookie)?.value;
  const token =
    existing && /^[a-f0-9]{64}$/.test(existing)
      ? existing
      : randomBytes(32).toString("hex");
  const response = success({ token });
  response.cookies.set(csrfCookie, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: false,
    path: "/",
    maxAge: 7200,
  });
  return response;
}

export async function POST(request: Request, context: Context) {
  try {
    const { action } = await context.params;
    if (action === "sign-up") {
      const body = await mutationInput(request, signUpSchema);
      const client = await serverSupabase();
      const { data, error } = await client.auth.signUp({
        email: body.email,
        password: body.password,
        options: { emailRedirectTo: `${appOrigin()}/auth/callback` },
      });
      if (error) authFailure(error.status, action);
      if (data.session) {
        await client.auth.signOut();
        throw new AppError(
          "EMAIL_CONFIRMATION_REQUIRED",
          503,
          "이메일 인증 설정을 확인할 때까지 가입을 일시 중지합니다.",
        );
      }
      return success(
        {
          message:
            "가입 가능한 주소라면 인증 메일을 보냈습니다. 받은편지함을 확인해 주세요.",
        },
        202,
      );
    }
    if (action === "sign-in") {
      const body = await mutationInput(request, signInSchema);
      const client = await serverSupabase();
      const { error } = await client.auth.signInWithPassword({
        email: body.email,
        password: body.password,
      });
      if (error) authFailure(error.status, action);
      await requireIdentity(client);
      await clearRecovery();
      return success({ redirectTo: safeNext(body.next) });
    }
    if (action === "forgot-password") {
      const body = await mutationInput(request, forgotSchema);
      const client = await serverSupabase();
      const { error } = await client.auth.resetPasswordForEmail(body.email, {
        redirectTo: `${appOrigin()}/auth/callback`,
      });
      if (
        error &&
        (!error.status || error.status >= 500 || error.status === 429)
      )
        authFailure(error.status, action);
      return success(
        {
          message:
            "등록된 주소라면 재설정 메일을 보냈습니다. 받은편지함을 확인해 주세요.",
        },
        202,
      );
    }
    if (action === "reset-password") {
      const body = await mutationInput(request, resetSchema);
      const client = await serverSupabase();
      const identity = await requireIdentity(client);
      const { data } = await client.auth.getSession();
      if (!data.session)
        throw new AppError(
          "RECOVERY_REQUIRED",
          403,
          "재설정 메일의 링크로 접속해 주세요.",
        );
      await requireRecovery(identity.user.id, data.session.access_token);
      const { error } = await client.auth.updateUser({
        password: body.password,
      });
      if (error) authFailure(error.status, action);
      const { error: signOutError } = await client.auth.signOut();
      await clearRecovery();
      if (signOutError)
        throw new AppError(
          "SESSION_CLOSE_FAILED",
          503,
          "비밀번호를 변경했습니다. 로그아웃을 다시 시도해 주세요.",
        );
      return success({
        redirectTo: "/login?message=password_updated",
        message: "비밀번호를 변경했습니다. 다시 로그인해 주세요.",
      });
    }
    if (action === "sign-out") {
      await mutationInput(request, emptySchema);
      const client = await serverSupabase();
      const { error } = await client.auth.signOut();
      if (error && error.name !== "AuthSessionMissingError")
        authFailure(error.status, action);
      await clearRecovery();
      return new NextResponse(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
      });
    }
    return failure(new AppError("NOT_FOUND", 404, "요청한 경로가 없습니다."));
  } catch (error) {
    return failure(error);
  }
}
