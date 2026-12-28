# Phase 0 설계 교차검토 및 보완 계약

WP-000 · 2026-12-28 · **제안 / 사용자 미승인**. 이 문서는 기존 PRD를 승인본으로 승격하지 않는다. 충돌과 대안을 명시한 보완안이며 앱·SQL 마이그레이션은 생성하지 않았다. 원본 DOCX·HTML은 변경하지 않았다.

## 조사 범위와 증거

초기 28개 파일 전체 목록/해시와 Git·테스트 상태는 [초기 목록](../qa/evidence/initial_inventory.json)에 있다. docs의 기존 Markdown 15개, planning JSON, qa Python 및 보고서, 원본 매니페스트를 모두 읽었다. PDF 131페이지 전부 텍스트 추출·행 연결, Excel 549물리행/2시트 전체 셀·병합·스타일, DOCX 201문단/43표/4삽입이미지, HTML 전체 소스와 36화면 렌더를 조사했다. PDF 13/61/82쪽의 병합 구조는 이미지로 직접 확인했다. 전 페이지 시각 검수·개별 공고 자격 검수는 완료하지 않았다.

PDF 명칭 비교는 공백·문장부호를 제거한 문자열 대조이다. 숫자/대시의 의미, 기관 귀속, 표의 열 관계와 조건의 법적 의미를 검증한 것이 아니다. 모든 레코드는 `review_pending`, `publishable=false`이며 자동 검수자는 없다.

## 사업기획서 23개 항목 → 실행 설계

| DOCX 항목 | 문서/기능 | 교차검토 결과와 조치 |
|---|---|---|
| 01 기획 배경 | 01 PRD, 14 데이터 | 521/511은 공식 집계. 실제 게시·구축 완료 건수로 사용 불가 |
| 02 비전 | 01 PRD | 발견→실행 흐름 유지, 공식 적격/선정 보장 표현 제외 |
| 03 고객 | PROF/PROJ, 03 DB | 실증 프로젝트 이름은 분야 예시. 실제 나이·지원 이력·대표자 입력 생성 금지 |
| 04 구조 | 02 아키텍처 | 모듈러 모놀리스 및 공통 데이터 모델; AI 장애와 핵심 검색 분리 |
| 05 대시보드 | DASH, U01 | DOCX에는 시안 10건, HTML 실제 배열 9건. 운영 건수와 분리 |
| 06 캘린더 | CAL, U08~11 | DOCX image2는 예시 11사업, HTML 9사업. 점선 예정월은 연속 접수기간 아님 |
| 07 상세 | PRG, U07 | 모두의 창업 4,221억원은 신규 모집 전체 예산. 개인별 금액은 NULL |
| 08 자격/AI | ELG/AI | 점수 가중치 합계 100 일치. 미확인 조건을 PASS 처리하지 않음 |
| 09 프로젝트 | PROJ, PROF | 대표자·사업자·브랜드 별도. 복수 프로젝트는 MVP, 팀 초대는 후속 |
| 10 신청 | APP, U14~15 | 시안의 임의 상태 변경 및 공통서류 준비율을 실제 계약으로 복제 금지 |
| 11 수집 | ADM/DATA | DOCX 표20 포털 우선순위 P0와 실제 Phase 1 파일 import 범위 충돌. 원격 수집은 WP-202 제안 |
| 12 시스템 | 02~04/12 | 기존 33논리테이블은 초기 목록. 아래 추가 관계/제약안 검토 필요 |
| 13 화면 | 05 UI, 추적표 | U24+A12=36 ID 일치. 화면 존재와 기능 구현은 별개 |
| 14 디자인 | 05 UI | 컬러 일치. 흰 배경 일반 본문 대비 미달 컬러는 상태 글자에 그대로 사용 금지 |
| 15 경쟁 | 사업 가설 | 기존 비교는 최신 검증 안 됨. 이번 오프라인 분석에서 시장 사실로 확정하지 않음 |
| 16 수익 | BILL | 1만명×5%×19,900=9,950,000원/월 계산 일치. 차감액 695만원은 순이익 아님 |
| 17 추진 | 10 계획 | DOCX 표33 Phase 1 2~3주, image3 약 2~6주 병행, 현 WP는 8주까지. 확정 납기 아님 |
| 18 예산 | ADR-012 | 표34 5천만원·비중 100% 산술 일치. 실제 견적·운영비 승인 아님 |
| 19 KPI | 09 테스트 | 자격 정확도95%는 검수 평가셋과 UNKNOWN 처리 정의 필요. 달성값 없음 |
| 20 위험 | 12 보안 | 원문 오류/검수/비용/개인정보 및 기능 과범위를 게이트로 통제 |
| 21 확장 | 13 후속 | 에이전트 자동 외부신청은 승인 범위 밖. 신규 연동 승인 별도 |
| 22 요약 | G0/G1 | '511건 DB화' 목표는 차이 해결 전 완료 선언 불가 |
| 23 설계문서 | docs/qa/planning | 기존 설계와 본 보완안·OpenAPI·화면 추적표 연결 |

