import { decodeJwt } from "jose";

export class AppError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function assertLoopbackUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(
      "LOCAL_CONFIG_INVALID",
      503,
      "로컬 서비스 설정을 확인해 주세요.",
    );
  }
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.protocol !== "http:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname !== "/" && url.pathname !== "")
  ) {
    throw new AppError(
      "REMOTE_SERVICE_DISABLED",
      503,
      "현재 작업은 로컬 서비스만 사용할 수 있습니다.",
    );
  }
  return url;
}

export function appOrigin(): string {
  return assertLoopbackUrl(process.env.APP_ORIGIN || "http://127.0.0.1:3000")
    .origin;
}

export function localAuthConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || key.startsWith("replace-"))
    throw new AppError(
      "AUTH_UNAVAILABLE",
      503,
      "인증 서비스를 준비 중입니다. 잠시 후 다시 시도해 주세요.",
    );
  assertLoopbackUrl(url);
  let publicKey = key.startsWith("sb_publishable_");
  if (!publicKey && key.split(".").length === 3) {
    try {
      publicKey = decodeJwt(key).role === "anon";
    } catch {
      publicKey = false;
    }
  }
  if (!publicKey)
    throw new AppError(
      "INVALID_PUBLIC_KEY",
      503,
      "인증 서비스의 공개 키 설정을 확인해 주세요.",
    );
  return { url, key };
}

export function isAuthConfigured(): boolean {
  try {
    localAuthConfig();
    return true;
  } catch {
    return false;
  }
}
