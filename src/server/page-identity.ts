import "server-only";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/local-config";
import type { AppRole } from "@/lib/contracts";
import { pageSupabase } from "@/server/supabase";
import { requireIdentity, requireRole } from "@/server/identity";

export async function protectedPage(path: string, allowed?: AppRole[]) {
  try {
    const identity = await requireIdentity(await pageSupabase());
    if (allowed) requireRole(identity.roles, allowed);
    return { kind: "authenticated" as const, ...identity };
  } catch (error) {
    if (error instanceof AppError && error.status === 401)
      redirect(`/login?next=${encodeURIComponent(path)}`);
    return {
      kind:
        error instanceof AppError && error.status === 403
          ? ("forbidden" as const)
          : ("unavailable" as const),
    };
  }
}