## 데이터 모델 보완안 — ADR-015/018

기존 33개를 삭제하거나 이름을 몰래 바꾸지 않는다. **추가 6개(총39개) 후보**를 별도 승인하며, 개수가 설계 품질의 수락조건은 아니다. [ERD 원안](03_DATA_MODEL.md)에 다음 관계를 추가하는 안이다.

```mermaid
erDiagram
  SOURCE_DOCUMENTS ||--o{ SOURCE_ROWS : preserves
  SOURCE_ROWS ||--o{ SOURCE_ROW_LINKS : maps
  PROGRAMS ||--o{ PROGRAM_ANNUAL_FACTS : scopes
  PROGRAMS ||--o{ PROGRAM_ORGANIZATION_ROLES : assigns
  ANNOUNCEMENT_VERSIONS ||--o{ BUDGET_ALLOCATIONS : references
  PROGRAM_ANNUAL_FACTS ||--o{ BUDGET_ALLOCATIONS : apportions
  ANNOUNCEMENT_VERSIONS ||--o{ OUTBOX_EVENTS : publishes
```

- `source_rows`: PK UUID + UNIQUE(document_id,sheet,row_index); raw_row_key text UNIQUE(hash+sheet+row), raw_cells/merge_geometry JSONB, classification, parser_version.원문 행은 불변. 수집 파일/시트 변경 시 다른 ID; 같은 사업 stable identity와 구분.
- `source_row_links`: source_row_id FK, program_id?/announcement_version_id? FK, link_kind parent/child/target/evidence, resolution/reviewer/time nullable. 둘 중 하나 이상 FK가 있고 매핑 대상과 원본에 대한 근거 필수. 한 행→여러 공고, 여러 행→한 사업 모두 보존. 미해결은 프로그램 마스터에 import하지 않는다.
- `program_annual_facts`: program_id FK, fiscal_year smallint, source_document_id FK, budget_anchor_key, total_budget_krw bigint?, recruitment_budget_krw bigint?, 각 scope별 budget_kind/unknown_reason, source_evidence_id FK, review_status. UNIQUE(program,year,source_document,budget_anchor_key). 모집 없는 사업 예산도 보존. 연도별 사실을 사업 stable identity와 분리한다.
- `program_organization_roles`: program_id FK, organization_id FK, role authority/department/operator/host, raw_label, source_evidence_id FK, effective_year. 동일 기관에 여러 역할 가능. 소관·전문·주관 기관을 하나의 문자열로 합치지 않는다.
- `budget_allocations`: annual_fact_id FK, announcement_version_id FK, scope total/recruitment/grant, amount_krw bigint?, allocation_kind shared/unallocated/explicit, source_evidence_id. 공유 예산은 공고당 중복 합산 금지. 검수 전 shared fact의 전체금액을 자식별 개별 예산으로 표시 금지.
- `outbox_events`: id UUID, aggregate/version FK, type, dedupe_key UNIQUE, payload JSONB(개인정보 금지), state pending/processed/failed, attempts int>=0, next_attempt_at?, created_at. 게시 pointer·audit·outbox를 한 트랜잭션으로 쓴다. Phase 1 캐시 무효화에 사용, 실제 알림 발송은 후속 단계.

검증 파일의 `provisional-*` 문자열은 추적 ID이며 DB UUID가 아니다. 검수 후 별도 매핑표로 안정적인 사업/공고 UUID에 연결한다. `data/validated` 폴더명은 스키마·출처 추적을 통과했다는 뜻이며 수동 승인·게시 권한을 뜻하지 않는다. 운영 importer는 `publishable=false`/미해결 identity를 거부해야 한다.

공통 제약 후보: 공고 current_version/applied_version와 소속 announcement 일치; eligibility/rule/checklist/evidence의 버전 일치; document.application.project=문서 project; founder/business.owner=project.owner; 같은 프로젝트에 속하지 않는 assigned_to 금지. source_evidence는 공공원문과 개인증빙을 같은 공개 scope로 취급하지 않는다. 미확인 금액 NULL에는 사유 필수, 명시적 0과 비예산은 별도 kind; 원화 JSON은 JS 정밀도 손실 방지를 위해 API에서 십진수 문자열로 전송하는 안을 ADR-019로 검토한다.

