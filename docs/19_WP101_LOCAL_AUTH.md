# WP-101 로컬 실행 및 인증·권한 계약

2026-12-29 · 조건부 승인 범위 AUTH-001~005 / ADM-002. **구현 진행, 실제 로컬 Auth/RLS 검증은 실행기 승인 대기**. 공고 데이터의 검수·보류 상태는 변경하지 않는다.

## 실행

기존 Node22.22.3 사용. pnpm은 시스템 전역에 설치하지 않고 프로젝트 내부 도구로 사용한다.

```sh
npm install --prefix .tools/pnpm --no-package-lock --ignore-scripts --no-audit --no-fund pnpm@10.34.10
sh scripts/pnpm.sh install --frozen-lockfile --store-dir .cache/pnpm-store
sh scripts/pnpm.sh dev
```

앱 주소는 `http://127.0.0.1:3000`. 환경이 없는 상태에서도 시작/로그인/가입/복구 화면을 확인할 수 있다. 인증 미설정 시 폼에 서비스 준비 상태를 표시하고 제출을 비활성화한다. 가짜 로그인·저장 성공은 반환하지 않는다.

현재 `planning/wp101_environment.json`은 approved=false다. 공식 Supabase CLI native runtime은 실험 기능이므로 사용 범위를 확인 중이며 **아직 기동·서비스 바이너리 준비를 실행하지 않았다**. 시스템 Docker 설치나 원격 Supabase 프로젝트도 만들지 않았다. native 사용 승인 후에만 승인 기록과 experimental.stack을 갱신하고 다음 순서로 실행한다.

```sh
sh scripts/pnpm.sh db:start
sh scripts/pnpm.sh db:migrate
sh scripts/pnpm.sh db:fixtures
sh scripts/pnpm.sh dev
```

로컬 CLI 상태·DB·바이너리는 `.cache/supabase`, 접속 값은 무시된 `.env.local`, 합성 계정 자격정보는 무시된 `.cache/auth-fixtures.json`에 둔다. CLI telemetry는 끄고 원시 접속 요약을 출력하거나 QA 로그에 저장하지 않는다. 실제 계정·개인정보·공고 원본은 seed에 넣지 않는다. CLI db reset/destroy는 제공하지 않는다. stop은 데이터를 유지한다.

## 버전과 지원 확인

실제 고정값은 [package.json](../package.json)과 [pnpm lock](../pnpm-lock.yaml), 확인 결과는 QA의 의존성 목록을 따른다. Next16.5.3 / React19.3.1 / TypeScript5.9.3 / Supabase SSR0.12.7·JS2.121.0 / CLI3.8.0 / pnpm10.34.10. 기존 Node22는 Next 및 JS SDK의 엔진 범위에 맞는다. TypeScript7은 Next ESLint 생태계의 `<6.1` 범위에 맞지 않아 선택하지 않았다. 지원 종료된 ESLint9와 호환되지 않는 플러그인 묶음 대신 ESLint10·typescript-eslint8.77·Next 공식 플러그인을 사용하고 접근성은 실제 브라우저 axe로 추가 검사한다.

