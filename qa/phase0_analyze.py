"""WP-000: deterministic OFFLINE source analysis; never publishes or imports to DB.

Run from any directory: python3 qa/phase0_analyze.py
Dependencies already available: openpyxl, pypdf, python-docx, beautifulsoup4;
Poppler pdftotext is used for an independent layout-text evidence file.
"""
from pathlib import Path
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
from datetime import date, datetime
import hashlib
import json
import re
import subprocess
import unicodedata

from openpyxl import load_workbook
from openpyxl.cell.cell import MergedCell
from openpyxl.utils import get_column_letter
from pypdf import PdfReader
from docx import Document
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
VERSION = "phase0-parser-1"


def dump(path, value):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(value, ensure_ascii=False, indent=2, default=str) + "\n")


def jsonl(path, rows):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text("".join(json.dumps(x, ensure_ascii=False, sort_keys=True, default=str) + "\n" for x in rows))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def norm(value):
    return re.sub(r"[^가-힣a-z0-9]", "", unicodedata.normalize("NFC", str(value)).lower())


def amount_part(raw):
    text = re.sub(r"\s|,", "", str(raw))
    if text in {"", "-", "None"}:
        return {"krw": None, "kind": "unknown", "reason": "원문 공란/대시; 0 아님"}
    if text == "비예산":
        return {"krw": None, "kind": "non_budget", "reason": "원문 비예산"}
    try:
        d = Decimal(text) * Decimal("100000000")
        if not d.is_finite() or d < 0 or d != d.to_integral_value():
            raise InvalidOperation
        return {"krw": int(d), "kind": "zero" if d == 0 else "amount", "reason": None}
    except InvalidOperation:
        return {"krw": None, "kind": "unknown", "reason": "형식 미확인"}


def budget(raw):
    text = re.sub(r"\s", "", str(raw or ""))
    m = re.fullmatch(r"(.*?)\((.*?)\)", text)
    if not m:
        return {"raw": raw, "unit": "억원", "recruitment": amount_part(text),
                "total": amount_part(None), "scopeStatus": "review_pending"}
    return {"raw": raw, "unit": "억원", "recruitment": amount_part(m[1]),
            "total": amount_part(m[2]), "scopeStatus": "review_pending"}


def schedule(raw):
    text = re.sub(r"\s", "", str(raw or ""))
    out = {"raw": raw, "eventType": "planned_notice", "status": "planned",
           "sourceScope": "annual_integrated_notice", "precision": "unknown",
           "plannedMonths": None, "startDate": None, "endDate": None,
           "startAt": None, "endAt": None, "timezone": "Asia/Seoul",
           "semantics": "unknown", "reviewStatus": "review_pending",
           "dDayAllowed": False, "icsAllowed": False, "reason": None}
    if "없음" in text:
        out.update(semantics="no_current_year_notice", reason="원문에 공고 없음 명시")
        return out
    # Exact date literals are preserved separately. Their meaning is still a
    # planned notice, never an inferred application period or deadline.
    exact = re.fullmatch(r"[’'‘]?(\d{2})\.(\d{1,2})\.(\d{1,2})\.?(?:~(\d{1,2})\.(\d{1,2})\.?)?", text)
    if exact:
        y, mo, day, end_mo, end_day = exact.groups()
        try:
            out.update(precision="date", startDate=date(2000 + int(y), int(mo), int(day)).isoformat(),
                       endDate=date(2000 + int(y), int(end_mo), int(end_day)).isoformat() if end_mo else None,
                       semantics="literal_date_range" if end_mo else "literal_date",
                       reason="날짜 문자열만 전사; 접수기간/확정 여부는 개별 공고 검수 필요")
        except ValueError:
            out["reason"] = "유효하지 않은 원문 일자"
        return out
    if any(x in text for x in ["상시", "수시", "연중", "공실", "공석", "퇴거", "계약만료"]):
        out.update(precision="rolling", semantics="conditional" if any(x in text for x in ["공실", "공석", "퇴거", "계약만료"]) else "rolling",
                   reason="반복/조건부 모집; 날짜 생성 금지")
        return out
    if any(x in text for x in ["상이", "상반기", "하반기", "이후", "미정", "반기별"]):
        out["reason"] = "월 외 조건/미정 표현; 검수 전 월 확정 금지"
        return out
    current_year = None
    months = []
    pattern = r"(?:[’'‘]?(\d{2})\.)?(\d{1,2})(?:~(\d{1,2}))?월"
    for match in re.finditer(pattern, text):
        year_raw, first, last = match.groups()
        if year_raw:
            current_year = 2000 + int(year_raw)
        if current_year is None:
            out["reason"] = "원문 연도 미확인"
            return out
        a, b = int(first), int(last or first)
        if not 1 <= a <= b <= 12:
            out["reason"] = "월 범위 미확인"
            return out
        months += [f"{current_year:04d}-{m:02d}" for m in range(a, b + 1)]
    if months:
        out.update(precision="month", plannedMonths=sorted(set(months)),
                   semantics="alternative" if "또는" in text else "range" if "~" in text else "multiple" if len(months) > 1 else "single")
    else:
        out["reason"] = "공란/대시/모집시기 미확인"
    return out


