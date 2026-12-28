import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { AppError } from "@/lib/local-config";
import { roleSchema, type AppRole } from "@/lib/contracts";

export async function requireIdentity(client: SupabaseClient<Database>) {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    if (error && error.status && error.status >= 500)
      throw new AppError(
        "AUTH_UNAVAILABLE",
        503,
        "인증 서비스에 연결할 수 없습니다.",
      );
    throw new AppError("UNAUTHENTICATED", 401, "로그인이 필요합니다.");
  }
  if (!data.user.email_confirmed_at)
    throw new AppError(
      "EMAIL_UNCONFIRMED",
      403,
      "이메일 인증 후 이용해 주세요.",
    );
  const { data: rows, error: rolesError } = await client
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id);
  if (rolesError)
    throw new AppError(
      "AUTHORIZATION_UNAVAILABLE",
      503,
      "접근 권한을 확인할 수 없습니다.",
    );
  const roles: AppRole[] = (rows || []).map((row) =>
    roleSchema.parse(row.role),
  );
  return { user: data.user, roles };
}

export function requireRole(roles: AppRole[], allowed: AppRole[]) {
  if (!roles.some((r) => allowed.includes(r)))
    throw new AppError(
      "ROLE_FORBIDDEN",
      403,
      "이 화면에 접근할 권한이 없습니다.",
    );
}
