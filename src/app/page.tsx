import Link from "next/link";
import { ArrowRight, ArrowUpRight, Radar, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/brand";

export default function Home() {
  return (
    <div className="home">
      <header className="home-header">
        <Brand />
        <nav aria-label="시작 메뉴">
          <Link href="/login">로그인</Link>
          <Link href="/signup" className="button button-dark">
            시작하기
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </nav>
      </header>
      <main id="main" className="home-main">
        <div className="home-copy">
          <span className="eyebrow">A CLEARER PATH FOR YOUR BUSINESS</span>
          <h1>
            다음 기회는,
            <br />
            <span>준비된 당신 곁에.</span>
          </h1>
          <p>
            흩어진 지원 정보를 계획으로 연결하는 곳.
            <br />
            나만의 워크스페이스에서 다음 단계를 준비하세요.
          </p>
          <div className="home-actions">
            <Link className="button button-primary" href="/signup">
              나의 워크스페이스 만들기
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className="text-link" href="/login">
              이미 계정이 있어요
            </Link>
          </div>
          <span className="home-trust">
            <ShieldCheck size={16} aria-hidden="true" />
            개인 정보는 내 계정의 접근 권한으로 보호합니다.
          </span>
        </div>
        <div className="home-visual" aria-hidden="true">
          <div className="home-visual-label">
            <span className="live-dot" />
            BIZ RADAR / WORKSPACE
          </div>
          <div className="home-radar">
            <div className="radar-orbit orbit-one" />
            <div className="radar-orbit orbit-two" />
            <div className="radar-orbit orbit-three" />
            <Radar size={58} />
            <span className="radar-point point-one" />
            <span className="radar-point point-two" />
          </div>
          <div className="home-visual-footer">
            <span>DISCOVER</span>
            <span>PLAN</span>
            <span>GROW</span>
          </div>
        </div>
      </main>
      <footer className="home-footer">
        <span>© BIZ RADAR</span>
        <span>기회의 발견에서, 성장의 다음 장까지.</span>
      </footer>
    </div>
  );
}
