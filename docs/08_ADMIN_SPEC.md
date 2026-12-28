# 08 · 관리자 및 데이터 운영

2026-12-28 WP-000 보완안(미승인): [설계 검토](16_PHASE0_DESIGN_REVIEW.md)와 [OpenAPI 초안](../planning/api_contract.openapi.json)에 규칙/버전/중복/파일재처리·역할목록 누락 경로를 추가했다. 수동 검수·승인·게시 분리와 미해결원본 제외 정책은 미승인이다. imports는 원본 보존, 동일인 승인 예외는 자동 허용하지 않는다. A11 운영 발송 API 상세는 Phase 2 전 고정할 미결정 항목이다.

| ID | 화면 | 단계·수락조건 |
|---|---|---|
| ADM-001 | A01 운영 대시보드 | P0 검수/게시/오류 수 실제 DB 조회 |
| ADM-002 | A02 사용자·권한 | P0 super-admin 역할 변경 및 audit, 민감자료 노출 금지 |
| ADM-003 | A03 사업 마스터 | P0 등록/수정·사업과 공고 분리, duplicate 경고 |
| ADM-004 | A04 모집공고 | P0 새 버전 작성, 원문 근거, 게시/취소와 이전 버전 |
| ADM-005 | A05 일괄 등록 | P0 원본 해시/작업 ID, dry-run→review queue; 중복 실행 idempotent |
| ADM-006 | A06 수집 작업 | P0 수동 파일 처리 로그/오류, P1 자동 API 및 재시도 |
| ADM-007 | A07 추출 검수 | P0 필드 원문 대조/수정·반려·승인; AI 추출 P1 |
| ADM-008 | A08 자격 규칙 | P0 AST/기준일/evidence 검증, 미완료/전체 검수 명시 |
| ADM-009 | A09 변경 이력 | P0 old/new fields, 영향(추천/일정/신청) |
| ADM-010 | A10 중복 | P0 후보 표시/승인된 수동 해결, 자동 병합 금지 |
| ADM-011 | A11 알림 | P1 발송/실패/재시도/중복 방지 |
| ADM-012 | A12 이용통계 | P1 비식별 지표 및 조회 기간 |

상태:
```mermaid
flowchart LR
 R[raw file] --> S[staging]
 S --> V[validation]
 V -->|error| E[rejected]
 E --> S
 V --> Q[review pending]
 Q -->|needs fix| D[draft revision]
 D --> Q
 Q --> AP[approved]
 AP --> P[published]
 P --> D
 P --> U[unpublished/cancelled]
```
각 단계 actor/time/hash/원문 위치 기록. 검수자 수정은 draft, 승인권자는 정책에 따라 reviewer와 분리(승인 필요). 관리자의 게시 전 필수 확인: 기관/공고 ID, 모집 예정/확정/공고 미진행 상태, 금액 scope/단위, 근거, 추출 버전, 검수 완전성. 개별 공고 미확정 항목이 있어도 통합공고 예정 정보로 검수 게시 가능하되 unknown 유지. PUBLISH 승인 트랜잭션: lock announcement, expected current version 확인, approved version published, pointer 교체, audit, cache invalidation/outbox. 실패 전부 rollback. 게시 정정은 새 version 생성, 기존 버전과 사용자 신청 당시 버전은 보존. 비공개는 사용자 기존 관심/신청 레코드에 안내. 중복 병합은 참조 변경과 충돌·복구 영향 검토, 사유 및 원본 ID 유지.
수집 API는 공식 우선, 허용 범위와 요율·호출 제한/권한 확인 후 P1. retry exponential backoff, dead letter/수집 오류, rate limit, 해시 기반 변경 감지. 사용자 공개 데이터는 검수 승인본만; 원문에서 확인되지 않은 정보를 정정하지 않음.
