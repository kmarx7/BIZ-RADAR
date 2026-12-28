import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
export function StatusPage({
  kind,
}: {
  kind: "forbidden" | "unavailable" | "not-found";
}) {
  const text =
    kind === "forbidden"
      ? {
          code: "403",
          title: "접근 권한이 필요합니다.",
          detail:
            "현재 계정으로는 이 화면을 열 수 없습니다. 계정의 권한을 확인해 주세요.",
        }
      : kind === "not-found"
        ? {
            code: "404",
            title: "페이지를 찾을 수 없습니다.",
            detail: "주소를 확인하거나 시작 화면으로 이동해 주세요.",
          }
        : {
            code: "503",
            title: "잠시 연결을 기다려 주세요.",
            detail:
              "인증 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.",
          };
  return (
    <div className="status-page">
      <header>
        <Brand />
      </header>
      <main id="main">
        <span className="status-icon">
          <ShieldAlert size={28} aria-hidden="true" />
        </span>
        <span className="eyebrow">{text.code}</span>
        <h1>{text.title}</h1>
        <p>{text.detail}</p>
        <Link href="/" className="button button-dark">
          <ArrowLeft size={16} aria-hidden="true" />
          시작 화면으로
        </Link>
      </main>
    </div>
  );
}
