import { serverSupabase } from "@/server/supabase";
import { requireIdentity } from "@/server/identity";
import { failure, success, databaseError } from "@/server/http";

export async function GET() {
  try {
    const client = await serverSupabase();
    const { user, roles } = await requireIdentity(client);
    const { data, error } = await client
      .from("profiles")
      .select("id,display_name,locale,timezone,row_version")
      .eq("id", user.id)
      .single();
    if (error) databaseError(error);
    return success({
      userId: user.id,
      email: user.email,
      emailConfirmed: !!user.email_confirmed_at,
      roles,
      profile: data,
    });
  } catch (error) {
    return failure(error);
  }
}
