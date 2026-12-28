import Link from "next/link";
import { LayoutDashboard, ShieldCheck, Users } from "lucide-react";
import { Brand } from "@/components/brand";
import { LogoutButton } from "@/components/logout-button";
import type { AppRole } from "@/lib/contracts";
export function WorkspaceShell({
  children,
  email,
  roles,
  active,
}: {
  children: React.ReactNode;
  email?: string;
  roles: AppRole[];
  active: "workspace" | "admin" | "users";
}) {
  const admin = roles.some((r) => r === "admin" || r === "super_admin");
  return (
    <div className="workspace">
      <aside className="workspace-sidebar">
        <Brand inverse />
        <nav aria-label="워크스페이스 메뉴">
          <span className="sidebar-label">MY WORKSPACE</span>
          <Link
            href="/workspace"
            className={active === "workspace" ? "active" : undefined}
            aria-current={active === "workspace" ? "page" : undefined}
          >
            <LayoutDashboard size={17} aria-hidden="true" />내 워크스페이스
          </Link>
          {admin && (
            <Link
              href="/admin"
              className={active === "admin" ? "active" : undefined}
              aria-current={active === "admin" ? "page" : undefined}
            >
              <ShieldCheck size={17} aria-hidden="true" />
              운영 접근 권한
            </Link>
          )}
          {roles.includes("super_admin") && (
            <Link
              href="/admin/users"
              className={active === "users" ? "active" : undefined}
              aria-current={active === "users" ? "page" : undefined}
            >
              <Users size={17} aria-hidden="true" />
              사용자 및 역할
            </Link>
          )}
        </nav>
        <div className="sidebar-footer">
          발견에서 계획으로.
          <br />
          계획에서 다음 성장으로.
        </div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-top">
          <span className="breadcrumb">
            WORKSPACE <span aria-hidden="true">/</span>{" "}
            {active === "users"
              ? "사용자 및 역할"
              : active === "admin"
                ? "운영 접근 권한"
                : "내 계정"}
          </span>
          <div className="account-actions">
            <span>{email}</span>
            <LogoutButton />
          </div>
        </header>
        <main id="main">{children}</main>
      </div>
    </div>
  );
}
