"use client";
import { useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import {
  adminAccountsSchema,
  roleSnapshotSchema,
  type AdminAccount,
  type AppRole,
} from "@/lib/contracts";
import { mutate } from "@/lib/client-api";

const labels: Record<AppRole, string> = {
  reviewer: "검수자",
  admin: "관리자",
  super_admin: "최고 관리자",
};
export function AdminUsers({
  initialItems,
  initialCursor,
  currentUserId,
}: {
  initialItems: AdminAccount[];
  initialCursor: string | null;
  currentUserId: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [selected, setSelected] = useState<AdminAccount | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  async function refreshList() {
    if (pending || refreshing || loadingMore) return;
    setRefreshing(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/admin/users", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("최신 목록을 불러오지 못했습니다.");
      const result = adminAccountsSchema.parse((await response.json()).data);
      setItems(result.items);
      setCursor(result.nextCursor);
      setSelected(null);
      setRoles([]);
      setReason("");
      setMessage("최신 목록을 불러왔습니다. 관리할 계정을 다시 선택해 주세요.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "목록을 새로고침하지 못했습니다.",
      );
    } finally {
      setRefreshing(false);
    }
  }
  function choose(item: AdminAccount) {
    setSelected(item);
    setRoles(item.roles);
    setReason("");
    setError("");
    setMessage("");
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || pending) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const snapshot = roleSnapshotSchema.parse(
        await mutate(
          `/api/v1/admin/users/${selected.userId}/roles`,
          { roles, expectedRevision: selected.revision, reason },
          "PATCH",
          { "If-Match": `"${selected.revision}"` },
        ),
      );
      const updated = {
        ...selected,
        roles: snapshot.roles,
        revision: snapshot.revision,
      };
      setItems(
        items.map((item) => (item.userId === updated.userId ? updated : item)),
      );
      setSelected(updated);
      setReason("");
      setMessage("권한을 변경하고 감사 이력을 저장했습니다.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "변경하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }
  async function reloadSelected() {
    if (!selected) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/admin/users/${selected.userId}/roles`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("최신 정보를 불러오지 못했습니다.");
      const snapshot = roleSnapshotSchema.parse((await response.json()).data);
      const updated = {
        ...selected,
        roles: snapshot.roles,
        revision: snapshot.revision,
      };
      setSelected(updated);
      setRoles(updated.roles);
      setItems(
        items.map((item) => (item.userId === updated.userId ? updated : item)),
      );
      setMessage("최신 정보를 불러왔습니다. 역할과 사유를 다시 확인해 주세요.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "조회하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }
  async function more() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/admin/users?cursor=${cursor}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("다음 페이지를 불러오지 못했습니다.");
      const result = adminAccountsSchema.parse((await response.json()).data);
      setItems([
        ...items,
        ...result.items.filter(
          (r) => !items.some((x) => x.userId === r.userId),
        ),
      ]);
      setCursor(result.nextCursor);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "조회하지 못했습니다.");
    } finally {
      setLoadingMore(false);
    }
  }
  return (
    <div className="admin-grid">
      <section className="panel">
        <div className="panel-title-row">
          <h2>계정 목록</h2>
          <button
            className="button button-outline"
            type="button"
            onClick={refreshList}
            disabled={pending || refreshing || loadingMore}
          >
            <RefreshCw size={14} aria-hidden="true" />
            새로고침
          </button>
        </div>
        <p>개인 프로필과 이메일을 제외한 최소 계정 정보만 표시합니다.</p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">계정 ID</th>
                <th scope="col">인증</th>
                <th scope="col">운영 역할</th>
                <th scope="col">작업</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.userId}
                  className={
                    selected?.userId === item.userId
                      ? "selected-row"
                      : undefined
                  }
                >
                  <td>
                    <span className="account-id">
                      {item.userId.slice(0, 8)}…
                    </span>
                    {item.userId === currentUserId && (
                      <span className="badge">내 계정</span>
                    )}
                  </td>
                  <td>{item.emailConfirmed ? "완료" : "대기"}</td>
                  <td>
                    {item.roles.length
                      ? item.roles.map((role) => (
                          <span className="badge" key={role}>
                            {labels[role]}
                          </span>
                        ))
                      : "일반 사용자"}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="button button-outline"
                      aria-label={`${item.userId} 역할 관리`}
                      onClick={() => choose(item)}
                      disabled={pending}
                    >
                      역할 관리
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!items.length && (
          <div className="empty-state">등록된 계정이 없습니다.</div>
        )}
        {cursor && (
          <button
            className="button button-outline"
            type="button"
            onClick={more}
            disabled={loadingMore}
          >
            {loadingMore ? "불러오는 중" : "더 보기"}
          </button>
        )}
      </section>
      <section className="panel role-editor" aria-labelledby="role-title">
        <h2 id="role-title">
          <ShieldCheck size={18} aria-hidden="true" /> 역할 변경
        </h2>
        {!selected ? (
          <p>목록에서 계정을 선택하세요.</p>
        ) : (
          <form onSubmit={save} aria-busy={pending}>
            <p className="account-id">{selected.userId}</p>
            <p>
              버전 {selected.revision} · 선택한 계정의 운영 역할만 변경합니다.
            </p>
            {selected.userId === currentUserId && (
              <div className="notice notice-warning" role="status">
                본인의 운영 역할은 이 화면에서 변경할 수 없습니다.
              </div>
            )}
            <fieldset
              disabled={pending || selected.userId === currentUserId}
              className="role-fieldset"
            >
              <legend>운영 역할 선택</legend>
              <div className="checkboxes">
                {(Object.keys(labels) as AppRole[]).map((role) => (
                  <label className="checkbox-label" key={role}>
                    <input
                      type="checkbox"
                      checked={roles.includes(role)}
                      onChange={(event) =>
                        setRoles(
                          event.target.checked
                            ? [...roles, role]
                            : roles.filter((r) => r !== role),
                        )
                      }
                    />
                    {labels[role]}
                  </label>
                ))}
              </div>
              <p className="field-help">
                선택한 역할이 없으면 일반 사용자 권한을 유지합니다.
              </p>
              <div className="field">
                <label htmlFor="change-reason">변경 사유</label>
                <textarea
                  id="change-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  minLength={5}
                  maxLength={500}
                  rows={3}
                  placeholder="변경 사유를 5자 이상 입력해 주세요"
                />
              </div>
              <button
                className="button button-primary button-full"
                type="submit"
              >
                {pending ? "저장 중" : "역할 변경 저장"}
              </button>
            </fieldset>
            <button
              className="button button-outline button-full"
              type="button"
              onClick={reloadSelected}
              disabled={pending}
            >
              선택 계정 최신 정보 확인
            </button>
          </form>
        )}
        {error && (
          <div className="notice notice-error" role="alert">
            {error}
          </div>
        )}
        {message && (
          <div className="notice notice-success" role="status">
            {message}
          </div>
        )}
      </section>
    </div>
  );
}
