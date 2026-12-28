# 07 · 통합 캘린더 및 대시보드

2026-12-28 WP-000 보완안(미승인): [데이터 매핑](11_DATA_MAPPING.md) 및 [설계 검토](16_PHASE0_DESIGN_REVIEW.md) 보완: 통합공고의 정확 날짜 문자열2개도 planned_notice/planned이며 D-Day/ICS/확정충돌에서 제외한다. 정밀도date와 확정confirmed는 별개다. 시안의 4주 이동·하드코딩연도는 구현 기준이 아니다.

핵심 UX: 공고 전체 일정 발견 → 프로젝트/필터 → 월 선택 → 사업 상세 → 관심/진단 → 개인 준비 일정. 예정월·확정 접수기간·마감일을 구분한다. 공고 전체 예산/축약 정보와 사용자 저장 수를 구분.

| ID | 기능 | 명세·수락조건 |
|---|---|---|
| CAL-001 | 연간 | 12개월 카드와 월별 공고 고유 수, 2~3월 예정은 각각 표시하며 annual unique와 월합 구분; 월 클릭→월간 |
| CAL-002 | 월간 | 실제 요일/달력 경계/확정 날짜 표시; 월 단위 예정은 하단 목록; 날짜 임의 배치 금지 |
| CAL-003 | 주간 | 실제 ISO 날짜 기준 Mon–Sun 이동, 일자·시간 일정, 한 달 예정은 참고 목록; 월/연도 경계 |
| CAL-004 | 간트 | 공식 예정월 점선, 확정 접수/협약 실선, 개인 준비 보라; 가로 스크롤/필터 |
| CAL-005 | 리스트 | 시간순 확정, 예정월 별도, rolling/unknown 분리; 동일 상세 |
| CAL-006 | 이동 | prev/next/today, 선택 날짜/범위 유지 |
| CAL-007 | 연도 | 사업연도와 calendar year 별도, '26.12 예정 표시 가능 |
| CAL-008 | 프로젝트 | 전체/개별 후보·관심·신청 상태; 개인 일정 권한 분리 |
| CAL-009 | 유형 필터 | 중앙/지역/유형/창업단계/업종/자격/상태 공통 |
| CAL-010 | 상세 | 사업명 클릭, source/version/조건/마감/관심 |
| CAL-011 | 개인 | 날짜/시간/제목/프로젝트 CRUD, 공식 일정 변경 불가 |
| CAL-012 | 상태 | 예정·확정·정정·취소, 모집 상태 별도 |
| CAL-013 | 상시 | 시작/종료 미확정 별도 영역, 날짜 생성 금지 |
| CAL-014 | 충돌 | 확정 시간구간/날짜구간 교차만 충돌, 월 예정은 집중도 참고 |
| CAL-015 | ICS | Phase 3 확정/개인 이벤트 내보내기, 예정/상시 제외 |
| CAL-016 | 마감 알림 | Phase 2 확정 deadline만 D-14/7/3/1, 시간 미정 표기 |

## 데이터 계약
```ts
type CalendarEvent = {
 id: string; announcementId: string|null; projectId: string|null;
 title: string;
 eventType: "planned_notice"|"application"|"deadline"|"evaluation"|"agreement"|"reporting"|"personal_task";
 precision: "month"|"date"|"datetime"|"rolling"|"unknown";
 status: "planned"|"confirmed"|"changed"|"cancelled";
 plannedMonths: string[]|null; startDate: string|null; endDate: string|null;
 startAt: string|null; endAt: string|null; timezone: "Asia/Seoul";
 sourceId: string|null; sourceVersionId: string|null;
};
```
실제 DB 제약 03. Source scope(통합/개별/개인), 원문 문자열·precision·확실성 별개. date-only는 KST 달력 일자 기준, start/end 날짜 포함; 기간 계산 시 [start,end+1day)로 내부 비교. datetimes 반개구간 [start,end), 시작·종료 정확성 미확인 시 별도 단일 event. 마감일의 endAt 미확인→날짜 D-Day만, 임의 18/24시 금지. month 배열의 '2월 또는 3월' 등 대안/범위 의미 원문 보존, 실제 연속 기간 아님. 상시/수시는 날짜 없음, 미정과 구분. 취소는 취소 표시 및 알림 제거. 최신 버전만 공식 캘린더, 신청 당시 버전은 신청 내역에 유지.

## 통계 계산
필터된 고유 공고 ID로 KPI/count. 월별 배열이 여러 월이면 월마다 1건, annual distinct 1건. 공식 전체 모집 예산은 원본/공고/사업 단위 확인 후 합산, 같은 사업 총예산·공고예산 중복 방지; NULL 별도. Dashboard의 차트 클릭은 query filter 변경, 히스토리 복원 및 필터 초기화 가능. 실제 마감일 D-Day=KST 날짜 차, 예정은 D-Day 없음. '전체 프로젝트'에서는 동일 공고 중복 제거하되 신청/북마크 추적 count는 별도 정의.

## 인터랙션 & 예외
초기 2027년 연간(데이터 첫 유효연도 UI 기본값이며 코드 하드코딩 금지), 현재 프로젝트 유지. 월 이동·연도 선택·today 버튼. 선택 사업 drawer 닫기/Esc/포커스 복원. 작은 화면 연간 2열, 월간 요약+일정 리스트, 주간 스크롤; 빈 상태는 '확정 일정 없음/예정 N건', 공고 없음과 미수집 구분. loading skeleton, 오류 retry, stale badge, 변경 이력 링크. URL query에 view/year/date/project/filter 보존.
ICS stable UID, date-only DTSTART; DTEND exclusive; 정확 시간 없는 deadline 임의 시각 금지; 취소/변경 sequence, escaping, CRLF. 예정/rolling/unknown 제외 및 내보낼 건수 preview.
