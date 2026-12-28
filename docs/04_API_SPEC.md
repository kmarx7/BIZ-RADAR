# 04 · API 계약

2026-12-28 WP-000 보완안(미승인): [OpenAPI 초안](../planning/api_contract.openapi.json)에 97개 operation을 분리했다. [Phase 0 설계 검토](16_PHASE0_DESIGN_REVIEW.md)에 누락 경로·권한·커서·금액문자열 변경 제안과 미고정 schema를 기록한다. 아래 원안의 응답 예시는 승인 전이며 entity-detail-pending은 완성 계약이 아니다. 버전검사 If-Match와 body rowVersion이 함께 있으면 불일치400, 리소스 버전충돌409 제안. DELETE204는 JSON envelope가 없다.

Base /api/v1. JSON UTF-8, ISO yyyy-mm-dd/offset datetime. 모든 응답 {data,meta:{requestId,nextCursor?,total?}}; 에러 {error:{code,message,requestId,details?}}. HTTP 400 validation, 401 unauthenticated, 403 role, 404 not found/비노출 리소스, 409 conflict/version, 422 invalid transition/검수 불완전, 429 rate-limit, 500/503 장애. 에러는 비밀·내부 SQL 노출 금지.
인증 G=공개(게시 데이터), U=인증 및 소유권, R=reviewer, A=admin, S=super-admin. 브라우저 쿠키 세션과 CSRF 방어(Phase 0 선택 확정), 멱등 키와 rowVersion/If-Match로 동시 변경 방지. 커서 pagination stable sort(id tie-break), limit 1..100(기본 30). 입력 Zod 및 서버 권한 검증. 필터 공통 model: fiscalYear, q, organizationIds, regions, types, stage, industryTags, projectId, eligibility, savedOnly, publication/eventStatus, plannedMonth, from,to, sort,cursor,limit. 필터 결합 AND, 다중 동일 필드 OR. projectId 권한 필수.

| Method / path (prefix 생략) | 권한/phase | request → response / 수락 기준 |
|---|---|---|
| GET /programs | G/P0 | fiscalYear,q,cursor → 사업 마스터, 공고 수; 공식 집계와 구분 |
| GET /announcements | G 또는 U/P0 | 공통 필터 → current published items, cursor, count |
| GET /announcements/:id | G/P0 | ID → 개요·기관·예산구분·최신버전·source·rulesComplete |
| GET /announcements/:id/versions | G/P0 | ID → 게시된 version summaries |
| GET /announcements/:id/rules | G/P0 | ID → 조건 AST 요약, evidence, 검수 상태 |
| GET /announcements/:id/documents | G/P0 | ID → 문서 requirement, 필수/미확정 |
| GET /statistics | G/U P0 | 공통 필터 → uniqueCount, month/count, category/region, budget summary, unknownCount |
| GET /calendar/events | G/U P0 | from,to, fiscalYear?, includePlanned/includeRolling, 공통필터 → planned[], confirmed[], rolling[], unknown[], personal[] |
| GET /calendar/summary | G/U P0 | 동일 필터 → month unique counts, rolling, unknown |
| POST /calendar/personal-events | U/P0 | projectId,title,precision,date/time,linkedAnnouncementId? → event 201 |
| PATCH /calendar/personal-events/:id | U/P0 | 변경필드,rowVersion → event 200 |
| DELETE /calendar/personal-events/:id | U/P0 | ID/rowVersion → 204 |
| GET /calendar/export | U/P2 | projectId,from,to → text/calendar; 확정/개인만 |
| GET/PATCH /profile | U/P0 | 본인 프로필/수정 → profile revision, stale flags |
| POST/GET/PATCH /founders[/:id] | U/P0 | 대표자 정보 CRUD, null 허용 → founder; 소유자 확인 |
| POST/GET/PATCH /businesses[/:id] | U/P0 | 사업자 등록정보 → business; 소유자 확인 |
| GET /projects | U/P0 | cursor → owned/authorized projects |
| POST /projects | U/P0 | name,description?, founderId?,businessId?,industryTags,supportNeeds → project 201 |
| GET /projects/:id | U/P0 | project & current revision |
| PATCH /projects/:id | U/P0 | patch+rowVersion → project, stale affected |
| DELETE /projects/:id | U/P0 | archive → 200, 이력 보존 |
| GET /projects/:id/bookmarks | U/P0 | page → 관심 공고 |
| POST /projects/:id/bookmarks | U/P0 | announcementId → bookmark; 중복 시 동일 반환 |
| DELETE /projects/:id/bookmarks/:announcementId | U/P0 | 삭제 → 204 |
| POST /eligibility/evaluate | U/P0 | projectId,announcementId,expectedVersionId → persisted tri-state result + evidence |
| GET /eligibility/results/:id | U/P0 | result + stale + source |
| POST /recommendations/jobs | U/P1 | projectId,filters → 202 jobId, status |
| GET /recommendations/jobs/:id | U/P1 | job status/progress/result/error |
| GET /projects/:id/recommendations | U/P1 | version-aware ranked candidates |
| POST /documents/analyze | U/P1 | documentId,projectId,targetAnnouncementId? → 202 jobId |
| GET /documents/analysis/:id | U/P1 | analysis, missingInfo, evidence |
| GET /applications | U/P0 | projectId,status,cursor → tracked apps |
| POST /applications | U/P0 | projectId,announcementId,versionId → 201 app+checklist transaction |
| PATCH /applications/:id/status | U/P0 | targetStatus,reason?,submittedAt?,rowVersion → application+history |
| GET /applications/:id/history | U/P0 | history entries |
| GET /applications/:id/checklist | U/P0 | checklist/version/requiredProgress:null or number |
| PATCH /checklist-items/:id | U/P0 | done,notes?,rowVersion → item & progress |
| POST /documents | U/P0 | upload metadata/complete two-step (signed private URL) → document |
| GET /documents/:id/download | U/P0 | 권한+scan status → short-lived link |
| GET/POST/PATCH /funding-history[/:id] | U/P0 | 수혜 이력 등록·조회/수정 → evidence/period |
| GET /admin/dashboard | A/P0 | 검수/게시/수집 상태 집계 |
| POST /admin/imports | A/P0 | approved source file metadata → 202 jobId (검수 전 게시 금지) |
| GET /admin/imports/:id | A/P0 | counts/issues/status |
| GET/POST/PATCH /admin/programs[/:id] | A/P0 | 사업마스터 조회·등록·수정 + audit |
| GET/POST/PATCH /admin/announcements[/:id] | A/P0 | 초안 또는 신규 version 작성; version conflict |
| GET /admin/reviews | R/A P0 | queue filter/cursor → review tasks |
| PATCH /admin/reviews/:id | R/A P0 | correction,evidence,rowVersion → new draft/review |
| POST /admin/reviews/:id/approve | A/P0 | versionId,reason → approved only |
| POST /admin/announcements/:id/publish | A/P0 | approvedVersionId,expectedCurrentVersion → atomic latest |
| POST /admin/announcements/:id/unpublish | A/P0 | reason,rowVersion → unpublished; audit |
| GET /admin/audit-logs | A/P0 | metadata, cursor; private content 제외 |
| GET /admin/ingestion-jobs | A/P0/P1 | jobs with retry/status |
| GET/PATCH /admin/users/:id/roles | S/P0 | role changes with audit (no private docs) |
| GET/PATCH /notifications[/:id] | U/P1 | feed/read flags |
| GET/PATCH /notification-preferences | U/P1 | channel/lead days |
| GET/POST/PATCH /expenses[/:id] | U/P2 | fundingId,category,amountKrw,evidence → expense |
| GET /funding/reports | U/P2 | fundingId → verified sums/report draft |

