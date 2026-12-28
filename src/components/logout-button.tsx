"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { mutate } from "@/lib/client-api";
export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function logout() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await mutate("/api/v1/auth/sign-out", {});
      router.replace("/login?message=signed_out");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "로그아웃하지 못했습니다.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div>
      <button
        type="button"
        className="button button-outline"
        onClick={logout}
        disabled={pending}
      >
        <LogOut size={14} aria-hidden="true" />
        {pending ? "로그아웃 중" : "로그아웃"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