33개 테이블과 추가 후보 모두 RLS deny-by-default. 개인 원문 근거는 owner/member 정책을 따라야 하며 공공 source 조회 경로에서 참조 불가. cascade 삭제가 과거 신청 버전·원문을 삭제하지 않도록 public source/version은 RESTRICT, 개인 삭제는 승인된 삭제 작업으로 처리한다.

## 권한·트랜잭션·실패 처리

| 자원 | 읽기 | 쓰기 | 거부/검증 |
|---|---|---|---|
| public program/current announcement | 공개범위 승인 시 Guest/User; 게시된 버전만 | 운영 역할 | 초안·검수큐는 공개 금지 |
| founder/business/profile | 본인 | 본인 | 멤버라는 이유로 타인 생년/이력 조회 불가 |
| project/app/checklist/event | 소유자, 허용된 member | owner/editor 업무범위 | viewer 수정·타프로젝트 FK 연결 거부 |
| private documents/storage | 프로젝트 역할+파일 허용범위+clean scan | owner/editor | admin 서비스 역할도 기본 접근권 없음 |
| history/audit | 해당 자원 권한/운영 메타 | 서버 append-only | 사용자 직접 UPDATE/DELETE 금지 |
| import/review | reviewer/admin | reviewer draft; admin approve/publish | 작성자 자기승인 예외는 미승인 |
| user_roles | super-admin | super-admin | 본인 요청 role 필드 신뢰 금지 |
| source_rows/links/facts/outbox | 운영 역할; 게시된 공공 근거만 제한 공개 | 서버 작업 | 공공/개인 scope 혼합 금지 |

각 테이블별 실제 정책 SQL은 WP-101/102에서 로컬 DB에만 작성·시험한다. `authenticated`/`anon` 세션으로 A/B, member/editor/viewer, reviewer/admin, 만료 세션을 검증한다. service_role로 성공한 조회는 RLS 통과 증거가 아니다. Storage object RLS와 API의 project authz를 둘 다 적용한다.

게시: lock announcement→If-Match 확인→approved version 귀속·필수 근거 확인→current pointer 갱신→audit/outbox→commit. 중간 실패는 전부 rollback; 재처리 outbox는 dedupe. 자격·개인화 캐시는 public cache와 분리한다. profile/founder/business/수혜이력 변경도 영향받는 project snapshot revision을 증가시켜 stale 처리한다. U01의 P0 후보 카드는 `/eligibility/evaluate` 결과를 사용하고 P1 추천 job을 몰래 호출하지 않는다.

신청 상태 원안은 `SELECTED/REJECTED→AGREED`로 오독 가능하다. 보완안: REVIEWING→PREPARING→SUBMITTED→EVALUATION→SELECTED→AGREED→ACTIVE→SETTLED; EVALUATION→REJECTED; REVIEWING/PREPARING→ABANDONED; SUBMITTED→WITHDRAWN. REJECTED/ABANDONED/WITHDRAWN/SETTLED는 종결. 정정은 허가된 별도 이력/사유 경로, 임의 다음 상태 이동 금지. 같은 상태는 멱등, stale version409·불허전이422.

업로드 제안: 서명 업로드 URL 발급→격리 storage→완료 요청(해시·실제 bytes·magic 확인)→scanner 결과→clean만 다운로드 허용. incomplete/scan_failed는 성공처럼 표시하지 않는다. 파일 허용 목록·최대 크기·URL TTL·보관 기간은 ADR-013/020 승인 전 실제 파일 업로드 출시 차단. 외부 scanner/API 개설 없음.

## API·조회 계약 보완

[OpenAPI 초안](../planning/api_contract.openapi.json)은 기존 복수 메서드 표를 개별 operation으로 분리하고 아래 누락 경로를 추가한다. 전체 데이터 응답의 상세 entity 스키마는 WP 시작 전 고정해야 하며 현재 OpenAPI의 `x-contract-status`를 따른다. 명세 파일은 서버 구현이 아니다.