def outer_business_name(title):
    end = title.rfind(")")
    depth = 0
    for i in range(end, -1, -1):
        if title[i] == ")":
            depth += 1
        elif title[i] == "(":
            depth -= 1
            if depth == 0:
                return title[i + 1:end]
    return title


def run():
    sources = json.loads((ROOT / "data/manifests/sources.json").read_text())
    for source in sources:
        p = ROOT / source["path"]
        assert p.stat().st_size == source["bytes"] and sha(p) == source["sha256"], source["path"]
    by_ext = {Path(s["path"]).suffix: s for s in sources}
    pdf_source, excel_source = by_ext[".pdf"], by_ext[".xlsx"]
    pdf = PdfReader(ROOT / pdf_source["path"])
    pages = [{"page": i + 1, "text": p.extract_text()} for i, p in enumerate(pdf.pages)]
    notice_year = int(re.search(r"(\d{4})년.*창업지원사업", re.sub(r"\s+", "", pages[0]["text"]))[1])
    jsonl("qa/evidence/pdf_pages.jsonl", pages)
    subprocess.run(["pdftotext", "-layout", str(ROOT / pdf_source["path"]), str(ROOT / "qa/evidence/notice_layout.txt")], check=True)
    compact_pages = [(p["page"], norm(p["text"])) for p in pages]
    doc = Document(ROOT / by_ext[".docx"]["path"])
    # Preserve original paragraph/table order and stable locators.
    blocks = []
    for i, el in enumerate(doc.element.body):
        if el.tag.endswith("}p") or el.tag.endswith("}tbl"):
            blocks.append({"bodyIndex": i, "kind": el.tag.rsplit("}", 1)[-1],
                           "text": "\n".join(el.itertext())})
    jsonl("qa/evidence/docx_blocks.jsonl", blocks)
    lines = [p.text for p in doc.paragraphs]
    for i, table in enumerate(doc.tables):
        lines.append(f"TABLE {i+1}")
        lines += [" | ".join(c.text for c in row.cells) for row in table.rows]
    (ROOT / "qa/evidence/business_plan.txt").write_text("\n".join(lines))
    html = (ROOT / by_ext[".html"]["path"]).read_text()
    soup = BeautifulSoup(html, "html.parser")
    (ROOT / "qa/evidence/prototype_text.txt").write_text(soup.get_text("\n", strip=True))
    wb = load_workbook(ROOT / excel_source["path"], data_only=False)
    cached = load_workbook(ROOT / excel_source["path"], data_only=True)
    raw_rows, programs, announcements, issues, matches = [], [], [], [], []
    sheet_summaries = []
    duplicate_groups = defaultdict(list)

    def issue(code, raw_id, field, raw_value, message, locator, severity="review"):
        key = json.dumps([code, raw_id, field], ensure_ascii=False)
        issues.append({"issueId": hashlib.sha256(key.encode()).hexdigest(), "code": code,
                       "rawRowId": raw_id, "field": field, "severity": severity,
                       "rawValue": raw_value, "message": message, "sourceLocator": locator,
                       "status": "open", "resolution": None})

    for sheet in wb:
        central = sheet.title == "중앙부처"
        title_col, budget_col, date_col = (3, 7, 8) if central else (4, 8, 9)
        # Explicit Excel merge geometry only; never blanket forward-fill.
        anchors = {}
        for merged in sheet.merged_cells.ranges:
            for row in range(merged.min_row, merged.max_row + 1):
                for col in range(merged.min_col, merged.max_col + 1):
                    anchors[(row, col)] = (merged.min_row, merged.min_col, str(merged))
        section = None
        counts = Counter()
        sums = {"recruitment": 0, "total": 0}
        budget_kinds = {"recruitment": Counter(), "total": Counter()}
        date_kinds = Counter()
        numbered_programs = {}
        current_parent = None
        section_counts = Counter()
        last_ordinal = None
        ordinal_resets = []
        budget_seen = set()
        for row in sheet:
            rn = row[0].row
            rid = f"{excel_source['sha256']}:{sheet.title}:{rn}"
            raw_first = row[0].value
            if isinstance(raw_first, str) and raw_first.startswith("◇"):
                section = raw_first
            numbered = type(raw_first) is int
            title_value = row[title_col - 1].value
            if rn <= 2:
                row_kind = "header"
            elif isinstance(raw_first, str) and raw_first.startswith("◇"):
                row_kind = "section"
            elif numbered:
                row_kind = "numbered"
                current_parent = rn
                if last_ordinal is not None and raw_first <= last_ordinal:
                    ordinal_resets.append(rn)
                last_ordinal = raw_first
                section_counts[section] += 1
            elif isinstance(title_value, str) and rn > 3 and (rn, 1) in anchors:
                row_kind = "announcement_continuation"
            elif rn > 3 and any(c.value is not None for c in row) and (rn, 1) in anchors:
                row_kind = "target_continuation"
            else:
                row_kind = "unclassified"
            counts[row_kind] += 1
            cells = {}
            effective = {}
            for c in row:
                ar, ac, merge = anchors.get((rn, c.column), (rn, c.column, None))
                origin = sheet.cell(ar, ac)
                raw = c.value
                effective[c.column] = origin.value
                color = c.fill.fgColor
                cells[get_column_letter(c.column)] = {
                    "address": c.coordinate, "raw": raw, "dataType": c.data_type,
                    "formula": raw if c.data_type == "f" else None,
                    "cachedValue": cached[sheet.title][c.coordinate].value,
                    "styleId": c.style_id, "fill": {"pattern": c.fill.patternType,
                    "type": color.type, "value": str(getattr(color, color.type)), "tint": color.tint},
                    "font": {"bold": c.font.bold, "italic": c.font.italic},
                    "numberFormat": c.number_format, "mergedRange": merge,
                    "effectiveValue": origin.value, "effectiveFrom": origin.coordinate,
                    "inherited": (ar, ac) != (rn, c.column)}
            item = {"rawRowId": rid, "sourceSha256": excel_source["sha256"],
                    "sheet": sheet.title, "rowNumber": rn, "section": section,
                    "ordinal": raw_first if numbered else None, "classification": row_kind,
                    "parentRowNumber": current_parent if row_kind.endswith("continuation") else None,
                    "cells": cells, "programIds": [], "announcementIds": []}
            raw_rows.append(item)
            if row_kind in {"header", "section"}:
                continue
            if row_kind == "unclassified":
                issue("UNCLASSIFIED_ROW", rid, "row", None, "원본 행 분류 필요", {"sheet": sheet.title, "row": rn}, "error")
                continue
            if row_kind == "target_continuation":
                pid = numbered_programs[current_parent]
                item["programIds"] = [pid]
                p = next(p for p in programs if p["id"] == pid)
                p["rawRowIds"].append(rid)
                issue("TARGET_CONTINUATION", rid, "eligibility", effective.get(title_col + 3),
                      "병합 사업의 대상 추가행; 별도 모집공고 생성 금지", {"sheet": sheet.title, "row": rn, "pdfPage": 13})
                continue
            title = str(title_value)
            hits = [pn for pn, text in compact_pages if norm(title) and norm(title) in text]
            evidence = {}
            for col, value in effective.items():
                c = sheet.cell(rn, col)
                ar, ac, merge = anchors.get((rn, col), (rn, col, None))
                field_pages = [pn for pn, text in compact_pages if pn in hits and norm(value) and norm(value) in text] if value is not None else []
                evidence[c.coordinate] = {"sourceSha256": excel_source["sha256"], "sheet": sheet.title,
                    "cell": c.coordinate, "effectiveCell": sheet.cell(ar, ac).coordinate, "mergedRange": merge,
                    "raw": c.value, "effective": value, "pdfSha256": pdf_source["sha256"],
                    "candidatePdfPages": hits, "textMatchPages": field_pages,
                    "status": "marker_only_no_text_compare" if value is not None and not norm(value) else "text_match_only" if field_pages else "review_pending"}
                if value is not None and norm(value) and not field_pages:
                    issue("FIELD_TEXT_NOT_MATCHED", rid, c.coordinate, value,
                          "대응 PDF 페이지에서 필드 연속문자열 불일치; 표 의미/분할/표기 수동 검수 필요",
                          {"sheet": sheet.title, "cell": c.coordinate, "candidatePdfPages": hits})
            matches.append({"rawRowId": rid, "title": title, "pdfPages": hits,
                            "matchMethod": "NFC lowercase Korean/Latin/digit substring; punctuation and whitespace ignored",
                            "fields": evidence, "reviewStatus": "review_pending"})
            item["pdfEvidence"] = {"pages": hits, "status": "text_match_only" if hits else "unmatched"}
            if not hits:
                issue("TITLE_PDF_NOT_MATCHED", rid, "title", title, "PDF 공고명 대응 미확인", {"sheet": sheet.title, "row": rn}, "error")
            if numbered:
                pid = "provisional-program:" + rid
                numbered_programs[rn] = pid
                program = {"id": pid, "identityStatus": "provisional_row_identity", "rawRowIds": [rid],
                           "combinedTitle": title, "nameCandidate": outer_business_name(title),
                           "fiscalYear": notice_year, "fiscalYearEvidence": {"pdfPage": 1, "scope": "annual_integrated_notice"},
                           "sourceScope": "annual_integrated_notice", "reviewStatus": "review_pending",
                           "verifiedBy": None, "verifiedAt": None, "publishable": False,
                           "evidence": evidence, "announcementIds": []}
                programs.append(program)
                duplicate_groups[norm(program["nameCandidate"])].append({"programId": pid,
                                  "sheet": sheet.title, "row": rn, "name": program["nameCandidate"],
                                  "authority": effective[9 if central else 10]})
            else:
                pid = numbered_programs[current_parent]
                program = next(p for p in programs if p["id"] == pid)
                program["rawRowIds"].append(rid)
            item["programIds"] = [pid]
            b = budget(effective[budget_col])
            ev = schedule(effective[date_col])
            # Budget shared by a merged cell is counted once, never per child.
            ar, ac, _ = anchors.get((rn, budget_col), (rn, budget_col, None))
            budget_key = (ar, ac)
            if budget_key not in budget_seen:
                budget_seen.add(budget_key)
                for scope in sums:
                    budget_kinds[scope][b[scope]["kind"]] += 1
                    if b[scope]["krw"] is not None:
                        sums[scope] += b[scope]["krw"]
                    if b[scope]["kind"] == "unknown" and b[scope]["reason"] == "형식 미확인":
                        issue("BUDGET_PARSE_UNKNOWN", rid, scope, effective[budget_col], "금액 파싱 미확인", {"sheet": sheet.title, "cell": sheet.cell(rn, budget_col).coordinate})
            date_kinds[ev["precision"]] += 1
            gray = sheet.cell(rn, title_col).fill.patternType == "solid" and sheet.cell(rn, title_col).fill.fgColor.rgb == "FFF2F2F2"
            no_title = title.lstrip().startswith("-")
            no_schedule = str(effective[date_col]).strip() == "-"
            if gray and no_title and no_schedule:
                counts["no_recruit_gray_corroborated"] += 1
                program["recruitmentClassification"] = "no_recruit_annual_notice"
                item["resolutionReason"] = "음영+공고명 대시+일정 대시+PDF 동일명 근거; 공고 없음"
                continue
            if ev["semantics"] == "no_current_year_notice":
                counts["explicit_no_current_year_notice"] += 1
                program["recruitmentClassification"] = "no_current_year_notice_review_pending"
                item["resolutionReason"] = "일정에 당해년도 공고 없음; 음영과 불일치하여 보류"
                issue("NO_NOTICE_STYLE_CONFLICT", rid, "schedule", ev["raw"], "음영 없이 2027년 없음; 공식 제외수와 관계 미확인", {"sheet": sheet.title, "row": rn, "pdfPages": hits}, "blocker")
                continue
            aid = "provisional-announcement:" + rid
            program["announcementIds"].append(aid)
            item["announcementIds"] = [aid]
            counts["announcement_candidates"] += 1
            institution = bool(re.search(r"주관기관\s*모집|선도대학|대학.*사업\s*공고", title))
            target_raw = effective[6 if central else 7]
            if (sheet.title, rn) in {("중앙부처", 31), ("중앙부처", 34), ("지방정부", 78), ("지방정부", 204)}:
                issue("MULTI_NOTICE_SCOPE_CANDIDATE", rid, "title", title,
                      "한 셀의 복수 유형/공모 등/복수 모집명; 개별공고 수와 집계범위 검수 전 분할 금지",
                      {"sheet": sheet.title, "row": rn, "pdfPages": hits})
            if institution:
                issue("APPLICANT_INSTITUTION", rid, "applicant", target_raw, "직접 모집 주체와 수혜기업 구분; 개인 창업자 적격으로 해석 금지", {"sheet": sheet.title, "row": rn, "pdfPages": hits})
            if ev["precision"] == "unknown":
                issue("SCHEDULE_UNKNOWN", rid, "schedule", ev["raw"], ev["reason"], {"sheet": sheet.title, "cell": sheet.cell(rn, date_col).coordinate, "pdfPages": hits})
            if any(m[:4] != str(notice_year) for m in ev["plannedMonths"] or []) or (ev["startDate"] and ev["startDate"][:4] != str(notice_year)):
                issue("CROSS_YEAR_LITERAL", rid, "schedule", ev["raw"], "사업연도와 공고 연도 다름; 오류로 단정/당해년도 변환 금지", {"sheet": sheet.title, "row": rn, "pdfPages": hits})
            issue("INDIVIDUAL_NOTICE_REVIEW_REQUIRED", rid, "eligibility", target_raw,
                  "통합공고 요약만 있음; 최신 개별 공고/변경공고와 자격·필수서류·접수기간 검수 필요",
                  {"sheet": sheet.title, "row": rn, "pdfPages": hits})
            announcements.append({"id": aid, "programId": pid, "rawRowIds": [rid],
                "title": title, "sourceScope": "annual_integrated_notice", "identityStatus": "provisional_row_identity",
                "publicationStatus": "draft", "publishable": False, "reviewStatus": "review_pending",
                "verifiedBy": None, "verifiedAt": None, "budget": b,
                "grantMinKrw": None, "grantMaxKrw": None,
                "individualGrantReason": "지원내용의 개별지원금은 별도 추출·원문검수 전이며 전체/신규 예산에서 추정하지 않음",
                "budgetAggregationKey": f"{excel_source['sha256']}:{sheet.title}:{sheet.cell(ar, ac).coordinate}",
                "schedule": ev, "eligibilityRaw": target_raw, "rulesComplete": False,
                "rules": [], "eligibilityResult": "UNKNOWN", "documentRequirements": None,
                "eligibilityReason": "최신 개별 모집공고·변경공고 검수 및 필수규칙 완전성 확인 전",
                "applicantKind": "institution_candidate" if institution else "unreviewed",
                "evidence": evidence})
        for section_title, observed_count in section_counts.items():
            declared = int(re.search(r"\((\d+)건\)", section_title)[1])
            if declared != observed_count:
                issue("SECTION_COUNT_MISMATCH", None, sheet.title + section_title,
                      {"declared": declared, "observed": observed_count},
                      "정책목적 섹션 표제와 실제 번호행 수 다름; 원문 임의 삭제 금지",
                      {"sheet": sheet.title, "section": section_title}, "blocker")
        sheet_summaries.append({"sheet": sheet.title, "rows": sheet.max_row, "columns": sheet.max_column,
             "rowClasses": dict(counts), "ordinalResetRows": ordinal_resets, "sections": dict(section_counts),
             "mergedRanges": sorted(map(str, sheet.merged_cells.ranges)),
             "sourceCellBudgetSumsKrw": sums, "budgetKindCounts": {k: dict(v) for k, v in budget_kinds.items()},
             "schedulePrecisionCounts": dict(date_kinds)})
    duplicates = [v for v in duplicate_groups.values() if len(v) > 1]
    for group in duplicates:
        for candidate in group:
            rid = candidate["programId"].removeprefix("provisional-program:")
            issue("NAME_DUPLICATE_CANDIDATE", rid, "identity", candidate["name"],
                  "동명 후보: 기관·사업범위·복수공고 검수 필요; 자동 병합 금지", group)
    global_findings = [
        ("COUNT_PROGRAMS", "522 번호행과 공식 521사업 차이 1; 미병합", {"official": 521, "observedNumbered": len(programs)}),
        ("COUNT_RECRUIT_PROGRAMS", "음영 제외 504와 공식 503 차이 1; 명시적 무공고 행 추가 제외 시 503이나 근거 부족으로 확정 금지", {"official": 503, "grayExcludedOnly": 504, "extraExplicitNoNoticeExcluded": 503}),
        ("COUNT_ANNOUNCEMENTS", "안전한 공고 후보는 공식 511과 다름; 미확인 복수공고 분할/기관공고 포함범위 승인 필요", {"official": 511, "conservativeCandidates": len(announcements), "grayOnlyPlusContinuation": 509}),
        ("BUDGET_SUM_SCOPE", "원본 셀 합계는 공식 집계와 차이; 반올림/범위/중복 기여별 승인 전 통계 예산 합산 금지", None),
        ("OFFICIAL_ACCESS_UNVERIFIED", "외부 공식 API 문서/이용허락·최신 개별/변경공고 확인은 오프라인 범위 밖; 연동 금지 유지", None),
    ]
    for code, message, value in global_findings:
        issue(code, None, "reconciliation", value, message, {"pdfPages": [2, 3, 4]}, "blocker")
    # Every PDF page is inventoried, including overview and detail pages; text
    # location matching is deliberately NOT called semantic/manual verification.
    page_coverage = []
    for page in pages:
        associated = [m["rawRowId"] for m in matches if page["page"] in m["pdfPages"]]
        page_coverage.append({"page": page["page"], "characters": len(page["text"]),
                              "role": "overview" if page["page"] <= 4 else "detail",
                              "matchedRowIds": associated, "semanticReview": "not_complete",
                              "visualReviewed": page["page"] in [13, 61, 82]})
    jsonl("qa/evidence/pdf_page_coverage.jsonl", page_coverage)
    jsonl("qa/evidence/row_pdf_matches.jsonl", matches)
    dump("qa/evidence/duplicate_candidates.json", duplicates)
    jsonl("data/staging/raw_rows.jsonl", raw_rows)
    jsonl("data/validated/programs.jsonl", programs)
    jsonl("data/validated/announcements.jsonl", announcements)
    jsonl("data/rejected/issues.jsonl", issues)
    summary = {"parserVersion": VERSION, "sourceHashes": {s["path"]: s["sha256"] for s in sources},
       "validationMeaning": "structural/traceable extraction only; NO human approval or publishable records",
       "officialClaims": {"sourcePdfPages": [2, 3, 4], "institutions": 112, "programs": 521,
           "recruitmentPrograms": 503, "announcements": 511, "centralPrograms": 110, "localPrograms": 411,
           "centralAnnouncements": 105, "localAnnouncements": 406,
           "totalBudgetKrw": 4694300000000, "recruitmentBudgetKrw": 3754400000000},
       "observed": {"physicalRows": len(raw_rows), "numberedRows": len(programs),
           "announcementCandidates": len(announcements), "publishablePrograms": 0, "publishableAnnouncements": 0,
           "matchedTitleRows": sum(bool(m["pdfPages"]) for m in matches), "titleRows": len(matches),
           "pdfPages": len(pages), "detailPagesWithoutTitleMatch": [p["page"] for p in page_coverage if p["role"] == "detail" and not p["matchedRowIds"]],
           "fieldTextMatches": sum(bool(f["textMatchPages"]) for m in matches for f in m["fields"].values()),
           "fieldComparisons": sum(f["effective"] is not None and bool(norm(f["effective"])) for m in matches for f in m["fields"].values()),
           "markerOnlyFields": sum(f["status"] == "marker_only_no_text_compare" for m in matches for f in m["fields"].values()),
           "issueCount": len(issues), "issueCodes": dict(Counter(i["code"] for i in issues)),
           "duplicateNameGroups": len(duplicates)},
       "sheets": sheet_summaries, "gate": "G0_BLOCKED_PENDING_REVIEW", "userApproved": False,
       "externalAccess": "none; Git remote separately authorized by user", "artifacts": {}}
    outputs = ["data/staging/raw_rows.jsonl", "data/validated/programs.jsonl", "data/validated/announcements.jsonl", "data/rejected/issues.jsonl",
               "qa/evidence/pdf_pages.jsonl", "qa/evidence/row_pdf_matches.jsonl", "qa/evidence/pdf_page_coverage.jsonl", "qa/evidence/duplicate_candidates.json"]
    summary["artifacts"] = {name: {"sha256": sha(ROOT / name), "bytes": (ROOT / name).stat().st_size} for name in outputs}
    dump("data/manifests/reconciliation.json", summary)
    print(json.dumps({"observed": summary["observed"], "sheets": sheet_summaries}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    run()
