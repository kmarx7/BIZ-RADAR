import { serverSupabase } from "@/server/supabase";
import { requireIdentity, requireRole } from "@/server/identity";
import { failure, success, databaseError } from "@/server/http";
import { adminAccountsSchema, uuidSchema } from "@/lib/contracts";
import { AppError } from "@/lib/local-config";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    if (
      [...url.searchParams.keys()].some(
        (key) => !["cursor", "limit"].includes(key),
      )
    )
      throw new AppError(
        "INVALID_INPUT",
        400,
        "지원하지 않는 조회 조건입니다.",
      );
    const cursor = url.searchParams.get("cursor");
    if (cursor && !uuidSchema.safeParse(cursor).success)
      throw new AppError("INVALID_INPUT", 400, "잘못된 페이지 정보입니다.");
    const limitText = url.searchParams.get("limit") || "25";
    if (
      !/^\d+$/.test(limitText) ||
      Number(limitText) < 1 ||
      Number(limitText) > 50
    )
      throw new AppError(
        "INVALID_INPUT",
        400,
        "조회 개수는 1~50이어야 합니다.",
      );
    const client = await serverSupabase();
    requireRole((await requireIdentity(client)).roles, ["super_admin"]);
    const { data, error } = await client.rpc("admin_list_accounts", {
      after_id: cursor,
      page_limit: Number(limitText),
    });
    if (error) databaseError(error);
    return success(adminAccountsSchema.parse(data));
  } catch (error) {
    return failure(error);
  }
}
