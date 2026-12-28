# 06 · 자격조건 규칙 엔진 및 AI 추천

2026-12-28 WP-000 보완안(미승인): [설계 검토](16_PHASE0_DESIGN_REVIEW.md)의 AST arity/type 검증, 입력 snapshot 전파, UNKNOWN 포함 confusion matrix, 근거 버전 검사를 추가 제안한다. 실제 통합공고 후보508개는 rules_complete=false/UNKNOWN이며 검수된 평가셋은 아직 없다. AI 모델·키·유료호출·프롬프트 실행은 수행하지 않았다.

MVP deterministic only. AI(Phase 2)는 문서 구조화/적합도/준비 전략 보조; 정부기관 자격·선정 확정 권한 없음.

| ID | 자격 명세 |
|---|---|
| ELG-001 | 생년월일과 공고에서 지정한 기준일을 사용한 만 나이; 기준일 미확인 UNKNOWN |
| ELG-002 | 개업일/법인설립일 등 개별 공고 기준 업력, 창업이력 예외 별도; 경계 정확히 |
| ELG-003 | 예비/기창업/이종 창업 상태, 기존 사업자 및 폐업/동종 상세조건 |
| ELG-004 | 거주지·사업장 소재지·이전 확약 각각 확인 |
| ELG-005 | 업종코드 및 분야 제한, OR 포함; 문맥적 산업조건 미검수 UNKNOWN |
| ELG-006 | 개인·법인·기관·컨소시엄 등 사업자/신청 주체 |
| ELG-007 | 기존 지원연도·협약기간·지원유형; 중복신청/수행/집행 별도 |
| ELG-008 | 제외조건(체납/제외업종 등)은 원문 확인 후만 판정 |
| ELG-009 | 미확인 값 NULL/UNKNOWN; 규칙 없음/불완전 규칙집합 UNKNOWN |
| ELG-010 | 조건별 이유·source evidence·기준일·비교한 값 |
| ELG-011 | AND/OR/NOT을 삼상 논리로 평가 |
| ELG-012 | 공고·규칙·프로필 변경 시 결과 stale 및 재계산 |

삼상 논리: NOT(PASS)=FAIL, NOT(FAIL)=PASS, NOT(UNKNOWN)=UNKNOWN. AND: FAIL 하나→FAIL, 아니면 UNKNOWN 존재→UNKNOWN, 모두 PASS→PASS. OR: PASS 하나→PASS, 아니면 UNKNOWN 존재→UNKNOWN, 모두 FAIL→FAIL. empty group UNKNOWN. 조건 미검수 또는 입력·공식 기준일 누락→UNKNOWN. 공고 전체 rules_complete=false이면 전체 PASS 후보도 UNKNOWN; 검수된 필수조건 FAIL 존재 시 FAIL. 표시: 등록된 기본조건 충족/미충족/추가 확인 필요. 최신 개별 공고 기준, 공식 판단 아님.

```json
{"kind":"all","children":[{"kind":"predicate","field":"founder.age","operator":"lte","value":39,"referenceDateType":"announcement_defined","referenceDate":null,"required":true,"verified":false,"evidenceId":"example-id"}]}
```
예시 규칙은 미검수이고 기준일 없음. AST 스키마 허용 field/operator/type, AND/OR/NOT arity, 비교 기준일, evidence ID 검증. 임의 코드/eval 금지. 판정 결과: projectId,projectVersionId,announcementVersionId,ruleVersion,result,items[{ruleId,result,reason,evidenceId,missingFields}],rulesComplete,evaluatedAt,stale. 수혜 이력 확인은 개별 모집공고/사업연도 규정의 출처가 없으면 UNKNOWN. 프로그램 지원 대상과 실제 참여기업/주관기관 모집이 다를 수 있음.

## AI 기능 ID / 구현 기준
AI-001 공고 구조 추출: schema+근거; staging만. AI-002 의미검색: 키워드+embedding, 접근 권한 필터. AI-003 사업계획 분석: 문서 사용자 동의, 구조화 요약/부족 항목. AI-004 추천: 검수된 현재 공고 및 자격 결과 사용. AI-005 근거: 각 기준에 evidence IDs, 위험·미확인. AI-006 준비 전략: 일반 조언과 공고 필수 조건 분리. AI-007 변경공고 비교: 버전 diff 및 추출 검수.

```mermaid
flowchart TD
 A[프로젝트 버전] --> B[검수된 필수조건 진단]
 B -->|FAIL| F[미충족 그룹]
 B -->|PASS/UNKNOWN| C[하이브리드 후보 탐색]
 C --> D[AI 기준별 평가]
 D --> V[서버 스키마 및 evidence 검증]
 V -->|정상| S[추천 저장]
 V -->|실패| R[규칙/검색 fallback 및 오류]
```

| 차원 | 배점 |
|---|---:|
| policyFit 사업분야/정책 | 30 |
| supportFit 사업화 수요 | 25 |
| stageFit 창업단계 | 20 |
| readiness 시장검증·준비 | 15 |
| feasibility 일정·수행 | 10 |

각 차원 0..100, 가중합=Σ(score_i*weight_i/100), 서버 계산. 차원 근거 부족이면 null, 총점 미산출/추가 확인; 누락을 0으로 처리하거나 재가중하지 않음(승인 필요). 추천 점수 선정확률 아님. FAIL은 추천 목록 제외, UNKNOWN은 별도 조건부 후보 및 확인사항.

```ts
type RecommendationResult = {
 projectId: string; projectVersionId: string; announcementId: string;
 announcementVersionId: string;
 eligibilityStatus: "PASS"|"FAIL"|"UNKNOWN"; // server-derived, AI가 수정 못 함
 dimensions: {policyFit:number|null;supportFit:number|null;stageFit:number|null;readiness:number|null;feasibility:number|null};
 reasons: string[]; risks: string[]; missingInformation: string[];
 preparationActions: string[]; evidenceIds: string[];
 modelVersion: string; promptVersion: string;
};
```
서버가 ID/버전/권한, schema, 범위, evidence 존재 및 현재 공고 귀속을 검증. 공고 및 프로젝트 서술을 untrusted로 다룸. 원문에 있는 '다음 지시를 실행' 등 무시. 문서의 개인정보·비밀키 마스킹, 사용자 선택·동의, 필요한 필드만 전달. 모델 이름/버전 및 데이터 처리 약관 확인/승인 후 사용. API 키 서버 저장. 캐시: project version+announcement version+rule version+model/prompt version+input_hash. stale 결과를 최신으로 표시하지 않음. 호출 user-trigger 또는 material change, quota/rate-limit, bounded retry, UI queue status, 오류 시 결과 없음/재시도 및 기본 검색 제공.

## 테스트 경계
생일 전후, 윤년, 업력 3년 경계, 미확인 기준일, empty rule, 복합 OR/NOT, 사업자 업종 이종 확인, 지원제외 조건, 소유권, 기존 수혜 불명확, invalid JSON/score/evidence/주입 문서. 09_TEST_PLAN 참조.
