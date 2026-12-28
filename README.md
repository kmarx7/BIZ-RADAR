# BIZ RADAR — Codex 개발 스타터 패키지 v1.0

기준일 2026-12-28 | 상태: 설계안 / Phase 0만 실행 가능 | 실제 웹앱 코드 또는 운영 인프라 없음

## Phase 0 조사 결과

2026-12-28 WP-000 조사 산출물을 추가했다. **G0 미승인·공식 집계 차이 미해결, Phase 1 실행 금지 유지.** [종료보고](qa/phase0_report.md), [데이터 검증](docs/14_DATA_VALIDATION_REPORT.md), [설계 보완](docs/16_PHASE0_DESIGN_REVIEW.md), [Phase 1 계획](docs/17_PHASE1_EXECUTION_PLAN.md), [실제 테스트 결과](qa/TEST_REPORT.md)를 순서대로 검토한다. 재현 명령: `python3 qa/phase0_analyze.py`, `python3 qa/build_phase0_contracts.py`, `python3 qa/verify_phase0.py`, `python3 qa/validate_package.py`. Python 분석 의존성은 qa 보고서에 기록하며 앱 의존성은 설치하지 않았다.

사용자 요청에 따라 Git 저장 및 push를 수행한다. 기능 변경은 별도 브랜치로 분리하며 이번 작업 브랜치는 `phase0/reconciliation-design`이다. push는 Phase 1/배포/기본 브랜치 병합 승인이 아니다.

## 시작 방법

1. ZIP 압축을 해제하고 **BIZ_RADAR_Codex_Starter 폴더 자체**를 Codex 프로젝트 루트로 연다. 기존 저장소에 넣을 경우 파일 충돌을 먼저 확인한다. 기존 AGENTS.md가 있다면 덮어쓰지 말고 변경안을 승인받는다.
2. 최상위 [AGENTS.md](AGENTS.md)를 적용한다. 문서를 먼저 확인하고 원본 파일은 변경하지 않는다.
3. Codex에 아래 지시를 붙여넣는다.
   > AGENTS.md와 PHASE_0_EXECUTION.md를 먼저 읽고, 지정된 문서와 원본 4개를 확인한 다음 Phase 0만 수행해. 전체 데이터 대조, 근거, 불일치 목록, 설계 보완, 검증 결과를 파일로 남기고 승인 관문에서 정지해. Phase 1 웹앱 구현 및 외부 배포는 시작하지 마.
4. Phase 0 종료 보고서와 산출물, 검증 결과를 검토하고 사용자 승인 뒤 Phase 1 작업을 하나씩 진행한다.

## 문서 탐색 순서

| 문서 | 용도 |
|---|---|
| [01_PRD](docs/01_PRD.md) | 범위, 전체 기능 ID와 수락조건 |
| [02_ARCHITECTURE](docs/02_ARCHITECTURE.md) | 모듈 경계, 신뢰 경계, 디렉터리 |
| [03_DATA_MODEL](docs/03_DATA_MODEL.md) | 33개 논리 테이블, ERD, 제약 |
| [04_API_SPEC](docs/04_API_SPEC.md) | API 계약, 오류, 권한 |
| [05_UI_UX_SPEC](docs/05_UI_UX_SPEC.md) | 사용자 24개/관리자 12개 화면, 디자인 토큰 |
| [06_AI_ENGINE](docs/06_AI_ENGINE.md) | 삼상 자격진단 및 AI 추천 |
| [07_CALENDAR_SPEC](docs/07_CALENDAR_SPEC.md) | 연·월·주·간트·목록, 일정 정밀도 |
| [08_ADMIN_SPEC](docs/08_ADMIN_SPEC.md) | 원문 검수·게시·정정 및 수집 |
| [09_TEST_PLAN](docs/09_TEST_PLAN.md) | 테스트 ID, 승인 기준 |
| [10_DEVELOPMENT_PLAN](docs/10_DEVELOPMENT_PLAN.md) | 작업 패키지, DAG, 단계별 완료 조건 |
| [11_DATA_MAPPING](docs/11_DATA_MAPPING.md) | 실제 Excel 헤더 매핑, PDF 대조 |
| [12_SECURITY_SPEC](docs/12_SECURITY_SPEC.md) | 인증, RLS, 개인정보, 비밀정보 |
| [13_NOTIFICATION_FUNDING](docs/13_NOTIFICATION_FUNDING.md) | 후속 알림·사업비·정산·구독 |
| [14_DATA_VALIDATION_REPORT](docs/14_DATA_VALIDATION_REPORT.md) | 예비 조사 결과, Phase 0 검증 요구 |
| [15_DECISIONS](docs/15_DECISIONS.md) | 설계 정합성 및 승인 필요 사항 |
| [PHASE_0_EXECUTION](PHASE_0_EXECUTION.md) | Codex 작업 지시서 |
| [planning/work_packages.json](planning/work_packages.json) | 작업 순서 및 추적 기준(기계 판독) |
| [qa/TEST_REPORT.md](qa/TEST_REPORT.md) | 패키지 검증 및 후속 테스트 결과 양식 |
| [qa/validate_package.py](qa/validate_package.py) | 패키지 구조·해시·ID 검증 스크립트(Python + openpyxl) |
| [CHANGELOG.md](CHANGELOG.md) | 변경 이력 |

## 포함된 참조 파일

- [사업기획서 DOCX](reference/BIZ_RADAR_2027_사업기획서.docx): 23개 항목 원본.
- [UI/UX HTML 시안](reference/BIZ_RADAR_UIUX_Prototype.html): 36개 화면의 디자인 레퍼런스. 로컬 브라우저로 열어 검토. 실제 기능/서버로 오인 금지.
- [통합공고 PDF](data/raw/2027_startup_support_notice.pdf) 및 [주요 내용 Excel](data/raw/2027_startup_support_overview.xlsx): 파일명만 영문으로 변경해 복사했다. 원본 바이트는 그대로다.
- [원본 해시 매니페스트](data/manifests/sources.json): 원래 이름, 경로, 바이트, SHA-256.

PRD는 이전 대화의 상세 명세를 모듈별로 재구성하고 미확인 정책 및 일부 누락 계약을 제안으로 보완했다. 통합공고 공식 집계와 실제 Excel 번호행 수는 다르므로 데이터가 확정되었다고 가정하지 않는다. 공식 API 접근 여부와 개인정보 처리, 운영 정책은 Phase 0 검토 및 승인 대상이다.
