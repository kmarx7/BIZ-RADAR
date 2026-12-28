# 03 · DB 논리 모델 / 데이터 사전

2026-12-28 WP-000 보완안(미승인): 기존33개는 원안 목록이다. [Phase 0 설계 검토](16_PHASE0_DESIGN_REVIEW.md)의 source_rows/source_row_links/program_annual_facts/program_organization_roles/budget_allocations/outbox_events 추가6개 및 FK·RLS 제약을 **승인 후보**로 제안한다(총39개 후보). 무모집 사업 예산·병합행 공유금액·기관 역할을 잃지 않는 목적이다. 실제 SQL은 생성하지 않았다.

33개 논리 테이블(이전 PRD). PostgreSQL, UUID PK, created_at timestamptz, mutable rows updated_at/version(optimistic locking). 공고·원본·버전 데이터와 개인 데이터 분리. 타입은 설계 제안이며 Phase 0에서 SQL 계약 승인 후 마이그레이션.

```mermaid
erDiagram
  PROFILES ||--o{ PROJECTS : owns
  PROFILES ||--o{ FOUNDER_PROFILES : manages
  PROFILES ||--o{ BUSINESSES : manages
  PROJECTS ||--o{ PROJECT_MEMBERS : includes
  PROJECTS ||--o{ PROJECT_VERSIONS : versions
  BUSINESSES o|--o{ PROJECTS : operates
  FOUNDER_PROFILES o|--o{ PROJECTS : represents
  ORGANIZATIONS ||--o{ PROGRAMS : administers
  PROGRAMS ||--o{ ANNOUNCEMENTS : contains
  ANNOUNCEMENTS ||--o{ ANNOUNCEMENT_VERSIONS : versions
  ANNOUNCEMENT_VERSIONS ||--o{ ELIGIBILITY_RULES : defines
  ANNOUNCEMENT_VERSIONS ||--o{ OFFICIAL_EVENTS : schedules
  ANNOUNCEMENT_VERSIONS ||--o{ DOCUMENT_REQUIREMENTS : requires
  ANNOUNCEMENT_VERSIONS ||--o{ SOURCE_EVIDENCE : cites
  DATA_SOURCES ||--o{ SOURCE_DOCUMENTS : provides
  SOURCE_DOCUMENTS ||--o{ SOURCE_EVIDENCE : locates
  PROJECTS ||--o{ BOOKMARKS : saves
  ANNOUNCEMENTS ||--o{ BOOKMARKS : referenced
  PROJECTS ||--o{ APPLICATIONS : tracks
  ANNOUNCEMENTS ||--o{ APPLICATIONS : targets
  APPLICATIONS ||--o{ CHECKLIST_ITEMS : prepares
  APPLICATIONS ||--o{ APPLICATION_HISTORY : tracks
  PROJECTS ||--o{ PERSONAL_EVENTS : schedules
  PROJECTS ||--o{ ELIGIBILITY_RESULTS : evaluates
  PROJECTS ||--o{ RECOMMENDATIONS : receives
  ANNOUNCEMENT_VERSIONS ||--o{ RECOMMENDATIONS : evaluates
  APPLICATIONS o|--o{ FUNDING_HISTORY : awarded
  FUNDING_HISTORY ||--o{ EXPENSES : spends
```

## 필드 사전
표의 id는 UUID PK(별도 표기 제외); FK는 UUID. ?=nullable; text와 enum 후보는 명시된 상태로 CHECK; 모든 개인 소유 데이터는 RLS, project FK는 project role 확인. Raw evidence 요구사항 필드는 JSONB 구조 검증 또는 정규화.

