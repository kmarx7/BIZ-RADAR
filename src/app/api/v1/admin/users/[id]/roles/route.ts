import { randomUUID } from "node:crypto";
import { serverSupabase } from "@/server/supabase";
import { requireIdentity, requireRole } from "@/server/identity";
import { databaseError, failure, mutationInput, success } from "@/server/http";
import {
  roleChangeSchema,
  roleSnapshotSchema,
  uuidSchema,
} from "@/lib/contracts";
import { AppError } from "@/lib/local-config";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) {
  try {
    const parsed = uuidSchema.safeParse((await context.params).id);
    if (!parsed.success)
      throw new AppError("INVALID_INPUT", 400, "계정 ID를 확인해 주세요.");
    const client = await serverSupabase();
    requireRole((await requireIdentity(client)).roles, ["super_admin"]);
    const { data, error } = await client.rpc("admin_get_roles", {
      target_user_id: parsed.data,
    });
    if (error) databaseError(error);
    return success(roleSnapshotSchema.parse(data));
  } catch (error) {
    return failure(error);
  }
}
export async function PATCH(request: Request, context: Context) {
  try {
    const parsed = uuidSchema.safeParse((await context.params).id);
    if (!parsed.success)
      throw new AppError("INVALID_INPUT", 400, "계정 ID를 확인해 주세요.");
    const body = await mutationInput(request, roleChangeSchema);
    if (request.headers.get("if-match") !== `"${body.expectedRevision}"`)
      throw new AppError("INVALID_VERSION", 400, "변경 버전을 확인해 주세요.");
    const client = await serverSupabase();
    requireRole((await requireIdentity(client)).roles, ["super_admin"]);
    const { data, error } = await client.rpc("admin_set_roles", {
      target_user_id: parsed.data,
      new_roles: body.roles,
      expected_revision: body.expectedRevision,
      change_reason: body.reason,
      change_request_id: randomUUID(),
    });
    if (error) databaseError(error);
    return success(roleSnapshotSchema.parse(data));
  } catch (error) {
    return failure(error);
  }
}
