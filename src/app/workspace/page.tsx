import { BadgeCheck, CircleCheck, LockKeyhole, UserRound } from "lucide-react";
import { protectedPage } from "@/server/page-identity";
import { StatusPage } from "@/components/status-page";
import { WorkspaceShell } from "@/components/workspace-shell";
export const dynamic = "force-dynamic";
export const metadata = { title: "내 워크스페이스" };
export default async function Workspace() {
  const identity = await protectedPage("/workspace");
  if (identity.kind !== "authenticated")
    return <StatusPage kind={identity.kind} />;
  return (
    <WorkspaceShell
      email={identity.user.email}
      roles={identity.roles}
      active="workspace"
    >
      <div className="workspace-heading">
        <span className="eyebrow">YOUR WORKSPACE</span>
        <h1>반갑습니다. 다음 단계를 준비해 볼까요?</h1>
        <p>현재 로그인한 계정과 접근 권한을 확인할 수 있습니다.</p>
      </div>
      <div className="workspace-grid">
        <section className="panel">
          <div className="panel-heading">
            <UserRound size={20} aria-hidden="true" />
            <h2>내 계정</h2>
          </div>
          <dl className="key-values">
            <div>
              <dt>이메일</dt>
              <dd>{identity.user.email}</dd>
            </div>
            <div>
              <dt>인증 상태</dt>
              <dd>
                <span className="badge badge-success">
                  <BadgeCheck size={12} aria-hidden="true" />
                  이메일 인증 완료
                </span>
              </dd>
            </div>
            <div>
              <dt>계정 권한</dt>
              <dd>
                {identity.roles.length
                  ? identity.roles.join(" · ")
                  : "일반 사용자"}
              </dd>
            </div>
            <div>
              <dt>표시 시간대</dt>
              <dd>Asia/Seoul</dd>
            </div>
          </dl>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <LockKeyhole size={20} aria-hidden="true" />
            <h2>안전한 워크스페이스</h2>
          </div>
          <ul className="quiet-list">
            <li>
              <CircleCheck size={15} aria-hidden="true" />
              현재 계정의 권한을 확인한 후 접근합니다.
            </li>
            <li>
              <CircleCheck size={15} aria-hidden="true" />
              개인 문서와 지원 이력은 수집하지 않습니다.
            </li>
            <li>
              <CircleCheck size={15} aria-hidden="true" />
              미해결 공고 데이터는 비게시 상태로 보관합니다.
            </li>
          </ul>
        </section>
      </div>
      <p className="section-note">
        지원사업 탐색과 프로젝트 관리 기능은 데이터 검수 및 후속 개발 승인 후
        제공할 예정입니다.
      </p>
    </WorkspaceShell>
  );
}
