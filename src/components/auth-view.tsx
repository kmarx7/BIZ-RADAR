import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  FileCheck2,
  ShieldCheck,
  ScanLine,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { AuthForm, type AuthMode } from "@/components/auth-form";
import { isAuthConfigured } from "@/lib/local-config";
import { safeNext } from "@/lib/contracts";

export type Search = Promise<Record<string, string | string[] | undefined>>;
const copy = {
  login: {
    eyebrow: "WELCOME BACK",
    title: "다음 기회에, 한 걸음 더.",
    description: "로그인하고 나만의 워크스페이스로 이동하세요.",
    foot: "아직 계정이 없으신가요?",
    link: "/signup",
    label: "회원가입",
  },
  signup: {
    eyebrow: "CREATE YOUR WORKSPACE",
    title: "가능성을 발견하는 시작.",
    description: "이메일로 나만의 워크스페이스를 만드세요.",
    foot: "이미 계정이 있으신가요?",
    link: "/login",
    label: "로그인",
  },
  forgot: {
    eyebrow: "ACCOUNT RECOVERY",
    title: "다시 이어갈 수 있도록.",
    description: "가입한 이메일로 비밀번호 재설정 링크를 보내드립니다.",
    foot: "비밀번호가 기억나셨나요?",
    link: "/login",
    label: "로그인으로 돌아가기",
  },
  reset: {
    eyebrow: "A FRESH START",
    title: "새 비밀번호를 설정하세요.",
    description: "계정을 안전하게 지킬 새 비밀번호를 입력해 주세요.",
    foot: "다른 계정으로 접속하시나요?",
    link: "/login",
    label: "로그인",
  },
};

export async function AuthView({
  mode,
  searchParams,
}: {
  mode: AuthMode;
  searchParams: Search;
}) {
  const params = await searchParams;
  const text = copy[mode];
  const message =
    params.message === "password_updated"
      ? "비밀번호를 변경했습니다. 새 비밀번호로 로그인해 주세요."
      : params.message === "signed_out"
        ? "안전하게 로그아웃했습니다."
        : undefined;
  const error =
    params.error === "link_expired"
      ? "인증 링크가 만료되었거나 이미 사용되었습니다. 새 메일을 요청해 주세요."
      : undefined;
  const next = safeNext(
    typeof params.next === "string" ? params.next : undefined,
  );
  return (
    <main id="main" className="auth-layout">
      <aside className="auth-story">
        <Brand inverse />
        <div className="story-content">
          <span className="story-eyebrow">
            <span className="live-dot" />
            OPPORTUNITY INTELLIGENCE
          </span>
          <h2>
            흩어진 기회를,
            <br />
            당신의 다음 계획으로.
          </h2>
          <p>
            탐색부터 준비까지.
            <br />
            사업의 다음 단계를 차분하게 연결합니다.
          </p>
          <div className="radar-card" aria-hidden="true">
            <div className="radar-orbit orbit-one" />
            <div className="radar-orbit orbit-two" />
            <div className="radar-orbit orbit-three" />
            <ScanLine className="radar-center" size={36} />
            <span className="radar-point point-one" />
            <span className="radar-point point-two" />
            <span className="radar-point point-three" />
            <span className="radar-coordinate">YOUR NEXT CHAPTER</span>
          </div>
          <div className="story-features">
            <span>
              <CalendarDays size={17} aria-hidden="true" />
              기회를 계획으로
            </span>
            <span>
              <FileCheck2 size={17} aria-hidden="true" />
              준비를 실행으로
            </span>
          </div>
        </div>
        <div className="story-footer">
          BIZ RADAR<span>DISCOVER · PLAN · GROW</span>
        </div>
      </aside>
      <section className="auth-main" aria-labelledby="auth-title">
        <div className="auth-top">
          <Link href="/" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            시작 화면
          </Link>
          <span className="secure-label">
            <ShieldCheck size={15} aria-hidden="true" />
            안전한 계정 접속
          </span>
        </div>
        <div className="auth-content">
          <span className="eyebrow">{text.eyebrow}</span>
          <h1 id="auth-title">{text.title}</h1>
          <p className="page-description">{text.description}</p>
          <AuthForm
            mode={mode}
            available={isAuthConfigured()}
            next={next}
            initialMessage={message}
            initialError={error}
          />
          <p className="auth-switch">
            {text.foot}
            <Link href={text.link}>
              {text.label}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </p>
        </div>
        <p className="auth-bottom">당신의 가능성이 다음 기회를 만나는 곳.</p>
      </section>
    </main>
  );
}
