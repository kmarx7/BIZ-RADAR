# 11 · 데이터 매핑 / 수집·검증 표준

2026-12-28 WP-000 갱신: 아래 원안에 대한 실제 실행 결과는 [14번 보고서](14_DATA_VALIDATION_REPORT.md), 계약 보완은 [16번 검토안](16_PHASE0_DESIGN_REVIEW.md). 공식 집계 차이는 미해결이며 승인본이 아니다.

실제 첨부 Excel은 중앙부처(122행×11열, 번호행 110), 지방정부(427행×12열, 번호행 412) 두 시트. 번호는 정책 목적 섹션마다 재시작하므로 ID로 사용 불가. 원본 파일명/해시 [sources.json](../data/manifests/sources.json). 원본은 읽기 전용. 공식 집계와 행 관계 대조는 미완료.

| 중앙 열 | 지방 열 | 원본 헤더 | 목표 필드 / 규칙 |
|---|---|---|---|
| A | A | 연번 | raw ordinal + 섹션 + sheet row, 전역 고유 아님 |
| — | B | 지역구분 | region 원문, 표준 지역 코드 별도 |
| B | C | 사업유형 | programs.category 또는 version 분류, 원문 보존 |
| C | D | 모집공고명 (사업명) | raw combined_title → programs.name/announcements.title, 괄호/다중줄 검토 |
| D | E | 사업개요 | description |
| E | F | 지원내용 | support_description; 개별 금액 자동 추정 금지 |
| F | G | 지원대상 | eligibility_summary + rule extraction draft |
| G | H | 공고예산(사업예산), 억원 | recruitment_budget_krw / total_budget_krw, Decimal × 100000000, "-", 비예산, 0 구분 |
| H | I | 사업 공고일 | official_events, plannedMonths/precision/raw, 개별 접수기간 아님 |
| I | J | 소관부처 / 지방정부 | organizations, 원문 담당부서 보존 |
| J | K | 전문기관(주관기관) | 기관 역할 분리(추가 relation/필드 ADR) |
| K | L | 비고 | raw note, 제한사항·검수 필요 |
| 섹션 제목행 | 섹션 제목행 | 정책 목적 분류 | purpose category 및 section ID |
| 회색 음영 등 | 회색 음영 등 | 창업기업 모집공고 미진행 | 스타일/공고명/일정/PDF 근거 함께 검증. 색만으로 확정 금지 |

## 처리 설계
Raw JSONL: {sourceSha256,sheet,rowNumber,section,ordinal,cells:{raw text,cell address,styles,formula?,cachedValue?},pdfEvidence?}. 행 ID는 sha256+sheet+row. 원천 mapping: rawRowId→programId[] 및 announcementId[]+resolution reason+evidence; 무모집 사업에 announcement 없음 가능. 합계 정합성은 데이터 parse 차이와 공식 사업 개념의 차이 구분. 521개 중 503개 대상으로 511공고; 중앙 105/지방406 신규 공고. 원본 행 522와의 차이를 강제 맞추지 않는다.
Date: ’27.2월 또는 3월→["2027-02","2027-03"], alternative flag/raw; ’26.12월→["2026-12"] fiscal_year 2027 구분; 3~4월 range, 여러 모집 시기 원문 유지. '상시','수시','연중','미정','-', 기관 모집·반복 일정 각각 구분. 확정 개별 공고 전엔 정확 날짜/시간을 생성하지 않는다.
예산: 예 "4,221 (4,411)"→422100000000 / 441100000000 KRW, scope 분리. 실제 0과 NULL distinct. 행/사업별 예산이 중복될 수 있으므로 reconciliation summary에서는 집계 단위를 검증. OCR/PDF 비교에서 이상 문자는 원본 근거 유지.

## 검증 (DATA IDs)
DATA-001 원본 SHA-256 변경 없음; DATA-002 모든 원본 행 분류/공식 집계 reconciliation; DATA-003 사업/공고 참조 정합성·누락/중복; DATA-004 Decimal 금액 환산·단위·공식 합계; DATA-005 예정월/date/rolling/unknown 및 원본 연도; DATA-006 필드별 evidence; DATA-007 NULL/0/비예산 구분; DATA-008 자격 검수 status와 rules_complete; DATA-009 중복 후보/의사결정 로그; DATA-010 재실행 동일 ID·행·해시·수치. 원본 2027 공고 주요 정보 PDF 대비 모든 사업/행 확인.
JSONL 검증 출력 및 rejected/issues.jsonl: {issueId,rawRowId,field,severity,rawValue,message,sourceLocator,status,resolution?}. 요약: expected/observed/verified/unresolved/duplicate_candidate/no_recruit, sums and tolerance, source hashes; 자동 승인 금지.
공식 출처: 중소벤처기업부 공고 제2026-693호, 2026-12-24, https://www.mss.go.kr/site/smba/ex/bbs/View.do?bcIdx=1073556&cbIdx=310 . 공식 기관별 개별 공고 및 일정은 추후 수집/확인. 2026년 모집 사례는 참고일 뿐 2027년 접수·지원금 확정값 아님.

## WP-000 실제 파생 파일 계약

