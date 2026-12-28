"""Assert reproducibility and safety invariants, NOT business/human approval."""
from pathlib import Path
from collections import Counter
import hashlib
import importlib.util
import json
import subprocess
import sys
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "qa"))
from phase0_analyze import budget, schedule


def load(path):
    return json.loads((ROOT/path).read_text())


def rows(path):
    return [json.loads(x) for x in (ROOT/path).read_text().splitlines()]


def digest(path):
    return hashlib.sha256((ROOT/path).read_bytes()).hexdigest()


def run():
    checks = []
    def check(name, condition):
        assert condition, name
        checks.append({"name": name, "status": "PASS"})
    manifest = load("data/manifests/reconciliation.json")
    tracked = list(manifest["artifacts"]) + ["data/manifests/reconciliation.json", "planning/api_contract.openapi.json", "planning/screen_traceability.json"]
    before = {p: digest(p) for p in tracked}
    proc = subprocess.run([sys.executable, str(ROOT/"qa/phase0_analyze.py")], capture_output=True, text=True)
    check("analyzer second run exit 0", proc.returncode == 0)
    proc2 = subprocess.run([sys.executable, str(ROOT/"qa/build_phase0_contracts.py")], capture_output=True, text=True)
    check("contract generator second run exit 0", proc2.returncode == 0)
    check("deterministic data/evidence/contracts output bytes", before == {p: digest(p) for p in tracked})
    sources = load("data/manifests/sources.json")
    check("all 4 source hashes and sizes unchanged", all(digest(s["path"]) == s["sha256"] and (ROOT/s["path"]).stat().st_size == s["bytes"] for s in sources))
    raw = rows("data/staging/raw_rows.jsonl")
    programs = rows("data/validated/programs.jsonl")
    anns = rows("data/validated/announcements.jsonl")
    issues = rows("data/rejected/issues.jsonl")
    raw_ids = {r["rawRowId"] for r in raw}
    p_ids = {p["id"] for p in programs}
    a_ids = {a["id"] for a in anns}
    check("every physical row has one unique trace ID", len(raw_ids) == len(raw) == sum(s["rows"] for s in manifest["sheets"]))
    check("all physical row classes known", all(r["classification"] in {"header","section","numbered","announcement_continuation","target_continuation"} for r in raw))
    check("20 headers/sections + 522 numbered + 7 continuation = 549", Counter(r["classification"] for r in raw) == Counter(header=4,section=16,numbered=522,announcement_continuation=5,target_continuation=2))
    check("program/announcement/source references exist", all(set(p["rawRowIds"]) <= raw_ids and set(p["announcementIds"]) <= a_ids for p in programs) and all(a["programId"] in p_ids and set(a["rawRowIds"]) <= raw_ids for a in anns))
    check("raw to derived links reversible", all(set(r["programIds"]) <= p_ids and set(r["announcementIds"]) <= a_ids for r in raw) and all(r["rawRowId"] in next(p["rawRowIds"] for p in programs if p["id"]==pid) for r in raw for pid in r["programIds"]))
    check("program and announcement IDs unique", len(p_ids)==len(programs) and len(a_ids)==len(anns))
    check("all issue IDs unique and source row refs valid", len({i["issueId"] for i in issues})==len(issues) and all(i["rawRowId"] is None or i["rawRowId"] in raw_ids for i in issues))
    check("no approval/published/rules-complete manufactured", all(p["publishable"] is False and p["reviewStatus"]=="review_pending" and p["verifiedAt"] is None for p in programs) and all(a["publishable"] is False and a["rulesComplete"] is False and a["eligibilityResult"]=="UNKNOWN" and a["publicationStatus"]=="draft" for a in anns))
    check("every nonempty textual field located in matched PDF page", manifest["observed"]["fieldTextMatches"] == manifest["observed"]["fieldComparisons"])
    coverage = rows("qa/evidence/pdf_page_coverage.jsonl")
    check("all PDF pages inventoried and all detail pages linked", len(coverage)==manifest["observed"]["pdfPages"] and all(p["matchedRowIds"] for p in coverage if p["role"]=="detail"))
    check("all source cells have explicit addresses and merge provenance", all(c["address"] and c["effectiveFrom"] for r in raw for c in r["cells"].values()))
    sample = budget("4,221 (4,411)")
    check("Decimal scopes: 4221/4411 eok to KRW", sample["recruitment"]["krw"]==422100000000 and sample["total"]["krw"]==441100000000)
    check("Decimal zero/dash/nonbudget distinct", budget("0 (0.8)")["recruitment"]=={"krw":0,"kind":"zero","reason":None} and budget("- (비예산)")["total"]["kind"]=="non_budget" and budget("- (2)")["recruitment"]["krw"] is None)
    check("Decimal fraction source 0.528 eok exact", budget("0.528 (0.528)")["total"]["krw"]==52800000)
    check("cross-year month preserved", schedule("’26.12월")["plannedMonths"]==["2026-12"])
    check("alternative month semantics preserved", schedule("’27.2월 또는 3월")["semantics"]=="alternative" and schedule("’27.2월 또는 3월")["plannedMonths"]==["2027-02","2027-03"])
    check("month range never exact date", schedule("’27.2~4월")["startDate"] is None and len(schedule("’27.2~4월")["plannedMonths"])==3)
    check("conditional rolling/uncertain month retained", schedule("공실 발생 시")["precision"]=="rolling" and schedule("’27.3월(미정)")["precision"]=="unknown")
    check("exact annual literal is not confirmed application", schedule("’26.11.11.~12.11.")["status"]=="planned" and schedule("’26.11.11.~12.11.")["endDate"]=="2026-12-11")
    check("all annual events exclude D-Day/ICS and exact timestamps", all(not a["schedule"]["dDayAllowed"] and not a["schedule"]["icsAllowed"] and a["schedule"]["startAt"] is None and a["schedule"]["endAt"] is None for a in anns))
    boost = [a for a in anns if ":지방정부:" in a["id"] and int(a["id"].rsplit(":",1)[1]) in [210,211,212,213]]
    check("4 Boost calls share 1 budget aggregation anchor", len(boost)==4 and len({a["budgetAggregationKey"] for a in boost})==1)
    dap = [a for a in anns if ":지방정부:" in a["id"] and int(a["id"].rsplit(":",1)[1]) in [116,117,118]]
    check("3 Daejeon calls preserve 3 distinct recruitment budgets", len(dap)==3 and sum(a["budget"]["recruitment"]["krw"] for a in dap)==395000000)
    pkgs = load("planning/work_packages.json")["packages"]
    seen=set()
    for p in pkgs:
        check(p["id"]+" acyclic dependencies defined earlier", set(p["depends_on"])<=seen)
        seen.add(p["id"])
    api = load("planning/api_contract.openapi.json")
    operations = {op["operationId"] for path in api["paths"].values() for method,op in path.items() if method in {"get","post","patch","delete"}}
    screens = load("planning/screen_traceability.json")["screens"]
    check("36 screen IDs unique + valid operation references", len(screens)==36 and len({s["screenId"] for s in screens})==36 and all(set(s["operationIds"])<=operations for s in screens))
    check("screen DB table refs exist in base design", all(f"| {table} |" in (ROOT/"docs/03_DATA_MODEL.md").read_text() for s in screens for table in s["tables"]))
    check("screen test and WP refs exist", all(s["workPackage"] in seen and all(f"| {t} |" in (ROOT/"docs/09_TEST_PLAN.md").read_text() for t in s["tests"]) for s in screens))
    check("no Phase 1 app or migration generated", not any((ROOT/p).exists() for p in ["package.json","src","supabase","node_modules"]))
    result={"executedAt":datetime.now(timezone.utc).isoformat(), "python":sys.version,
        "command":"python3 qa/verify_phase0.py", "exitCode":0, "checks":checks,
        "checkedArtifacts":before, "offlineAssertions":"PASS", "gate":"BLOCKED_PENDING_REVIEW",
        "businessReconciliation":"UNRESOLVED", "humanSourceReview":"NOT_COMPLETE",
        "applicationTests":"NOT_RUN", "phase1Authorized":False}
    (ROOT/"qa/evidence/phase0_checks.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
    print(json.dumps({"assertions":len(checks),"status":"PASS_OFFLINE_ASSERTIONS_ONLY","G0":"BLOCKED_PENDING_REVIEW"},ensure_ascii=False))


if __name__=="__main__":
    run()
