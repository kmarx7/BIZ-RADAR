import "server-only";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID, timingSafeEqual } from "node:crypto";
import type { z } from "zod";
import { AppError, appOrigin } from "@/lib/local-config";

export const csrfCookie = "br-csrf";
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie",
  Pragma: "no-cache",
};
export function success(data: unknown, status = 200) {
  return NextResponse.json(
    { data, meta: { requestId: randomUUID() } },
    { status, headers },
  );
}
export function failure(error: unknown) {
  const err =
    error instanceof AppError
      ? error
      : new AppError(
          "INTERNAL_ERROR",
          500,
          "요청을 처리하지 못했습니다. 다시 시도해 주세요.",
        );
  return NextResponse.json(
    {
      error: { code: err.code, message: err.message, requestId: randomUUID() },
    },
    { status: err.status, headers },
  );
}
export function assertSameOrigin(request: Request) {
  if (
    request.headers.get("origin") !== appOrigin() ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new AppError(
      "ORIGIN_FORBIDDEN",
      403,
      "요청 출처를 확인할 수 없습니다.",
    );
}
export function validCsrf(
  cookie: string | undefined,
  header: string | null,
): boolean {
  return (
    !!cookie &&
    !!header &&
    /^[a-f0-9]{64}$/.test(cookie) &&
    /^[a-f0-9]{64}$/.test(header) &&
    timingSafeEqual(Buffer.from(cookie), Buffer.from(header))
  );
}
export async function mutationInput<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  assertSameOrigin(request);
  const token = (await cookies()).get(csrfCookie)?.value;
  if (!validCsrf(token, request.headers.get("x-csrf-token")))
    throw new AppError(
      "CSRF_INVALID",
      403,
      "화면을 새로고침한 후 다시 시도해 주세요.",
    );
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim() !==
    "application/json"
  )
    throw new AppError(
      "INVALID_CONTENT_TYPE",
      400,
      "지원하지 않는 요청 형식입니다.",
    );
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > 4096)
    throw new AppError("INPUT_TOO_LARGE", 413, "입력 내용이 너무 깁니다.");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new AppError("INVALID_JSON", 400, "입력 내용을 확인해 주세요.");
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success)
    throw new AppError(
      "INVALID_INPUT",
      400,
      parsed.error.issues[0]?.message || "입력 내용을 확인해 주세요.",
    );
  return parsed.data;
}

export function databaseError(error: { code?: string } | null): never {
  const mapped: Record<string, [number, string]> = {
    "42501": [403, "이 작업을 수행할 권한이 없습니다."],
    P0002: [404, "계정을 찾을 수 없습니다."],
    "40001": [409, "다른 변경 사항이 있습니다. 최신 정보를 확인해 주세요."],
    "22023": [400, "역할 또는 변경 사유를 확인해 주세요."],
  };
  const [status, message] = mapped[error?.code || ""] || [
    503,
    "계정 정보를 처리하지 못했습니다.",
  ];
  throw new AppError(
    status === 409
      ? "VERSION_CONFLICT"
      : status === 403
        ? "ROLE_FORBIDDEN"
        : status === 404
          ? "NOT_FOUND"
          : "DATABASE_ERROR",
    status,
    message,
  );
}