실행기는 [phase0_analyze.py](../qa/phase0_analyze.py). 원본의 실제 전체 **549물리행**을 header4/section16/numbered522/target_continuation2/announcement_continuation5로 분류한다. `raw_rows.jsonl`에는 제목 없는 머리행·섹션행까지 포함한다. 원본 셀 raw/cachedValue/formula/styleId/fill/font/numberFormat/address와 병합 범위·effectiveValue/effectiveFrom/inherited를 구분한다. 병합 범위 내부에서만 좌상단 값을 참조하고 공란을 전역 forward-fill하지 않는다. 원본에 수식이 있다면 캐시와 수식 자체를 별도 보존한다.

`programs.jsonl` 522개는 **사업 후보행**이며 실제 고유사업 522개 검증 완료가 아니다. `announcements.jsonl` 508개는 보수적 **공고 후보**이며 개별 공고 발행/검수 완료가 아니다. 두 파일은 구조·원본 역추적만 검증하고 모두 review_pending/publishable=false다. 공식 511개를 맞추기 위한 분할·추가·삭제를 하지 않았다.

원본 행 ID는 `전체 Excel SHA-256:시트명:1부터 시작하는 행번호`. derived ID는 `provisional-program:`/`provisional-announcement:` 접두어. 모든 파생행은 rawRowIds, 원본행은 programIds/announcementIds를 가져 왕복 추적한다. 이는 운영 stable UUID가 아니며 파일이 개정되면 새로운 source-row identity를 갖는다. 사업 stable identity 연결은 별도 검수해야 한다.

| 특수 사례 | 셀/행과 PDF | 실제 처리 |
|---|---|---|
| 산림복지 대상분할 | 중앙39~41, PDF13 | 사업 후보1/공고 후보1 + 대상추가2행. F40/F41 원문 보존, 새 공고 만들지 않음 |
| 대전 복수공고 | 지방116~118, PDF61 | 부모 사업 후보1→공고 후보3; 예산2.75/0.3/0.9억원, 전체26.4억원은 부모 근거만 |
| 부스트 프로그램 | 지방210~213, PDF82 | 부모 사업 후보1→공고 후보4; 원본 공유예산5.5억원 anchor1개; 각 자식 합산 금지 |
| 음영 무모집 | 중앙7행+지방11행 | 회색+공고명 대시+일정 대시+PDF 명칭 함께 사용, 사업후보만 보존 |
| 비음영 공고없음 | 중앙H10/F10, PDF7 | '27년 없음('26년 연속사업)과 대학 대상 보류, 별도 공고 후보 미생성 |
| 지방 섹션108건/번호109 | 지방A101와 A215 | 표제 수와 원본 행수 차이1을 issue에 보존 |
| 기관 모집 | 중앙67/70/83 등 | 직접 신청자와 수혜기업 분리 필요, institution_candidate 검수대기 |

각 필드의 Excel 위치와 PDF 대응 페이지/문자열 매칭 상태는 [row_pdf_matches](../qa/evidence/row_pdf_matches.jsonl). 전체제목527개와 비교 가능한 문자·숫자 필드5,708개가 대응 페이지에 존재하며 대시 등 marker506필드는 별도다. 문장부호 제거 비교여서 수학적 부호·열 귀속·법적 의미 검수와 동등하지 않다. `confidence` 점수나 수동 verified를 발명하지 않는다.

### 금액과 일정

금액은 문자열에서 공백/쉼표만 제거한 뒤 Decimal×100000000으로 원화 정수화한다. 예: `4,221(4,411)`→신규422100000000/전체441100000000, `0(0.8)`→신규0/전체80000000, `-(비예산)`→신규NULL(대시)/전체NULL(non_budget). 예산 셀 공유 anchor는 시트+셀로 유일화한다. 전체예산·신규예산·개별금액을 더하지 않는다. 파싱한 원화 정수는 지원금 확정이 아니다.

일정은 `precision`과 `status`를 독립 관리한다. 모든 통합공고 이벤트는 planned_notice/planned다. 월범위/다중월/또는 대안 의미를 유지하고 `미정`을 포함하면 보수적으로 unknown, 공실·수시·연중은 rolling/조건부 원문 유지. 정확한 날짜 문자열 2행도 planned이므로 D-Day/ICS=false, startAt/endAt=NULL. `사업연도`는 PDF 표제에서 읽고 원문 공고연도는 별도 보존한다. 승인된 접수기간은 이번 입력에 없으므로 생성하지 않는다.

### rejected와 검수

`issues.jsonl`은 '폐기행' 목록이 아니라 오류/검수/보류 큐다. 이슈별 stable ID, code, rawRowId 또는 집계근거, field, 원문값/위치, severity, open 상태를 기록한다. 같은 행에 여러 이슈가 가능하므로 issueCount는 불량 공고 수가 아니다. 추출된 자격은 eligibilityRaw/rules=[]/rulesComplete=false/UNKNOWN. 원문 최신 개별 공고와 변경공고를 검수한 후만 AST를 승인한다.

재실행은 output bytes/ID/hash 동일성을 [verify_phase0.py](../qa/verify_phase0.py)로 검증한다. 공식 총수는 이번 원본에 대한 fixture claim이며 앱의 기본연도/고정총수로 옮기지 않는다. 운영 import는 별도 WP-102에서 승인 후 구현한다.
