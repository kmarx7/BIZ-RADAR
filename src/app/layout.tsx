import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "BIZ RADAR — 다음 기회를 발견하다",
    template: "%s | BIZ RADAR",
  },
  description: "당신의 사업을 위한 기회 탐색과 준비의 시작.",
  robots: { index: false, follow: false },
};
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await headers(); // Request-specific CSP nonce; never statically cache auth HTML.
  return (
    <html lang="ko">
      <body>
        <a className="skip-link" href="#main">
          본문으로 바로가기
        </a>
        {children}
      </body>
    </html>
  );
}
