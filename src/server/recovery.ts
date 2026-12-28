import "server-only";
import { SignJWT, jwtVerify, decodeJwt } from "jose";
import { cookies } from "next/headers";
import { AppError } from "@/lib/local-config";
import { randomUUID } from "node:crypto";

const name = "br-recovery";
function key() {
  const value = process.env.AUTH_RECOVERY_SECRET;
  if (!value || value.length < 32 || value.startsWith("replace-"))
    throw new AppError(
      "RECOVERY_UNAVAILABLE",
      503,
      "비밀번호 재설정 서비스를 준비 중입니다.",
    );
  return new TextEncoder().encode(value);
}
function sessionId(accessToken: string): string {
  const sid = decodeJwt(accessToken).session_id;
  if (typeof sid !== "string")
    throw new AppError(
      "RECOVERY_REQUIRED",
      403,
      "재설정 메일의 링크로 다시 접속해 주세요.",
    );
  return sid;
}
// Tokens passed here have already been verified by the Auth provider. decodeJwt
// only extracts the session binding; it never serves as identity verification.
export async function issueRecovery(
  userId: string,
  verifiedAccessToken: string,
) {
  const token = await new SignJWT({
    purpose: "recovery",
    sid: sessionId(verifiedAccessToken),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer("biz-radar-local")
    .setAudience("password-reset")
    .setIssuedAt()
    .setJti(randomUUID())
    .setExpirationTime("10m")
    .sign(key());
  (await cookies()).set(name, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: false,
    path: "/",
    maxAge: 600,
  });
}
export async function requireRecovery(
  userId: string,
  verifiedAccessToken: string,
) {
  const token = (await cookies()).get(name)?.value;
  if (!token)
    throw new AppError(
      "RECOVERY_REQUIRED",
      403,
      "재설정 메일의 링크로 접속해 주세요.",
    );
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ["HS256"],
      issuer: "biz-radar-local",
      audience: "password-reset",
    });
    if (
      payload.sub !== userId ||
      payload.purpose !== "recovery" ||
      payload.sid !== sessionId(verifiedAccessToken)
    )
      throw new Error("Mismatch");
  } catch (error) {
    if (error instanceof AppError && error.status === 503) throw error;
    throw new AppError(
      "RECOVERY_EXPIRED",
      403,
      "재설정 링크가 만료되었습니다. 메일을 다시 요청해 주세요.",
    );
  }
}
export async function clearRecovery() {
  (await cookies()).set(name, "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: "strict",
  });
}
