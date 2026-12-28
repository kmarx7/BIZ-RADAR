"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="error-boundary">
      <span className="eyebrow">PLEASE TRY AGAIN</span>
      <h1>화면을 불러오지 못했습니다.</h1>
      <p>연결을 확인하고 다시 시도해 주세요.</p>
      <button className="button button-primary" onClick={reset}>
        다시 시도
      </button>
    </main>
  );
}