여러 메서드를 한 줄에 쓴 계약은 Phase 0 OpenAPI에서 개별 operation으로 분리한다.

## 대표 JSON 예시(가상 구조, 실제 공고 ID 아님)
```json
{
  "data": {
    "id": "announcement-id",
    "versionId": "version-id",
    "name": "모두의 창업",
    "sourceScope": "annual_integrated_notice",
    "recruitmentBudgetKrw": 422100000000,
    "grantMaxKrw": null,
    "rulesComplete": false,
    "events": [{"eventType":"planned_notice","precision":"month","status":"planned","plannedMonths":["2027-02","2027-03"],"startDate":null,"endDate":null}],
    "officialApplicationUrl": null,
    "sourceEvidenceIds": ["evidence-id"]
  },
  "meta": {"requestId":"example"}
}
```
예산 원화 4,221억 원 예시; 개별 지원금 아님. 날짜 및 URL 미확정. 캘린더 이벤트의 전체 계약은 07번, 자격/추천은 06번 참조.
상태 변경 409 stale row version → 새 조회 후 사용자 재확인. 422 invalid transition → 허용된 상태/사유. AI 503 시 일반 검색/규칙 사용 안내. 파일 업로드 실패는 partial document 상태로 남기고 재시도/정리.


## WP-101 로컬 구현 상태 · 2026-12-29

사용자는 AUTH-001~005/ADM-002의 로컬 개발만 조건부 승인했다. 구현 계약·실행·권한 경계는 [WP-101 명세](19_WP101_LOCAL_AUTH.md), 실제 검사와 미실행은 [검증 보고서](../qa/wp101_report.md)를 따른다. 이 기록은 전체 제품·미해결 ADR·게시 데이터·운영 배포 승인이 아니다. 로컬 Auth/SQL/RLS 실행은 별도 실행기 승인 대기다. 전체 설계의 테이블·화면·미구현 API는 구현 완료로 간주하지 않는다.