- U24 탈퇴/내보내기 `DELETE /profile`, `POST /profile/exports`, `GET /profile/exports/{id}`.
- U14/15 선택 신청 상세 `GET /applications/{id}`와 공고 변경 후 명시적 checklist 갱신 `POST /applications/{id}/checklist-refresh`.
- private 파일 `POST /documents/{id}/complete`, `DELETE /documents/{id}`; 영속 실패 정리 정책.
- A02 목록 `GET /admin/users`; A08 `GET/POST /admin/rules`, `PATCH /admin/rules/{id}`.
- A09 `GET /admin/announcements/{id}/versions`; A10 `GET /admin/duplicates`, `POST /admin/duplicates/{id}/resolutions` (파괴적 자동 병합 없음).
- A06 파일 작업 `POST /admin/imports/{id}/retry`만 P0; 외부 수집 설정 API는 P1 이후 승인.
- A12 `GET /admin/analytics`와 U19 `GET /projects/{id}/eligibility-conflicts`는 P1; P0 메뉴 숨김.
- U02 Auth는 Supabase Auth 공식 SDK/server adapter를 통한 가입/메일확인/로그인/재설정/로그아웃 제안. callback allowlist, 쿠키·CSRF 계약은 WP-101 사전 조건; 실제 SDK/버전 미설치.

공통 FilterDTO는 q/fiscalYear/organizationIds/regions/types/stage/industryTags/projectId/eligibility/savedOnly/publicationStatus/eventStatus/plannedMonth/from/to/sort/cursor/limit. savedOnly/eligibility/projectId는 세션 필요; Guest 요청401, 타인 project는404. URL의 빈배열 제거·중복제거·정렬·명시적 false와 미지정 구분. 목록·통계·캘린더는 하나의 기준 `announcementIds` 집합을 먼저 산출한다. month 범위 필터로 개인 일정 데이터를 공공 조회에 섞지 않는다. 총수는 cursor/limit 제외 동일 필터, 월별 수의 합과 annual distinct는 다를 수 있다.

목록 sort는 whitelist(name,updatedAt,deadline,recruitmentBudget)+방향+id tie-break; NULL last. cursor에 정렬·필터 hash·dataset revision 포함, 다른 필터/버전 cursor는409 CURSOR_STALE 후 첫페이지 재조회. deadline 미확인=정렬 NULL. q는 plain text, 길이·limit 제한. 한국어 검색은 초기 normalized contains/pg_trgm 후보 및 실제 한글 fixture EXPLAIN 비교 후 선택; 형태소 정확도/검색 성능 달성 선언 없음.

금액은 API에서 decimal integer string|null, 비율은 문자열 decimal 0..1 제안. 통계는 shared budget anchor distinct 및 검수된 scope만 합산, `budgetVerified/unknownCount/excludedSharedCount` 병기. 원본 공식 집계는 별도 metadata이며 필터 결과를 대신하지 않는다. API 예시의 기존 숫자 표현과 충돌하므로 ADR-019 승인 필요.

## 36화면·상태·인터랙션

[화면 추적표](../planning/screen_traceability.json)에서 36개 화면마다 requirement/API/DB/test/WP/단계와 8개 공통 상태를 연결했다. 신규 화면 ID는 만들지 않았다. 상태별 CTA: loading 읽기 skeleton·변경금지, empty 필터해제/생성, error 재시도, unauthorized 로그인/접근차단, stale 구버전 표시·재진단, offline 변경금지, pending 중복제출 차단, conflict 최신 조회 후 사용자 재확인. 컴포넌트가 정상 데이터를 렌더했다는 이유로 이 상태들을 통과 처리하지 않는다.

실제 로컬 브라우저 360/390/768/1440px에서 각 36화면 render 호출 완료. U01은 360/390에서 페이지 가로 넘침 발생; 나머지 화면과 768/1440은 해당 탐지에서 없음. 이는 스크린리더/터치·focus 전체 통과를 뜻하지 않는다. 원본 시안 수정 없이 다음 갭을 등록한다.

| 이슈 | 근거 | 보완안/수락 |
|---|---|---|
| UX-01 | U15 실제 필수서류 미확정인데 0~100% | 필수목록 검수 전 UNKNOWN, T-023 |
| UX-02 | saved/checked/lanes 전역 Set/object | project+announcement 키·DB 저장; 전환 후 누출0, T-008/011/022 |
| UX-03 | U10 1~4주 번호 후 다음달 이동 | ISO 실제 월~일 7일 이동, T-015 |
| UX-04 | U02 비밀번호 input type=text | password 필드·인증오류/만료·reset 상태, T-005/032 |
| UX-05 | chart div/행 onclick, drawer role 없음 | button/link 키보드 대체, dialog focus trap/Esc 복원, T-034 |
| UX-06 | U01 모바일 가로넘침 | 자식 min-width0, 표 wrapper 등 재설계 후 viewport 회귀, T-034 |
| UX-07 | 원본 대시보드 511/조회예시9, DOCX 시안10 | 공식 집계/게시수/시안수 각각 표시, T-012 |
| UX-08 | 연도2027/filter 고정, 목록 캘린더탭은 U06 탐색 | 데이터 유효연도/URL 필터 공유·목록보기 유지, T-009/016 |
| UX-09 | 기관공고/지원기업 대상 혼재 | 신청 주체 배지·수혜대상 분리, ELG-006/T-019 |
| UX-10 | 시안에는 로그인/권한/loading/error 없음 | 모든 P0 상태를 실제 API 실패/권한으로 재현, T-033 |