| 테이블 | 필수 필드 / 추가 타입 | 키·제약·권한 / 단계 |
|---|---|---|
| profiles | id FK auth.users, display_name text?, locale text, timezone text | 본인 P0 |
| founder_profiles | owner_id, date_of_birth date?, residence_region text?, founder_status text?, history jsonb? | 본인 P0; 민감정보 최소 |
| businesses | owner_id, legal_type text?, established_on date?, region text?, industry_codes text[]?, business_history jsonb? | 본인 P0; 사업자번호 기본 미수집 |
| user_roles | user_id, role text, granted_by?, granted_at | UNIQUE(user_id,role), super-admin만 부여 P0 |
| projects | owner_id, founder_profile_id?, business_id?, name text, description text?, industry_tags text[], business_stage text?, support_needs jsonb?, status text | active/archived, owner/member P0 |
| project_members | project_id, user_id, role text | UQ(project,user), owner/editor/viewer P0 기본, 팀 초대 P3 |
| project_versions | project_id, revision int, snapshot jsonb | UQ(project,revision), private P0 |
| organizations | name text, org_kind text, region? text, parent_id? | 기관 ID 정규화; 공개 P0 |
| programs | program_code text, name text, organization_id?, category text, description text?, fiscal_year smallint | UQ(program_code), stable business identity 승인 필요 P0 |
| announcements | program_id, fiscal_year smallint, external_id text?, announcement_number text?, title text, publication_status enum, current_version_id?, official_url text? | 외부 ID 기관/출처 범위 unique; 공고 미발표 레코드와 모집 미진행 사업 분리 P0 |
| announcement_versions | announcement_id, version_number int, source_document_id, support_description text?, eligibility_summary text?, total_budget_krw bigint?, recruitment_budget_krw bigint?, grant_min_krw bigint?, grant_max_krw bigint?, matching_fund_ratio numeric?, budget_kind enum, rules_complete bool default false, review_status enum, verified_at timestamptz?, content_hash text, source_scope enum | UQ(announcement,version), current_version는 동일 announcement만, verified immutable P0 |
| eligibility_rules | announcement_version_id, expression jsonb, required bool, rule_version int, evidence_id?, verification enum, reference_date date?, reference_date_type enum | 규칙 AST 검증; 미확인 차단 P0 |
| document_requirements | announcement_version_id, title text, required bool?, evidence_id?, template_url?, verification enum | null=미확정, 필수 여부 검증 P0 |
| data_sources | name text, official_url?, source_type enum, source_key text | UQ source_key P0 |
| source_documents | data_source_id, hash text, original_name text, storage_path?, source_url?, retrieved_at, source_kind enum | UQ(source,hash) P0 |
| source_evidence | document_id, announcement_version_id?, field_key text, locator jsonb, quote text?, raw_value text?, normalized_value jsonb?, confidence enum | page/sheet+cell/URL anchor, 필드 단위 P0 |
| official_events | announcement_version_id, event_type enum, precision enum, status enum, planned_months jsonb?, start_date date?, end_date date?, start_at timestamptz?, end_at timestamptz?, timezone text, evidence_id, recurrence_raw text? | 07 참조 P0 |
| personal_events | project_id, owner_id, title text, linked_announcement_id?, start_date?/end_date?, start_at?/end_at?, precision enum, task_status enum | 개인 일정만 CRUD P0 |
| bookmarks | project_id, announcement_id, note text? | UQ(project,announcement) P0 |
| applications | project_id, announcement_id, applied_version_id, status enum, assigned_to?, submitted_at?, notes?, row_version int | UQ(project,announcement), 승인 전제; 상태 전이 P0 |
| application_history | application_id, old_status?, new_status, actor_id, reason?, changed_at | append-only P0 |
| checklist_items | application_id, requirement_id?, label text, required bool?, done bool, notes?, completed_at? | requirement_id 가 동일 공고 버전인지 확인 P0 |
| documents | project_id, application_id?, owner_id, storage_key text, name text, mime text, bytes bigint, scan_status enum | private bucket, project membership P0 |
| eligibility_results | project_id, announcement_version_id, project_version_id, rule_version int, result enum, evaluations jsonb, evaluated_at, stale bool | 입력 스냅샷/해시, 재진단 P0 |
| recommendations | project_id, project_version_id, announcement_version_id, ai_run_id, eligibility_result_id, scores jsonb, total_score numeric?, evidence_ids uuid[], stale bool | 점수 0..100, 검증 근거 P1 |
| ai_runs | project_id?, actor_id, prompt_version text, model_version text, input_hash text, status enum, error_code?, tokens?, started_at?, finished_at? | 입력 최소·캐시 키 P1 |
| funding_history | project_id, application_id?, program_label text, business_year smallint?, award_krw bigint?, agreement_start date?, agreement_end date?, source_evidence_id?, verification enum | P0 수혜이력, P2 사업비 |
| expenses | funding_history_id, category text, amount_krw bigint, incurred_on date, evidence_document_id?, status enum | 금액 양수, 소유권 확인 P2 |
| notifications | user_id, project_id?, event_id?, kind enum, due_at timestamptz?, dedupe_key text, status enum, read_at?, sent_at? | UQ(user,dedupe_key) P1 |
| notification_preferences | user_id, channel enum, enabled bool, lead_days int[], timezone text | UQ(user,channel) P1 |
| ingestion_jobs | source_id, input_hash text, status enum, counts jsonb?, error_summary?, started_at?, completed_at? | 작업 재시도; UQ(source,input hash/version) P0 파일/P1 자동 |
| review_queue | announcement_version_id?, source_document_id, field_key?, issue_code text, state enum, reviewer_id?, resolution?, reviewed_at? | 역할 제한 P0 |
| audit_logs | actor_id?, action text, entity_type text, entity_id?, before_hash?, after_hash?, reason?, request_id text, occurred_at | append-only 운영 메타 P0 |

