import Link from "next/link";
import { Radar } from "lucide-react";

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand${inverse ? " brand-inverse" : ""}`}
      aria-label="BIZ RADAR 시작 화면"
    >
      <span className="brand-symbol">
        <Radar size={24} aria-hidden="true" />
      </span>
      <span>
        BIZ RADAR
        <span className="brand-caption">당신의 다음 기회를 발견하다</span>
      </span>
    </Link>
  );
}
