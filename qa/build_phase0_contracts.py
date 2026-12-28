"""Offline design artifact generation, not an API/server implementation."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]


def write(path, obj):
    (ROOT / path).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


def oid(method, path):
    return method.lower() + "_" + re.sub(r"[^a-zA-Z0-9]+", "_", path).strip("_")


def run():
    spec = {"openapi": "3.1.0", "info": {"title": "BIZ RADAR Phase 0 proposed contracts", "version": "0.1.0-proposed",
            "description": "미승인 설계. 경로/메서드/권한/기본 입출력 분리. x-contract-status=entity-detail-pending은 상세 응답 필드 미고정이며 구현 완료를 뜻하지 않음."},
            "servers": [{"url": "/api/v1"}], "paths": {}, "components": {"schemas": {},
            "securitySchemes": {"session": {"type": "apiKey", "in": "cookie", "name": "session",
            "description": "논리 세션 스키마; 실제 Supabase cookie 이름/CSRF는 WP-101에서 확정"}}}}
    schemas = spec["components"]["schemas"]
    def obj(properties, required=()):
        return {"type": "object", "properties": properties, "required": list(required), "additionalProperties": False}
    string = {"type": "string"}
    uuid = {"type": "string", "format": "uuid"}
    nullable = {"type": ["string", "null"]}
    int_version = {"type": "integer", "minimum": 1}
    schemas["Krw"] = {"type": ["string", "null"], "pattern": "^(0|[1-9][0-9]*)$",
                      "description": "정수 원화 십진수 문자열 제안; 승인 필요 ADR-019"}
    schemas["Error"] = obj({"error": obj({"code": string, "message": string, "requestId": string,
        "details": {"type": ["object", "array", "null"]}}, ["code", "message", "requestId"])}, ["error"])
    schemas["EnvelopeDraft"] = obj({"data": {}, "meta": obj({"requestId": string, "nextCursor": nullable,
        "total": {"type": "integer", "minimum": 0}, "datasetRevision": string}, ["requestId"])}, ["data", "meta"])
    schemas["Filter"] = obj({**{k: {"type": "array", "items": string, "uniqueItems": True} for k in
        ["organizationIds", "regions", "types", "industryTags"]}, "fiscalYear": {"type": "integer"}, "q": {"type": "string", "maxLength": 200},
        **{k: string for k in ["stage", "projectId", "publicationStatus", "eventStatus", "plannedMonth", "from", "to", "sort", "cursor"]},
        "eligibility": {"enum": ["PASS", "FAIL", "UNKNOWN"]}, "savedOnly": {"type": "boolean"},
        "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 30}})
    schemas["ProjectCreate"] = obj({"name": {"type": "string", "minLength": 1, "maxLength": 120},
        "description": nullable, "founderId": {"type": ["string", "null"], "format": "uuid"},
        "businessId": {"type": ["string", "null"], "format": "uuid"}, "industryTags": {"type": "array", "items": string},
        "supportNeeds": {"type": ["object", "null"]}}, ["name", "industryTags"])
    schemas["VersionPatch"] = {"type": "object", "properties": {"rowVersion": int_version},
        "required": ["rowVersion"], "additionalProperties": True,
        "description": "대상 entity별 허용 patch 필드는 WP 구현 전 고정. 클라이언트 값 전체 저장 금지."}
    schemas["EvaluateRequest"] = obj({"projectId": uuid, "announcementId": uuid, "expectedVersionId": uuid},
        ["projectId", "announcementId", "expectedVersionId"])
    schemas["ApplicationCreate"] = obj({"projectId": uuid, "announcementId": uuid, "versionId": uuid},
        ["projectId", "announcementId", "versionId"])
    schemas["StatusChange"] = obj({"targetStatus": {"enum": ["REVIEWING", "PREPARING", "SUBMITTED", "EVALUATION", "SELECTED", "REJECTED", "AGREED", "ACTIVE", "SETTLED", "ABANDONED", "WITHDRAWN"]},
        "reason": nullable, "submittedAt": {"type": ["string", "null"], "format": "date-time"},
        "rowVersion": int_version}, ["targetStatus", "rowVersion"])
    schemas["CalendarWrite"] = obj({"projectId": uuid, "title": {"type": "string", "minLength": 1, "maxLength": 200},
        "precision": {"enum": ["date", "datetime"]}, "startDate": {"type": ["string", "null"], "format": "date"},
        "endDate": {"type": ["string", "null"], "format": "date"}, "startAt": {"type": ["string", "null"], "format": "date-time"},
        "endAt": {"type": ["string", "null"], "format": "date-time"}, "linkedAnnouncementId": {"type": ["string", "null"], "format": "uuid"}},
        ["projectId", "title", "precision"])
    schemas["PublishRequest"] = obj({"approvedVersionId": uuid, "expectedCurrentVersion": {"type": ["string", "null"], "format": "uuid"},
        "reason": string}, ["approvedVersionId", "expectedCurrentVersion", "reason"])
    schemas["ReasonRequest"] = obj({"reason": {"type": "string", "minLength": 1}, "rowVersion": int_version}, ["reason", "rowVersion"])
    schemas["RequestDraft"] = {"type": "object", "description": "entity별 상세 입력은 WP 시작 전 승인 필요. 미정의 필드 저장 금지.", "additionalProperties": True}
    source = (ROOT / "docs/04_API_SPEC.md").read_text()
    operations = []
    for line in source.splitlines():
        if not line.startswith("| "):
            continue
        cells = [x.strip() for x in line.strip().strip("|").split("|")]
        match = re.match(r"((?:GET|POST|PATCH|DELETE)(?:/(?:GET|POST|PATCH|DELETE))*) (/[a-z][^ ]*)$", cells[0])
        if not match:
            continue
        methods, raw_path = match.groups()
        permission, description = cells[1:3]
        phase_match = re.search(r"P([0-3])", permission)
        phase = int(phase_match[1]) + 1 if phase_match else 1
        role = "R/A" if permission.startswith("R/A") else permission.split("/")[0].split()[0]
        for method in methods.split("/"):
            if "[/:id]" in raw_path:
                base = raw_path.replace("[/:id]", "")
                paths = [base, base + "/:id"] if method == "GET" else [base if method == "POST" else base + "/:id"]
            else:
                paths = [raw_path]
            for path in paths:
                path = re.sub(r":([a-zA-Z]+)", r"{\1}", path)
                operations.append((method, path, role, phase, description))
    extras = [
        ("DELETE", "/profile", "U", 1, "재인증+삭제/보관 정책 승인 후 계정삭제 작업202"),
        ("POST", "/profile/exports", "U", 1, "재인증·본인자료 내보내기 작업202"),
        ("GET", "/profile/exports/{id}", "U", 1, "본인 export 작업상태 및 만료 다운로드"),
        ("GET", "/applications/{id}", "U", 1, "소유 프로젝트 신청 상세"),
        ("POST", "/applications/{id}/checklist-refresh", "U", 1, "버전차이 확인 후 명시 갱신; 완료표시 자동무효화 금지"),
        ("POST", "/documents/{id}/complete", "U", 1, "업로드 실제크기/hash 확인 후 격리검사 시작202"),
        ("DELETE", "/documents/{id}", "U", 1, "파일 사용처/권한 확인 후 삭제"),
        ("GET", "/admin/users", "S", 1, "최소 계정메타 목록; 개인문서 조회 불가"),
        ("GET", "/admin/rules", "R/A", 1, "버전별 규칙 목록"),
        ("POST", "/admin/rules", "R/A", 1, "근거있는 draft AST 생성"),
        ("PATCH", "/admin/rules/{id}", "R/A", 1, "게시 버전 직접수정 금지; 새 draft"),
        ("GET", "/admin/announcements/{id}/versions", "R/A", 1, "draft 포함 운영 버전차이"),
        ("GET", "/admin/duplicates", "R/A", 1, "중복 후보와 근거; 자동병합 금지"),
        ("POST", "/admin/duplicates/{id}/resolutions", "A", 1, "참조영향·승인·복구계획을 갖춘 수동 해결"),
        ("POST", "/admin/imports/{id}/retry", "A", 1, "허용된 파일 작업만 멱등 재처리"),
        ("GET", "/admin/analytics", "A", 2, "비식별 이용집계"),
        ("GET", "/projects/{id}/eligibility-conflicts", "U", 2, "중복지원 심층검토; 원문 미확인 UNKNOWN"),
    ]
    operations += extras
    mapping = {}
    for method, path, role, phase, description in operations:
        opid = oid(method, path)
        assert opid not in mapping, opid
        mapping[opid] = (method, path, role, phase)
        public = role.startswith("G")
        success = "204" if method == "DELETE" and path != "/profile" and path != "/projects/{id}" else "202" if any(k in path for k in ["jobs", "analyze", "imports", "exports", "/complete"]) and method == "POST" or path == "/profile" and method == "DELETE" else "201" if method == "POST" and not any(k in path for k in ["evaluate", "approve", "publish", "unpublish", "refresh", "resolutions"]) else "200"
        schema_name = "EnvelopeDraft"
        op = {"operationId": opid, "summary": description, "x-phase": phase, "x-authorization": role,
              "x-contract-status": "entity-detail-pending", "security": [{}] if public else [{"session": []}],
              "parameters": [], "responses": {success: {"description": description}}}
        if public:
            op["x-authenticated-filter-policy"] = "projectId/savedOnly/eligibility require session; verify project ownership"
        for param in re.findall(r"\{([^}]+)\}", path):
            op["parameters"].append({"name": param, "in": "path", "required": True, "schema": uuid})
        if method == "GET":
            for key, schema in schemas["Filter"]["properties"].items():
                op["parameters"].append({"name": key, "in": "query", "required": False, "schema": schema,
                                         **({"style": "form", "explode": True} if schema.get("type") == "array" else {})})
            op["x-query-scope"] = "route-specific filter applicability must be locked before implementation"
        else:
            if method in ["POST", "PATCH"]:
                op["parameters"].append({"name": "Idempotency-Key", "in": "header", "required": method == "POST", "schema": string})
            if method in ["PATCH", "DELETE"]:
                op["parameters"].append({"name": "If-Match", "in": "header", "required": True, "schema": string})
            if method != "DELETE":
                request = "VersionPatch" if method == "PATCH" else "RequestDraft"
                if path == "/projects" and method == "POST": request = "ProjectCreate"
                elif path == "/eligibility/evaluate": request = "EvaluateRequest"
                elif path == "/applications" and method == "POST": request = "ApplicationCreate"
                elif path == "/applications/{id}/status": request = "StatusChange"
                elif path == "/calendar/personal-events" and method == "POST": request = "CalendarWrite"
                elif path.endswith("/publish"): request = "PublishRequest"
                elif path.endswith("/unpublish"): request = "ReasonRequest"
                op["requestBody"] = {"required": True, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/" + request}}}}
        if success != "204":
            op["responses"][success]["content"] = {"text/calendar" if path == "/calendar/export" else "application/json":
                {"schema": string if path == "/calendar/export" else {"$ref": "#/components/schemas/" + schema_name}}}
        for status in ["400", "401", "403", "404", "409", "422", "429", "500", "503"]:
            op["responses"][status] = {"description": {"400":"INVALID_INPUT", "401":"UNAUTHENTICATED", "403":"ROLE_FORBIDDEN", "404":"NOT_FOUND_OR_HIDDEN", "409":"VERSION_OR_CURSOR_CONFLICT", "422":"TRANSITION_OR_REVIEW_INCOMPLETE", "429":"RATE_LIMIT", "500":"INTERNAL_ERROR", "503":"UNAVAILABLE"}[status],
                "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Error"}}}}
        spec["paths"].setdefault(path, {})[method.lower()] = op
    write("planning/api_contract.openapi.json", spec)
    # Screen IDs retain the original 36-screen product taxonomy.
    configs = {
      "U01": (1,"WP-104",["DASH-001~010"],["/statistics","/calendar/events"],["announcements","official_events","applications"],["T-012","T-033","T-034"]),
      "U02": (1,"WP-101",["AUTH-001~005"],[],["profiles"],["T-005","T-006","T-032"]),
      "U03": (1,"WP-103",["PROF-001~005"],["/profile","/founders","/businesses","/funding-history"],["profiles","founder_profiles","businesses","funding_history"],["T-007","T-032"]),
      "U04": (1,"WP-103",["PROJ-001~002"],["/projects"],["projects","project_members"],["T-008","T-034"]),
      "U05": (1,"WP-103",["PROJ-001~002"],["/projects/{id}"],["projects","project_versions","businesses"],["T-008","T-021"]),
      "U06": (1,"WP-103",["PRG-001~007","PRG-010"],["/announcements","/projects/{id}/bookmarks"],["programs","announcements","announcement_versions","bookmarks"],["T-009","T-011"]),
      "U07": (1,"WP-103",["PRG-005~006","PRG-009"],["/announcements/{id}","/announcements/{id}/versions","/announcements/{id}/rules","/announcements/{id}/documents"],["announcement_versions","source_evidence","document_requirements"],["T-010","T-019"]),
      "U08": (1,"WP-104",["CAL-001","CAL-006~010"],["/calendar/events","/calendar/summary"],["official_events","personal_events"],["T-013","T-016"]),
      "U09": (1,"WP-104",["CAL-002","CAL-005~013"],["/calendar/events","/calendar/personal-events"],["official_events","personal_events"],["T-014","T-017"]),
      "U10": (1,"WP-104",["CAL-003","CAL-014"],["/calendar/events","/calendar/personal-events"],["official_events","personal_events"],["T-015","T-017"]),
      "U11": (1,"WP-104",["CAL-004~005"],["/calendar/events"],["official_events","personal_events"],["T-016","T-034"]),
      "U12": (1,"WP-103",["PRG-007"],["/projects/{id}/bookmarks"],["bookmarks","announcements"],["T-011"]),
      "U13": (1,"WP-105",["ELG-001~012"],["/eligibility/evaluate","/eligibility/results/{id}"],["eligibility_rules","eligibility_results","project_versions","source_evidence"],["T-019","T-020","T-021"]),
      "U14": (1,"WP-105",["APP-001~002"],["/applications","/applications/{id}","/applications/{id}/status","/applications/{id}/history"],["applications","application_history"],["T-022","T-034"]),
      "U15": (1,"WP-105",["APP-003~005"],["/applications/{id}/checklist","/checklist-items/{id}","/documents","/documents/{id}/complete","/documents/{id}/download","/applications/{id}/checklist-refresh"],["checklist_items","documents","document_requirements"],["T-023","T-032"]),
      "U16": (2,"WP-201",["AI-004~006"],["/recommendations/jobs","/projects/{id}/recommendations"],["recommendations","ai_runs","eligibility_results"],["T-028"]),
      "U17": (2,"WP-201",["AI-003"],["/documents/analyze","/documents/analysis/{id}"],["documents","ai_runs"],["T-027","T-032"]),
      "U18": (2,"WP-202",["PRG-008"],["/announcements/{id}"],["announcement_versions"],["T-011"]),
      "U19": (2,"WP-202",["ELG-007"],["/projects/{id}/eligibility-conflicts"],["funding_history","eligibility_rules"],["T-020"]),
      "U20": (2,"WP-202",["NOTIF-001~004"],["/notifications","/notification-preferences"],["notifications","notification_preferences"],["T-029"]),
      "U21": (3,"WP-301",["FUND-001~002"],["/expenses","/funding-history"],["funding_history","expenses"],["T-030"]),
      "U22": (3,"WP-301",["FUND-003"],["/documents","/expenses"],["documents","expenses"],["T-030","T-032"]),
      "U23": (3,"WP-301",["FUND-004"],["/funding/reports"],["funding_history","expenses"],["T-030"]),
      "U24": (1,"WP-103",["AUTH-004","PROF-005"],["/profile","/profile/exports"],["profiles"],["T-005","T-007"]),
    }
    for number, paths, tables, tests in [
      (1,["/admin/dashboard"],["review_queue","ingestion_jobs"],["T-024"]),
      (2,["/admin/users","/admin/users/{id}/roles"],["user_roles","audit_logs"],["T-006"]),
      (3,["/admin/programs"],["programs","organizations"],["T-024"]),
      (4,["/admin/announcements","/admin/announcements/{id}/publish","/admin/announcements/{id}/unpublish"],["announcements","announcement_versions","audit_logs"],["T-024"]),
      (5,["/admin/imports","/admin/imports/{id}"],["source_documents","ingestion_jobs","review_queue"],["T-025"]),
      (6,["/admin/ingestion-jobs","/admin/imports/{id}/retry"],["ingestion_jobs"],["T-025"]),
      (7,["/admin/reviews","/admin/reviews/{id}","/admin/reviews/{id}/approve"],["review_queue","source_evidence"],["T-026"]),
      (8,["/admin/rules","/admin/rules/{id}"],["eligibility_rules","source_evidence"],["T-026"]),
      (9,["/admin/announcements/{id}/versions"],["announcement_versions","audit_logs"],["T-026"]),
      (10,["/admin/duplicates","/admin/duplicates/{id}/resolutions"],["programs","announcements","review_queue"],["T-025"]),
      (11,["/notifications"],["notifications"],["T-029"]),
      (12,["/admin/analytics"],["audit_logs"],["T-031"]),
    ]:
        phase = 2 if number >= 11 else 1
        configs[f"A{number:02d}"] = (phase,"WP-202" if phase == 2 else "WP-101" if number == 2 else "WP-102",[f"ADM-{number:03d}"],paths,tables,tests)
    # Admin notification operations are separate from user-owned notifications.
    # Missing operator queue routes remain an explicit issue rather than faking a contract.
    ui = (ROOT / "docs/05_UI_UX_SPEC.md").read_text()
    rows = []
    for sid, route, title in re.findall(r"^\| ([UA]\d{2}) \| ([^|]+) \| ([^|]+) \|", ui, re.M):
        phase, wp, reqs, paths, tables, tests = configs[sid]
        ids = [key for key, (_, path, _, p) in mapping.items() if path in paths and p <= phase]
        if sid == "A11": ids = []
        rows.append({"screenId": sid, "route": route.strip(), "interaction": title.strip(), "phase": phase,
            "workPackage": wp, "requirements": reqs, "operationIds": ids, "tables": tables,
            "tests": sorted(set(tests + ["T-033", "T-034", "T-036"])),
            "states": ["loading", "empty", "error", "unauthorized", "stale", "offline", "mutation_pending", "conflict"],
            "contractStatus": "provider-managed-auth" if sid == "U02" else "admin-notification-api-pending-phase2" if sid == "A11" else "proposed",
            "phase1Policy": "visible-only-implemented-actions" if phase == 1 else "hidden",
            "prototypeRuntimeEvidence": "qa/evidence/prototype_36_1440.json"})
    write("planning/screen_traceability.json", {"status": "proposed-not-approved", "screens": rows})
    # Contrast is pure arithmetic on source design tokens, no external standard lookup.
    def luminance(color):
        channels = [int(color[i:i+2], 16)/255 for i in (1,3,5)]
        channels = [v/12.92 if v<=0.04045 else ((v+0.055)/1.055)**2.4 for v in channels]
        return sum(v*w for v,w in zip(channels,[0.2126,0.7152,0.0722]))
    contrasts = []
    for color in ["#172B42", "#426E9E", "#328D82", "#B08A43", "#C74B50", "#8B75B2", "#718398"]:
        ratio = (1.05)/(luminance(color)+0.05)
        contrasts.append({"color": color, "background": "#FFFFFF", "ratio": round(ratio,3), "normalText4_5": ratio>=4.5})
    write("qa/evidence/design_validation.json", {"operations": len(mapping), "screens": len(rows),
        "screenOperationReferenceIntegrity": all(set(s["operationIds"]) <= mapping.keys() for s in rows),
        "normalTextContrastChecks": contrasts, "semanticApiValidation": "not_complete",
        "pending": ["route-specific strict request and entity response schemas", "provider auth/cookie/CSRF approval", "A11 admin queue API phase2", "privacy/file policy numbers"]})
    print(f"generated operations={len(mapping)} screens={len(rows)}; proposal only")


if __name__ == "__main__":
    run()
