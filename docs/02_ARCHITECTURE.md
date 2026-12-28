# 02 · 시스템 아키텍처

2026-12-28 WP-000 보완안(미승인): [Phase 0 설계 검토](16_PHASE0_DESIGN_REVIEW.md)의 source-row/stable identity 분리, outbox와 게시 트랜잭션, 개인캐시 격리, profile/수혜이력 변경 snapshot 전파를 추가 제안한다. 버전/라이선스/요금은 온라인 확인하지 않았고 승인 후 WP-101 설치 직전 공식 문서로 검증한다. 실제 API·인프라 구축은 없다.

제안: 모듈러 모놀리스, Next.js App Router + TypeScript strict, pnpm, Tailwind/shadcn, Recharts, FullCalendar, 커스텀 연간·간트, dnd-kit, TanStack Query, React Hook Form/Zod, PostgreSQL/Supabase(Auth, Storage, RLS), OpenAI/pgvector 확장, Python 오프라인 수집, Vitest/Playwright, GitHub Actions/Vercel. 외부 서비스 버전/비용/라이선스는 Phase 0 확인·ADR 승인 후 확정.

```mermaid
flowchart TD
 U[사용자 Web] --> W[Next App 및 API]
 A[관리자 Web] --> W
 W --> G[Server authz 및 Zod]
 G --> S[도메인 services]
 S --> R[repositories / RLS]
 R --> D[(Postgres)]
 G --> F[Private Storage]
 S --> J[비동기 작업]
 J --> X[AI provider Phase 2]
 P[공식 원본 및 API] --> Q[파서 및 staging]
 Q --> V[검수 큐]
 V --> D
```

- 브라우저는 공개/인증된 API만. 서버는 세션·사용자·프로젝트 권한, JSON 검증. 서비스 역할 키는 관리 작업 서버 제한; 일반 사용자 요청에서 우회하지 않음.
- DB는 게시 공고 현재 버전와 사용자 데이터를 분리. 이전 버전은 불변. 업무 DB 변경은 트랜잭션과 감사 로그. 공개 조회 캐시 키는 공고 버전/필터, 개인화 캐시 키는 사용자·프로젝트·프로필 버전.
- 파일은 전송 전 유형/크기 검증, private bucket, 제한 URL, 업로드 후 격리/검사. AI 문서는 untrusted input; 도구 실행/파일 자동 공개 금지.
- AI 작업은 큐/상태 queued/running/succeeded/failed/cancelled; 실패 재시도 제한, 실행 로그에 개인정보/원문 전체 제외. AI 장애 중 검색/규칙/캘린더 정상 동작.
- 데이터 파이프라인은 외부 원문→raw→staging→validation→review→published. 신규 또는 변경 시 stable IDs 및 hash로 idempotent, 승인 뒤 갱신.

## 향후 저장소 구조 (Phase 1 승인 후 생성)
```text
biz-radar/
  AGENTS.md  README.md  package.json  pnpm-lock.yaml  .env.example
  docs/  reference/  planning/  qa/
  src/app/(public)/  (auth)/  (workspace)/  admin/  api/v1/
  src/features/{dashboard,programs,search,calendar,eligibility,recommendations,projects,applications,checklists,documents,funding,notifications,admin}/
  src/components/{ui,layout,charts,calendar,shared}/
  src/server/{services,repositories,authorization,jobs}/
  src/lib/{supabase,openai,validation,dates,errors}/
  src/types/  src/config/
  supabase/migrations/  supabase/tests/  supabase/seed.sql
  data/{raw,staging,validated,rejected,manifests}/
  scripts/{ingestion,validation,import}/
  prompts/{extraction,recommendation,document-review}/
  tests/{unit,integration,fixtures,e2e}/
  .github/workflows/
```
UI component → feature hook → API → domain service → repository. 도메인 서비스는 UI 의존 금지. API/DB 모델을 구분하고 Zod 계약에서 타입 생성. 공식/개인 이벤트는 동일 ViewModel로 합성하되 원천 분리.

## 운영 계획 (실행 금지)
로컬/preview/staging/production 별 환경·비밀키 및 DB. CI에서 lint/typecheck/unit/integration/build/E2E; 적용 전 migration dry-run, 백업·restore 검증. 배포는 승인된 immutable revision, 장애 시 이전 배포로 롤백과 DB forward-fix 또는 승인된 restore. 기존 데이터 파괴적 변경은 백업, 영향 분석, 승인. 운영 모니터: API 실패/latency, 수집 실패, 검수 적체, AI 비용, 알림 실패. 비밀정보/개인정보 로그 금지.


## WP-101 로컬 구현 상태 · 2026-12-29

사용자는 AUTH-001~005/ADM-002의 로컬 개발만 조건부 승인했다. 구현 계약·실행·권한 경계는 [WP-101 명세](19_WP101_LOCAL_AUTH.md), 실제 검사와 미실행은 [검증 보고서](../qa/wp101_report.md)를 따른다. 이 기록은 전체 제품·미해결 ADR·게시 데이터·운영 배포 승인이 아니다. 로컬 Auth/SQL/RLS 실행은 별도 실행기 승인 대기다. 전체 설계의 테이블·화면·미구현 API는 구현 완료로 간주하지 않는다.
