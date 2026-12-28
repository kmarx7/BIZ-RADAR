import { protectedPage } from "@/server/page-identity";
import { pageSupabase } from "@/server/supabase";
import { StatusPage } from "@/components/status-page";
import { WorkspaceShell } from "@/components/workspace-shell";
import { AdminUsers } from "@/components/admin-users";
import { adminAccountsSchema } from "@/lib/contracts";
export const dynamic = "force-dynamic";
export const metadata = { title: "사용자 및 역할" };
export default async function Page() {
  const identity = await protectedPage("/admin/users", ["super_admin"]);
  if (identity.kind !== "authenticated")
    return <StatusPage kind={identity.kind} />;
  const { data, error } = await (
    await pageSupabase()
  ).rpc("admin_list_accounts", { page_limit: 25 });
  const parsed = adminAccountsSchema.safeParse(data);
  if (error || !parsed.success) return <StatusPage kind="unavailable" />;
  return (
    <WorkspaceShell
      email={identity.user.email}
      roles={identity.roles}
      active="users"
    >
      <div className="workspace-heading">
        <span className="eyebrow">ACCESS MANAGEMENT</span>
        <h1>사용자 및 역할</h1>
        <p>운영 권한을 명시적으로 부여하고, 모든 변경에 사유를 남깁니다.</p>
      </div>
      <AdminUsers
        initialItems={parsed.data.items}
        initialCursor={parsed.data.nextCursor}
        currentUserId={identity.user.id}
      />
    </WorkspaceShell>
  );
}
