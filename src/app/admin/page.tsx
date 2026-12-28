import Link from "next/link";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { protectedPage } from "@/server/page-identity";
import { StatusPage } from "@/components/status-page";
import { WorkspaceShell } from "@/components/workspace-shell";
export const dynamic = "force-dynamic";
export const metadata = { title: "운영 접근 권한" };
export default async function Admin() {
  const identity = await protectedPage("/admin", ["admin", "super_admin"]);
  if (identity.kind !== "authenticated")
    return <StatusPage kind={identity.kind} />;
  return (
    <WorkspaceShell
      email={identity.user.email}
      roles={identity.roles}
      active="admin"
    >
      <div className="workspace-heading">
        <span className="eyebrow">ADMIN ACCESS</span>
        <h1>운영 접근 권한</h1>
        <p>계정에 부여된 운영 역할에 따라 작업 범위가 달라집니다.</p>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <ShieldCheck size={20} aria-hidden="true" />
          <h2>현재 역할: {identity.roles.join(" · ")}</h2>
        </div>
        <p>
          운영 역할은 다른 사용자의 개인 프로필이나 문서에 대한 기본 접근 권한을
          부여하지 않습니다.
        </p>
        {identity.roles.includes("super_admin") ? (
          <Link className="button button-primary" href="/admin/users">
            사용자 및 역할 관리
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        ) : (
          <p>사용자 역할의 부여와 회수는 super-admin만 수행할 수 있습니다.</p>
        )}
      </section>
    </WorkspaceShell>
  );
}
