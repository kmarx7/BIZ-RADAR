# WP-000 실제 검증 보고서

2026-12-28 · **오프라인 자동불변식 PASS / G0 BLOCKED / 앱시험 NOT_RUN**

## 시작 상태 및 환경

시작은 Git 저장소 아님(`git status --short` exit128), 기존28파일·변경보존은 [초기목록](evidence/initial_inventory.json). 기존지침 AGENTS/README/PHASE_0_EXECUTION 우선 확인. 초기 `python3 qa/validate_package.py` exit0: 4원본hash, Markdown20/상대링크43, 36화면/33테이블/37테스트/12WP·의존성/Excel110+412 통과. 이는 초기 패키지 구조 검사다.

Python3.12.13, openpyxl3.1.5, pypdf6.14.2, python-docx1.2.0, BeautifulSoup4, Poppler(pdftotext/pdfinfo/pdftoppm), agent-browser0.27.0/Chrome for Testing152.0.7977.42. 설치·유료API 호출 없음. pnpm과package.json 없음. 실제 실행시각/Python 전체버전은 [자동체크](evidence/phase0_checks.json).

## 명령과 실제 결과

| 명령 | 종료코드/실제결과 | 증거/해석 |
|---|---|---|
| `python3 qa/phase0_analyze.py` | 0, 원본4hash불변/549행/527제목/5708문자필드/610이슈 | [실행출력](evidence/analysis_run.json), [매니페스트](../data/manifests/reconciliation.json). 후보508은미승인 |
| `python3 qa/build_phase0_contracts.py` | 0, 97operation/36화면/색대비 | [설계검사](evidence/design_validation.json), schema상세는미완료 |
| `python3 qa/verify_phase0.py` | 0, **42 assertions PASS** | [42개 항목/입출력hash](evidence/phase0_checks.json), 전체 재실행 byte동일성 포함 |
| `python3 qa/validate_package.py` | 초기0, 최종0, Markdown23/상대링크132 통과 | [최종 패키지로그](evidence/package_validation.log), 링크·구조검사 |
| `python3 qa/validate_contracts.py` | 0, 392개 구조검사PASS | [계약검증](evidence/contract_checks.json), JSON Schema구조/참조 검사; 서버시험아님 |
| `agent-browser` 로컬 file URL, viewport+36 render | 각360/390/768/1440 렌더완료 | [360](evidence/prototype_36_360.json), [390](evidence/prototype_36_390.json), [768](evidence/prototype_36_768.json), [1440](evidence/prototype_36_1440.json) |
| `pdfinfo`, `pdftotext -layout`, PDF13/61/82 `pdftoppm` | 0, 131쪽·전수텍스트/선별이미지확인 | [coverage](evidence/pdf_page_coverage.jsonl), 의미검수 미완료 |

agent-browser eval에 셸 redirection/heredoc을 결합한 일부 호출은 socket directory 쓰기 오류(exit1)를 냈다. doctor local 진단 후 직접 CLI eval은 성공했고 출력은 별도 파일로 저장했다. eval 재사용 중 중복 const 선언 오류1회도 IIFE로 수정 후 재실행했다. 이 도구호출 오류를 제품 오류 또는 성공한 검사로 기록하지 않는다. U01 360/390 가로넘침은 실제 시안 갭으로 따로 기록했다. 오류정정 후 최종 산출물 재검증 결과를 기준으로 한다.

## 테스트 ID별 판단

| ID | 자동검사와 결과 | 전체 수락상태 |
|---|---|---|
| T-001 | 4원본 크기/hash·2회파생 byte/ID 동일성PASS | PASS(오프라인범위) |
| T-002 | 549행분류/양방향참조/527제목대응/미해결출력PASS | **PARTIAL/BLOCKED** 공식521/503/511 의미해결 미완료 |
| T-003 | Decimal/0/NULL/비예산/공유anchor/3개대전금액PASS | **PARTIAL** 금액scope·합계차이 의미검수 미완료 |
| T-004 | 예정월/또는/범위/조건부/연도경계/날짜문자열·D-Day/ICS제외PASS | **PARTIAL** 최신개별공고 자격/일정확인 미완료 |
| T-037 | 행/문서/36화면/97operation참조·12WP DAG·앱파일생성0 PASS | 산출물작성완료·사용자승인대기 |
| T-005~036 앱 해당부분 | 구현/DB/Auth/서버 없음 | NOT_RUN |
| NFR/SQL·RLS/restore·migration | 실제앱/DB환경 없음 | NOT_RUN |

42개 자동검사는 가정한정 파서만을 반복하는 테스트 외에 모든실제행 연결, 병합셀 공유예산 재합산방지, 출력byte동일성, 원본hash불변, false게시/자격PASS미생성을 검증한다. 성공한42개가 미해결사업을 자동승인하지 않는다.

## 미실행 명령

`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm build`: 모두NOT_RUN(실행파일/명령정의/package.json 없음, Phase1미승인). SQL/RLS/실제Auth/스토리지·파일검사/성능부하/스크린리더 전체수동/키보드 전체회귀/AI평가셋/공식API접근·최신성·이용약관: NOT_RUN. UI 렌더/색대비 산술검사로 전체접근성PASS를 대신하지 않는다.

색 대비는 흰배경 일반텍스트4.5 기준 teal3.986/amber3.200/purple3.973/muted3.887 미달. navy14.377/blue5.309/red4.615는 해당색조합 산술기준충족. 사용위치/폰트크기/포커스/스크린리더 검증은별도다.

## 종료와 복구

**G0 BLOCKED_PENDING_REVIEW**, 사용자승인NULL. [종료보고](phase0_report.md)의 7blocker와 정책결정/보류범위를 검토해야 한다. 원본을 보존하고 파생파일은 스크립트로 재생성 가능하며 앱/운영DB/외부배포는 없다. GitHub 산출물 커밋38f8543 push와 원격해시 확인은 별도 사용자승인에 따라 기능브랜치에서 완료했다.

원본 DOCX 파일명이 NFD Unicode로 저장되어 있다. 원문 바이트/위치를 보존한다. 이 저장소는 core.precomposeunicode=true로 Git에 NFC 경로를 기록하므로 manifest와 README는 NFC 참조를 유지한다. Linux 체크아웃에서도 Git에 기록된 이름을 기준으로 사용한다. [계약검증](evidence/contract_checks.json)의 unicodeNfdPaths에 실제 경로를 기록했다.

Git staging 검사에서 기존 문서의 후행공백과 추출문서 원문공백을 탐지했다(exit2). 수정된 설계문서의 후행공백을 정리하고 원문추출 txt는 .gitattributes로 공백보존해 최종 staged diff 검사를 수행한다.


## WP-101 조건부 로컬 개발 · 2026-12-29

위 내용은 Phase0 당시 기록이다. 이후 사용자는 미해결 데이터 비게시 보류와 WP-101만 조건부 승인했다. 현재 타입/린트/29단위/production build 및9화면·보안 E2E는 PASS, 실제 인증 E2E3개 SKIPPED, 통합 Auth/SQL/RLS는 환경 부재로 NOT_RUN/exit2다. 공고 검수 완료·보안 전체 통과·WP-101 완료로 표시하지 않는다. 실행기 승인은 별도 대기다.

변경·실행·테스트 범위·미해결·롤백은 [WP-101 보고서](wp101_report.md), 실제 집계는 [증거](evidence/wp101/verification.json)를 따른다. 기존 Phase0 오프라인 검증의 원본/보류 상태를 유지했고 데이터8개 해시는 불변이다.
