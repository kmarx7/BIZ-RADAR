# Phase 0 실행 지시서 — Codex에 전달할 작업

## 미션
BIZ RADAR 사업기획서와 PRD, 원본 통합공고 및 디자인을 읽고 실제 웹앱을 위한 설계 기준을 준비한다. 이 단계의 범위는 오프라인 분석, 데이터 매핑, 설계 문서, 테스트 설계 및 검증 스크립트(로컬 분석용)다. Next.js 앱·운영 DB·AI·외부 수집·배포는 시작하지 않는다.

## 입력과 작업 절차
1. README/AGENTS/PRD 및 관련 문서, DOCX, UI HTML을 읽고 입력 해시를 매니페스트와 비교한다.
2. 원본 PDF 목차/집계 및 모든 페이지를 조사하고 Excel 시트별 행/열/병합셀/스타일/원본 행 ID를 대조. 번호행 522개는 모집공고 수가 아니다. 공식 521/503/511, 중앙 110/지방 411, 공고 105/406과 관계 검증. 번호 리셋, 다중공고, 무모집, 중복 표시, 행 분할 등을 확인하고 원문 증거를 남긴다. 해결되지 않으면 차이를 숨기지 않는다.
3. data/staging/에 원본 행 단위 CSV 또는 JSONL, data/validated/에 검증된 레코드, data/rejected/에 오류/미확인 레코드를 생성한다. 원본 수정·임의 보정 금지. row ID=source hash+sheet+row index; 파생된 사업/공고에 가역 매핑. 필드별 원문 위치 및 검증상태.
4. [11_DATA_MAPPING](docs/11_DATA_MAPPING.md), [14_DATA_VALIDATION_REPORT](docs/14_DATA_VALIDATION_REPORT.md) 보완: 예산을 Decimal로 읽고 원화 환산, multi-date·기관 공고·비예산·0·미정 처리, 합계 차이는 반올림/집계범위/오류를 표시. 공고 자격조건은 추출과 검수 상태를 구분.
5. PRD 미결정 사항 토의안 작성: 게스트 공개 범위, 권한, 개인정보 저장·삭제, 등록 기준, 정밀도, 알림, 공식 수집 접근(실제 외부 연동 없이 문서 확인), 추천 점수 및 예산 분류.
6. ERD/필드 타입·제약·참조·RLS, API 입출력/오류·권한, 36개 화면·상태·인터랙션, 캘린더, AI, 관리자, 보안, 테스트를 교차 대조. 변경된 API/DB/화면 ID 추적.
7. WP별 개발 순서와 수락 기준 재검증(순환 의존 없음). 필요한 라이브러리 버전은 승인 후 현재 공식 사양을 검증하여 ADR에 기록하되, API 키 또는 실제 외부 데이터 접근은 금지.
8. 아래 산출물을 작성하고 스크립트/dry-run 결과, 테스트 미실행 목록, 원본 해시 불변 및 미확인 항목을 보고한다.

## 필수 산출물
- docs/14_DATA_VALIDATION_REPORT.md (모든 행 대조, 근거, 오류 및 미해결 목록)
- data/staging/raw_rows.jsonl, data/validated/programs.jsonl, data/validated/announcements.jsonl, data/rejected/issues.jsonl, data/manifests/reconciliation.json (검증 가능한 파일, 실제 결과만)
- docs/11_DATA_MAPPING.md와 관련 PRD/DB/API/화면/AI/캘린더/관리자/보안 문서 업데이트, ADR.
- planning/work_packages.json 의존성 및 범위 업데이트, qa/TEST_REPORT.md, qa/phase0_report.md. 산출물 미생성·행 대조 실패도 실제 기록.
- 단계별 작업 명세, 인수 기준과 변경 이력. 실제 마이그레이션/앱 파일은 다음 단계의 승인 이후에만 생성.

## 승인 관문 G0
[ ] 원본 해시 일치 및 모든 번호행 식별/분류
[ ] 공식 집계와 원본의 차이 설명 또는 사용자 승인된 보류 목록
[ ] 샘플/실제 정보 구분 및 출처, NULL/0/비예산 의미 명세
[ ] 36개 화면, 기능/데이터/API/테스트 추적, UI 일정 의미 일치
[ ] RLS/권한·AI·검수 정책, 의존성 및 미결정 사항 검토
[ ] 검증 명령, 실제 결과·미실행 목록 기록, Phase 1 범위 및 리스크 보고

**이 승인 관문에서 정지한다.** 사용자에게 검증되지 않은 부분과 그 영향을 명확히 알리고 Phase 1 승인 요청. 승인 전에는 구현 또는 외부 배포하지 않는다.
