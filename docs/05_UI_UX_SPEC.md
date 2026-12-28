# 05 · UI/UX 설계 — 사용자 24개 / 관리자 12개

2026-12-28 WP-000 보완안(미승인): 36개 ID를 [화면/API/DB/테스트 추적표](../planning/screen_traceability.json)에 연결했다. 로컬 시안 4개 viewport×36화면 렌더와 UX-01~10/색 대비 결과는 [설계 검토](16_PHASE0_DESIGN_REVIEW.md)를 참조한다. 원본 HTML은 수정하지 않았으며 모바일·접근성 전체 통과로 처리하지 않는다.

참고 HTML: [BIZ_RADAR_UIUX_Prototype.html](../reference/BIZ_RADAR_UIUX_Prototype.html). 기존 시안은 레퍼런스이며 예시 데이터/화면 상태만 있고 실제 서버·AI·인증이 없다. 시안에서 잘못된 일정·상태·비작동 기능을 복제하지 말고 PRD 계약을 우선한다.

## 시각 시스템
Professional Intelligence Workspace. 사용자: 발견/계획/실행, 관리자: 검수/운영. 디자인은 타 서비스의 정보구조 원칙을 참조하되 독자적 UI.
| token | 값/용도 |
|---|---|
| brand.navy | #172B42 / 사이드바 |
| primary.blue | #426E9E / 선택, 클릭, 예정 |
| success.teal | #328D82 / 통과, 확정(텍스트 병기) |
| caution.amber | #B08A43 / 미확인 |
| danger.red | #C74B50 / 오류·마감임박 |
| bg.cloud | #F4F6FA / 캔버스 |
| personal.purple | #8B75B2 / 개인 일정 |
| text | #172B42 / 본문 |
| surface | #FFFFFF |
Typography Pretendard/Noto Sans KR, body 14~16 px, heading 24~28, card 16~18, KPI 28~36. 4px spacing, radius 8~12px, sidebar 240px. 색만으로 상태를 전달하지 않음(아이콘/텍스트). 명확한 focus, 44px 터치 목표, 실제 대비 검수 WCAG 2.2 AA 목표. 360/390/768/1440px 검증; 모바일은 접이식 nav, 월간 요약·리스트, 관리자 표 가로 스크롤 또는 카드.
UI 공통: Loading(스켈레톤), Empty(원인/필터 해제), Error(재시도), Unauthorized(권한), Stale(버전), Offline(저장 불가), Mutation Pending(중복 클릭 방지), Conflict(새로고침 및 재확인). 접근성: 키보드, aria-label, 모달 focus trap/Esc 복원, chart 데이터 대체 표, drag 대체 select.

## 사용자 화면별 인터랙션/입력·출력
| ID | route | 화면/주요 액션 및 상태 | API/기능 |
|---|---|---|---|
| U01 | /dashboard | 프로젝트·연도 및 공통 필터; KPI→목록, 월 차트→캘린더, 최근/마감/저장, 상세 drawer. 미정 마감은 — | DASH, /statistics,/calendar |
| U02 | /login /signup | 이메일 인증·로그인·재설정, 필수 입력/오류/만료, redirect 허용경로 | AUTH |
| U03 | /settings/profile | 생년/거주/창업 이력, 사업자 연결 선택·미확인, 저장→재진단 | PROF, /profile,/founders,/businesses |
| U04 | /projects | 프로젝트 카드, 신규/보관, 권한별 액션 | PROJ,/projects |
| U05 | /projects/:id | 세부 분야/수요/사업자 연결, 추천 후보 및 일정·신청 탭, 변경 stale | PROJ,/projects/:id |
| U06 | /programs | 검색 및 필터 drawer(지역/유형/업력/상태/기관/연도), sort/page, 저장·비교, URL 복원 | PRG,/announcements |
| U07 | /programs/:id | 개요/지원내용/조건/일정/서류/AI/출처/버전 탭, 예산 라벨, 프로젝트 선택 후 관심/진단/신청관리, 공식 링크 | PRG,/announcements/:id |
| U08 | /calendar?view=year | 12개월, 월별 고유수, 예정/확정/상시/미정 구분, 월 클릭 | CAL-001 |
| U09 | /calendar?view=month | 실제 날짜 그리드+정확한 기간, 날짜 없는 예정 하단, prev/next/today | CAL-002 |
| U10 | /calendar?view=week | 실제 월~일 날짜·시간, 마감/개인 업무, 개인 일정 폼 | CAL-003 |
| U11 | /calendar?view=timeline | 사업별 예정 점선/확정 실선; 월/범위 탐색, 리스트 탭 | CAL-004/005 |
| U12 | /bookmarks | 선택 프로젝트 저장 목록·해제, 필터, 관심 등록 취소 | PRG-007 |
| U13 | /eligibility | 프로젝트+공고 선택, 조건별 PASS/FAIL/UNKNOWN/근거, 미입력 추가 안내, 재진단 | ELG |
| U14 | /applications | 칸반+키보드 select, 상태 전이 확인, 제출 사실 확인, 이력/서류 진입 | APP-001/002 |
| U15 | /documents | 공고별 필수/선택/미확정, 체크·파일→준비율; 원문 변경 안내 | APP-003~005 |
| U16 | /recommendations | AI 준비/실행/완료/실패, PASS/UNKNOWN 그룹, 기준별 점수·근거 및 정보 보완 | AI-004/005 P1 |
| U17 | /documents/analyze | 파일 선택·검사·동의→job 진행률/결과/미확인; 재시도 | AI-003 P1 |
| U18 | /programs/compare | 최대 4개 선택, 항목별 차이, NULL 명시, 제거 | PRG-008 P1 |
| U19 | /eligibility/conflicts | 기존 수혜 사업연도/협약/지원내용 비교, 원문 규칙 없으면 미확인 | ELG-007/심층 P1 |
| U20 | /notifications | 읽음/필터/설정, 원문변경 diff, 마감 링크 | NOTIF P1 |
| U21 | /funding | 협약금/집행/잔액, 비목별 등록/수정, 검증되지 않은 합계 금지 | FUND P2 |
| U22 | /funding/evidence | 증빙 검색·파일 검사·집행 연결; 다운로드 권한 | FUND P2 |
| U23 | /funding/reports | 기간 및 성과지표, 정산 초안/누락 증빙, 내보내기 | FUND P2 |
| U24 | /settings | 계정·알림·환경설정, 탈퇴/내보내기 확인; 외부 연동 확장 | AUTH/PROF, NOTIF/CAL P1/P2 |