색 대비 계산은 [설계 검증 결과](../qa/evidence/design_validation.json)에 기록한다. 상태 색을 장식/큰글씨/배경으로 쓰더라도 일반 크기 흰 배경 텍스트는 대비 4.5:1 확인 후 진한 텍스트 또는 대체 토큰으로 보완하는 제안이다.

## 일정·규칙·AI 보완

통합공고 `사업 공고일`은 `planned_notice`. 원문이 정확 날짜를 포함하는 2행도 접수기간/마감으로 재해석하지 않는다. `precision`(알고 있는 해상도)과 `status`(예정/확정)를 별도 체크한다. date/datetime이더라도 planned면 D-Day/ICS/충돌 경고 제외; 확정 application/deadline과 개인 일정만 대상. 26년 월 표기를 27년으로 바꾸지 않는다. 원문 `또는`, 다월, 공실조건, 상/하반기, '3월(미정)'을 유지하고 불확실 사유를 반환한다. 다월 단일공고의 막대는 월별 점선 마커이며 연속 접수기간이 아니다.

AST는 all/any는 children>=1, not는 child1, predicate는 허용 field/operator/value type만. 미검수 predicate/기준일 누락 UNKNOWN. 검수된 필수 FAIL 우선, 나머지 완전성 미확인 UNKNOWN. 통합 요약만으로 rules_complete=true 금지. 평가셋의 UNKNOWN을 정답에서 제거해 정확도를 부풀리지 않고 PASS/FAIL/UNKNOWN confusion matrix와 미확인 비율을 보고한다.

AI 점수는 서버가 검수 결과와 분리 계산; 어떤 필수 FAIL도 점수로 상쇄 불가. 미확인 차원 null/총점없음. cache에는 project snapshot+공고/규칙+model/prompt+입력hash 포함. 로그에 원문·개인정보 제외, output evidence가 동일 공고에 속하는지 검사. 실제 AI 모델/키·호출·수집 연동을 이번 단계에서 만들지 않았다.

## 미결정 토의안과 승인 영향

| 결정 | 제안/대안 | 승인 전 영향 |
|---|---|---|
| 게스트 공개 ADR-007 | 게시 공공데이터 탐색 허용 / 로그인 전용 | 공개 RLS·U01 접근 고정 전 결정 |
| 불일치 ADR-001/016 | 미해결 제외 / 통합공고 예정 초안 표시(확정기능 제외) | 데이터 출시와 KPI 표시 차이 |
| 등록 기준 ADR-018 | 원본 행은 보존, 검수된 identity만 business master | 522/511 강제매핑 금지 |
| 권한 ADR-009 | 작성·검수·승인 분리 / 감사 남기는 동일인 예외 | admin 출시 차단 |
| 개인정보 ADR-013/020 | 최소수집·계정 삭제/보관·파일 정책 수치 확정 | 실제 개인자료 업로드/탈퇴 출시 차단 |
| 정밀도 ADR-003 | 계획일과 확정 접수기간 분리 | D-Day/ICS·충돌 정확성 |
| 알림 ADR-013 | 확정 마감 opt-in / 예정월 준비참고 알림은 후속 | Phase 1 자동발송 없음 |
| 수집 ADR-008 | 수동파일 P0, 공식API 허용문서 확인 뒤 WP-202 | 최신성 보장·API 이용가능 미확인 |
| 점수 ADR-005 | 원안30/25/20/15/10, null 총점없음 | Phase 2 전 평가셋/비용 승인 |
| 예산 ADR-019 | 정수문자열+공유anchor / safe integer 제한 숫자 | API 호환성 승인 필요 |
| DB ADR-018 | 6테이블 확장 / 정규화된 evidence JSON 관계 | WP-101 migration 전 설계 고정 |
| 일정·비용 ADR-012 | WP별 실측 재산정 / 축소 MVP | 12주·5천만원 확정 금지 |

어떤 대안도 자동 accepted로 기록하지 않았다. 본 문서의 제안은 승인 전 기존 문서의 충돌을 숨기는 기준으로 사용하지 않는다. 최신 서비스 사양/라이브러리 버전/공식 API 약관·법적 보존 기준은 온라인 확인하지 않았으며, 오프라인 범위에 맞춰 확인 과제를 남겼다.
