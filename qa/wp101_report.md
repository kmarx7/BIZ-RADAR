# WP-101 로컬 인증·권한 개발 보고

2026-12-29 · AUTH-001~005 / ADM-002 · 브랜치 `feat/auth-foundation`

**상태: 코드 구현 및 독립 검증 완료, 실제 Auth/DB/RLS 검증 차단으로 WP-101 완료 판정 보류.** 사용자 조건부 승인에 따라 로컬 작업만 수행했다. WP-102 착수·기본 브랜치 병합·외부 배포는 하지 않았다.

## 실제 구현

- Next.js/React/TypeScript strict 프로젝트, pnpm 잠금 및 로컬 도구, 환경 샘플·보호된 환경 검증·테스트 명령을 구성했다. 기존 Node를 사용하며 글로벌 시스템 도구를 설치하지 않았다.
- 회원가입·이메일 확인·로그인·로그아웃·비밀번호 복구/변경의 화면과 서버 API를 작성했다. 실제 Supabase SDK를 사용하며 공급자가 없으면 준비 상태/오류를 표시한다. 실제 성공을 확인하지 않은 인증을 성공 처리하지 않는다.
- 본인 프로필, reviewer/admin/super-admin 역할, 최소 계정목록과 역할 편집, 보호 경로·서버 권한 검사를 작성했다. 브라우저가 보낸 역할이나 signup metadata로 권한을 부여하지 않는다.
- 세 테이블 migration과 본인 전용 RLS, 직접 역할 쓰기 차단, super-admin의 타인 역할 변경 RPC, revision 경합·자기변경 거부·감사로그 원자 기록을 작성했다. **SQL 실행·실제 정책 동작은 아직 미검증이다.**
- 요청 Origin/CSRF, strict Zod, 쿠키 HttpOnly, 복구 세션 결합·만료, 안전한 redirect, private/no-store, 요청별 CSP nonce를 적용했다. 로컬 HTTP 전용으로 원격 배포 설정이 아니다.
- 원본 시안의 navy/blue 계열을 바탕으로 토큰·공통 컴포넌트·모바일 인증 화면·키보드/오류/오프라인/처리중 상태를 적용했다. 공고 탐색·게시·달력·개인 문서 기능은 이번 범위에 넣지 않았다.

## 변경 파일과 계약

실행 구성 `package.json`, `pnpm-lock.yaml`, `next.config.ts`, `tsconfig.json`, ESLint/Vitest/Playwright 설정과 `.env.example`. UI는 `src/app`, `src/components`, 계약은 `src/lib`, 인증·권한은 `src/server`, 경로 검증은 `src/proxy.ts`다. DB는 `supabase/migrations/20261229000100_auth_foundation.sql`과 로컬 설정, migration/합성 fixture 실행기는 `scripts`, 검증은 `tests`다.

[12개 실제 API 계약](../planning/wp101.openapi.json), [화면 추적](../planning/screen_traceability.json), [승인/작업 상태](../planning/work_packages.json), [의사결정 기록](../docs/15_DECISIONS.md)을 동기화했다. 전체97개 원안 API·33논리테이블·36화면은 전체 구현 완료가 아니다. API 오류는400/401/403/404/409/413/429/503 등으로 분리한다.

## 실행 방법

기존 의존성이 준비된 현재 폴더에서는 `sh scripts/pnpm.sh dev`로 실행하고 `http://127.0.0.1:3000`을 연다. 로그인/가입/복구 화면은 볼 수 있으나 실제 인증 서비스는 준비 전이다. 새 체크아웃 설치 및 DB 실행 순서는 [실행 문서](../docs/19_WP101_LOCAL_AUTH.md)를 따른다.

현재 머신에는 Docker/PostgreSQL 실행환경이 없다. 공식 Supabase native 실행은 실험 기능이므로 프로젝트 내부 `.cache`에만 서비스 바이너리·DB를 준비하는 방식에 대한 사용자 답변을 기다린다. [실행기 승인 상태](../planning/wp101_environment.json)는 approved=false이며 서비스를 기동하지 않았다. 원격 프로젝트·메일 서비스·비용 발생 연동은 생성하지 않았다.