확인 출처: [Next 설치](https://nextjs.org/docs/app/getting-started/installation), [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [로컬 실행](https://supabase.com/docs/guides/local-development), [native runtime과 한계](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes), npm registry의 해당 버전/engines/peerDependencies/license. 설치는 프로젝트 의존성에 한정했다. 글로벌 도구 업그레이드·운영 배포는 하지 않는다.

## 인증 경계

- Supabase SDK는 서버에서만 사용한다. API는 `getUser()`로 검증한 사용자와 DB의 현재 역할을 확인한다. getSession의 user나 클라이언트가 보낸 role/metadata를 권한 근거로 사용하지 않는다.
- SSR 인증 쿠키는 HttpOnly/SameSite=Lax이며 SDK의 청크 저장과 갱신을 사용한다. 브라우저 SDK에 토큰을 노출하지 않는다. 현재는 HTTP loopback 전용이므로 secure=false이며 원격/HTTPS 배포용 설정이 아니다. 원격 Supabase URL·service/secret key를 publishable-key 자리에 넣으면 차단한다.
- 모든 변경은 설정된 Origin 확인, cross-site 차단, HttpOnly CSRF 쿠키와 헤더 비교, strict Zod 입력을 적용한다. 추가 signup role 필드는 거부한다. body는 4KiB를 초과하면413이다.
- 가입은 실제 제공자 메일 확인을 필요로 한다. 복구 메일은 계정 존재 여부에 따라 응답 문구를 구분하지 않는다. 실제 메일은 로컬 mailbox로만 처리한다.
- 기본 메일은 PKCE `/auth/callback`으로 교환하고 SDK의 공개 PASSWORD_RECOVERY 이벤트로 복구 흐름을 구분한다. 선택적 커스텀 템플릿의 `/auth/confirm` OTP 검증 경로도 있다. token/hash/code는 최종 주소에 남기지 않는다. CLI native의 커스텀 content_path 템플릿 한계 때문에 기본 PKCE 템플릿을 사용한다.
- 비밀번호 재설정은 검증된 사용자 + 서명된10분 복구 쿠키 + 같은 제공자 session_id가 모두 필요하다. 일반 로그인만으로 복구 API를 사용할 수 없다. 성공 후 세션 종료·복구 쿠키 제거를 수행한다.
- Next Proxy는 갱신·경로 접근을 처리하며 페이지와 API에서도 다시 권한을 확인한다. 보호 HTML/API는 private/no-store, HTML에는 요청별 CSP nonce를 적용한다. production script-src에 unsafe-inline/unsafe-eval을 넣지 않는다. 개발 HMR의 unsafe-eval은 development에서만 허용한다.
- Next의 agentRules/agentUpgrade 자동 문서 변경은 끄고 원본 AGENTS.md를 정확히 보존한다. 요청 URL에 인증 code/token이 기록되지 않도록 개발 incoming-request 로그를 끈다.

## DB와 운영 권한

[마이그레이션](../supabase/migrations/20261229000100_auth_foundation.sql)은 public.profiles/user_roles/audit_logs와 app_private의 제한된 helper를 정의한다. 개인 프로필은 본인만 조회/수정하고, 운영역할이 있어도 다른 사람의 프로필 상세를 조회하지 못한다. 프로필의 role revision·ID·timestamp는 일반 사용자가 변경할 수 없다.

계정 목록은 super-admin만 ID/생성일/메일확인 여부/역할/revision을 읽는다. 이메일·생년·개인 프로필은 목록에서 제외한다. reviewer/admin은 역할을 부여할 수 없으며 super-admin도 자기 역할을 이 경로로 변경할 수 없다. user_roles 직접 쓰기 권한은 없다.

역할 변경 RPC는 actor/target 행을 일정한 순서로 잠근 후 현재 DB 역할을 검사한다. 기대 access_revision 검증→역할 변경→revision 증가→감사 append를 한 트랜잭션으로 처리한다. stale409, 권한403, 대상없음404를 구분한다. 감사로그 UPDATE/DELETE는 일반 사용자뿐 아니라 trigger로도 거부한다. 실제 개인 계정 삭제·법적 보관은 이 단계에 없고 후속 정책 검토가 필요하다.

db:migrate는 전용 로컬 PostgreSQL만 허용하고 파일 checksum을 기록한다. 이미 적용된 파일 내용이 바뀌면 실패하며 새 forward migration이 필요하다. CLI 자동 migration/seed는 꺼 두어 명시적인 스크립트만 실행한다. private.schema_migrations는 업무 테이블이 아닌 로컬 마이그레이션 bookkeeping이다. 운영/원격 마이그레이션과 DB 리셋은 실행하지 않는다.

## 계약과 테스트

[WP-101 OpenAPI](../planning/wp101.openapi.json)는 실제 구현한12개 operation의 strict 입출력·CSRF·쿠키·If-Match·오류를 기술한다. 원안97개 전체를 구현 또는 승인했다는 뜻이 아니다. U02/A02와의 바인딩은 화면 추적표의 wp101OperationIds다.

```sh
sh scripts/pnpm.sh typecheck
sh scripts/pnpm.sh lint
sh scripts/pnpm.sh test
sh scripts/pnpm.sh test:integration
sh scripts/pnpm.sh test:e2e
sh scripts/pnpm.sh build
sh scripts/pnpm.sh test:data-hold
```

integration은 실제 로컬 Auth/DB 및 합성 fixture가 없으면 exit2/NOT_RUN으로 종료한다. E2E는 환경 미준비 시 실제 인증3개를 명시적으로 skip한다. 이 결과를 PASS로 기록하지 않는다. 브라우저 설치는 자동으로 하지 않고 기존 Chrome for Testing 또는 지정한 executable을 사용한다. trace·인증 storageState·자격정보는 QA 산출물/Git에 저장하지 않는다.

현재 실제 결과·남은 조건은 [WP-101 보고서](../qa/wp101_report.md)를 참조한다. WP-102, 병합, 외부 서비스·배포는 승인 범위 밖이다.