## 핵심 제약
- program/announcement 상이한 개념. 통합공고 행은 provisional identity, 검증 전 실제 개별 공고를 발행하지 않음. 사업만 있는 무모집 행은 공고를 억지 생성하지 않는다.
- 공고 버전 검수: draft→review_pending→approved→published / rejected. 현재 published 포인터 갱신과 버전 승인/감사 로그를 한 트랜잭션. old version 불변. 취소·비공개는 최신 상태와 감사 이력. publication 상태와 접수 상태 분리.
- BIGINT 원화/NUMERIC 0..1 비율; unknown NULL, budget_kind unknown/not_applicable/zero/amount/non_budget 구분, field evidence로 원문 보존. 개별지원 min≤max; 음수 금지. NULL을 임의 0으로 변환 금지.
- 일정은 precision별 상호 배타적 값: month planned_months만(YYYY-MM); date start/end, 시간 NULL; datetime start_at/end_at (KST 표시); rolling/unknown 날짜 없음. 역전 방지; 일부 경계만 있는 경우 개별 이벤트로 기록.
- 공식 날짜 및 자격 근거는 공고 버전 일치; applications.applied_version_id 동일 announcement, source_evidence 원문 위치 일치. 프로젝트가 다른 소유자의 founder/business 연결 금지.
- 검색 indexes: announcements fiscal_year/status/program_id; versions title/support text 검색 전략(한국어 검색 방식 Phase 0 검증); official_events 날짜/월; bookmarks, applications project_id; project_members user_id. 필터 컬럼 인덱스와 EXPLAIN 검증. pgvector P1.
- 사용자 삭제는 12번 정책; 감사 및 공공 공고 출처 보존, 개인 자료 최소화. 사용자 DB와 공고 운영 데이터를 별도 접근 정책으로 유지.


## WP-101 로컬 구현 상태 · 2026-12-29

사용자는 AUTH-001~005/ADM-002의 로컬 개발만 조건부 승인했다. 구현 계약·실행·권한 경계는 [WP-101 명세](19_WP101_LOCAL_AUTH.md), 실제 검사와 미실행은 [검증 보고서](../qa/wp101_report.md)를 따른다. 이 기록은 전체 제품·미해결 ADR·게시 데이터·운영 배포 승인이 아니다. 로컬 Auth/SQL/RLS 실행은 별도 실행기 승인 대기다. 전체 설계의 테이블·화면·미구현 API는 구현 완료로 간주하지 않는다.
