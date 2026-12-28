# 12 · 보안 및 개인정보

2026-12-28 WP-000 보완안(미승인): [설계 검토](16_PHASE0_DESIGN_REVIEW.md)에 자원별 서버/RLS·Storage 이중검증, 공공/개인근거 분리, scan 격리, 감사 append-only 제약을 추가 제안했다. 실제 정책SQL·보존기간·업로드 크기/TTL·법적 검토·CSRF 구현은 미확정이며 운영 또는 실제개인정보 테스트를 수행하지 않았다.

제안 정책(개인정보·기관 운영 관련 최종 규정은 Phase 0 검토/승인). 공식 지원 결정·법률 자문 서비스 아님.

| 역할 | 공개 공고 | 본인/프로젝트 | 편집 | 운영 |
|---|---|---|---|---|
| Guest | 게시만 | 없음 | 없음 | 없음 |
| User | 게시만 | 본인 | 본인 | 없음 |
| Owner | 게시만 | 소유 프로젝트 | 모든 project 업무/역할 | 없음 |
| Editor | 게시만 | 멤버 범위 | 업무/문서, 역할 변경 금지 | 없음 |
| Viewer | 게시만 | 허가된 조회 | 없음 | 없음 |
| Reviewer | 게시+검수 | 개인 자료 기본 금지 | 공고 초안·검수 | 승인/게시 금지 원칙 |
| Admin | 게시+운영 | 개인 자료 기본 금지 | 공고 승인·게시 | 운영 감사 |
| Super Admin | 게시+운영 | 개인 자료 기본 금지 | 관리자 역할 부여 | audit |

SEC-001 Auth 이메일 검증/세션, SEC-002 RLS 모든 사용자/프로젝트 소유 테이블, SEC-003 API session+resource authz, SEC-004 서버 전용 secret, SEC-005 private Storage signed URL/파일 검사, SEC-006 Zod/DB constraints, SEC-007 역할 기반 관리자, SEC-008 audit append-only, SEC-009 AI prompt injection 및 output validation, SEC-010 최소수집·삭제, SEC-011 rate limit, SEC-012 백업·복구.
RLS: profiles.id=auth.uid(); founder/business.owner_id; project owner 또는 authorized membership, viewer select만, editor CRUD 범위, owner role 관리. application/history/checklist/funding/documents/expenses 등 조인으로 project access 확인; storage key 경로에 project id 검증. 소유권 교체/멤버 권한 위임은 영향 확인. 게시된 최신/과거 게시 공고 공개, staged versions/review jobs는 R/A. public source evidence는 게시 버전과 문서 범위만; private project evidence 비공개. RLS 정책 작성 시 service-role 우회를 테스트로 간주하지 않음.
개인정보: 주민등록번호 기본 수집 금지, 생년월일/개업일/소재 필요한 범위, 미제공 UNKNOWN. 민감정보 로그/AI 불필요 전송 금지. 탈퇴 시 확인, 내보내기·삭제 요청 처리·법적 보존 필요 범위 확인, 보존 기간 승인 필요. 업로드 MIME+magic bytes/크기 제한/확장자 허용 목록/격리·악성검사/실패 제거. 다운로드 토큰 수명 제한; 다른 사용자의 문서 URL 접근 거부. 입력 escape, CSRF, XSS/CSP, open redirect 방지, 권한 상승/IDOR 검증.
비밀정보 .env.local 또는 provider secret store, Gitignore, .env.example은 placeholder만. 공급자별 staging/prod 분리. API 비용/일일 quota. 운영계정 admin 권한 부여 감사, 실제 사용자 데이터 테스트 금지. 침해/오류 시 차단·키 교체·영향 조사·복구 승인. 외부 배포 전 security regression 및 restore 검증.


## WP-101 로컬 구현 · 2026-12-29

HttpOnly 세션·CSRF/Origin·nonce CSP·복구 세션 결합·서버 권한/RLS migration의 상세는 [구체 계약](19_WP101_LOCAL_AUTH.md)을 따른다. [실제 검증 결과](../qa/wp101_report.md)의 Auth/SQL/RLS NOT_RUN을 보안 통과로 간주하지 않는다. 원격·운영·개인문서·게시 범위는 승인하지 않는다.