## 대시보드 기준 레이아웃
Desktop 사이드바/상단 프로젝트 드롭다운/필터 bar → 4개 KPI → 전체 폭 연간 캘린더(연·월·주·간트·목록 탭) → 월별/유형/지역 차트 + 주요 공고/일정 → 세부정보 오른쪽 drawer. 실제 게시수와 원본 공식 511건을 별개 표시. 프로젝트 전환은 KPI/캘린더/목록 동일 query; 선택된 사업이 필터에서 제외되면 drawer 닫고 선택 상태 초기화. 정확한 일정/예정월 분리. 상세패널에 공고원문, 최신 검수일, 출처, 관심, 진단. 단일 선택은 키보드 접근 가능. U08~11은 07번 세부 계약. UI 시안의 주간 '1~4주' 단순 이동 대신 실제 날짜 기준 구현.

## 관리자 화면
| ID | route | 주요 인터랙션/실패 상태 | 기능 |
|---|---|---|---|
| A01 | /admin | 검수대기·게시·오류 KPI, 작업 queue drill-down | ADM-001 |
| A02 | /admin/users | 회원/역할 검색, 역할 변경 시 S 확인·감사. 비공개 문서 없음 | ADM-002 |
| A03 | /admin/programs | 사업마스터 목록·편집·연결 공고, 중복 경고 | ADM-003 |
| A04 | /admin/announcements | 공고 버전/초안/게시, source evidence, 정정 | ADM-004 |
| A05 | /admin/imports | xlsx/csv/pdf 등록, dry-run·행/오류 summary, 검수큐 생성 | ADM-005 |
| A06 | /admin/ingestion | job status/error/retry, 수집 허용 범위, 일정 설정 P1 | ADM-006 |
| A07 | /admin/reviews | 좌 원문(페이지/셀) 우 추출값·검수/수정/반려/승인; 승인과 게시 분리 | ADM-007 |
| A08 | /admin/rules | 조건 빌더(AND/OR/NOT), 기준일/근거, preview 진단, version draft | ADM-008 |
| A09 | /admin/versions | 구/신 값 두 열·변경 강조, 공고·일정 영향 | ADM-009 |
| A10 | /admin/duplicates | 후보 이유/원문/참조 영향/병합 승인·undo 계획 | ADM-010 |
| A11 | /admin/notifications | 큐·발송·실패/재시도, dedupe, 발송 승인 | ADM-011 P1 |
| A12 | /admin/analytics | 기간/이벤트 통계, 개인식별 없는 집계, export | ADM-012 P1 |

관리자 콘솔은 사용자의 지원사업 관리와 별도 nav; 고밀도 table, status/검수, 이력. 실제 권한이 없는 화면·액션은 비노출 또는 disabled+사유. 36화면의 모든 확장 기능을 Phase 1에서 빈 링크로 제공하지 않는다.


## WP-101 로컬 구현 상태 · 2026-12-29

사용자는 AUTH-001~005/ADM-002의 로컬 개발만 조건부 승인했다. 구현 계약·실행·권한 경계는 [WP-101 명세](19_WP101_LOCAL_AUTH.md), 실제 검사와 미실행은 [검증 보고서](../qa/wp101_report.md)를 따른다. 이 기록은 전체 제품·미해결 ADR·게시 데이터·운영 배포 승인이 아니다. 로컬 Auth/SQL/RLS 실행은 별도 실행기 승인 대기다. 전체 설계의 테이블·화면·미구현 API는 구현 완료로 간주하지 않는다.