승인 후 db:start → db:migrate → db:fixtures → dev → 실제 통합/Auth E2E 순서로 수행하고 오류를 수정해야 한다. `.env.local`, 로컬 키, 합성 비밀번호·메일·DB는 Git에서 제외한다. 실제 대표자/사용자 개인정보는 생성하지 않았다.

## 실제 검사 결과

| 검사 | 결과 | 범위·한계 |
|---|---|---|
| typecheck | PASS | TypeScript strict 검사 |
| lint | PASS | ESLint10/TS/Next 규칙 |
| unit | PASS 29/29 | 입력·역할 위조·redirect·로컬 환경·CSRF 경계 |
| production build | PASS | Next 빌드 및 경로 생성, 실제 서비스 접속 검증과 구분 |
| E2E | PASS 9 / SKIPPED 3 | 360/390/768/1440 화면, axe, 키보드, CSRF/Origin·잘못된 callback·CSP/no-store; 실제 인증3개는 미실행 |
| test:integration | NOT_RUN, exit2 | 환경/fixture preflight에서 종료, 실제 Auth/SQL/RLS 단언 실행0 |
| data hold | PASS | 데이터8개 SHA-256 불변, 검수/게시 해제 없음 |
| production dependency audit | PASS 0 | 검사 시점 npm audit --omit=dev, 전체 공급망 안전 보증이 아님 |
| package/links/contract | PASS | 원본4개·29문서/183링크·12 WP DAG·12 operation 참조 일치 |

세부 실행 요약은 [검증 증거](evidence/wp101/verification.json), [의존성](evidence/wp101/dependency_versions.json), [audit](evidence/wp101/dependency_audit.json)에 저장한다. 로컬 pnpm으로 타입·린트·단위 검사했으며 빌드/E2E/통합/데이터는 동일 package script를 npm으로 실행했다. 동결 pnpm lock 검사는 offline으로 별도 수행했다. 실패·건너뜀·미실행을 전체 PASS로 합산하지 않는다.

프로덕션 서버3001에서 로그인 화면의 nonce script13개와 비밀번호 표시 버튼의 실제 hydration을 확인했다. 이는 실제 Auth 접속 검증을 대신하지 않는다.

화면 증거: [데스크톱](evidence/wp101/login-1440.png), [모바일](evidence/wp101/login-390.png). axe 범위는 인증3화면이며 전체 화면 스크린리더 수동 인증을 뜻하지 않는다. 오류 복구·권한 변경 성공·메일 확인·일회성 복구의 실제 provider 검증은 런타임 이후에 완료해야 한다.

## 데이터 보존과 미해결

[시작 기준](evidence/wp101/baseline.json)의 원본4개 및 데이터8개 해시를 유지한다. 사업/공고 후보는 publishable=false, 검수 대기, rulesComplete=false이며 open 이슈를 해결로 바꾸지 않았다. 공식521/503/511, 후보522/508의 의미 차이를 정정·병합·강제 게시하지 않았다. 앱/seed에는 해당 자료를 import하지 않았다.

남은 WP-101 수락 조건은 실제 로컬 Auth·메일 확인/복구·사용자 A/B 격리·관리자 개인정보 차단·권한 변경 트랜잭션·audit 불변·경합·RLS 검증이다. 이는 작성한 코드의 타입/빌드 결과로 대체할 수 없다. 실험 실행기가 작동하지 않으면 대체 로컬 환경을 사용자와 결정한다. 실제 계정 삭제/보관, 운영 메일·HTTPS·도메인·원격 CI는 후속 승인 범위다.

## 다음 작업과 롤백

WP-101은 실행기 승인 후 남은 검증과 오류 수정을 마치고 다시 완료 검토를 요청한다. 이후 사용자 승인이 있어야 [WP-102 공고 검수·게시 계획](../docs/20_WP102_PREPARATION.md)을 시작한다. 현 비게시 보류 해제는 별도 승인이다.

코드는 독립 기능 브랜치에서 추적하며 기본 브랜치에 병합하지 않는다. 데이터/개인자료 reset 및 파괴적 rollback을 제공하지 않는다. migration checksum 불일치는 거부하고 적용 후 오류는 신규 forward migration으로 수정한다. 실행기 stop은 로컬 데이터를 보존한다. 외부 push는 기존 사용자 지시에 따른 기능 브랜치 백업이며 원격 서비스 연동·배포·병합 승인으로 취급하지 않는다.
