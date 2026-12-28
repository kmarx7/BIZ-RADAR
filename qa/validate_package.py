from pathlib import Path
import json,hashlib,re,os
from openpyxl import load_workbook
p=Path(__file__).resolve().parents[1]
os.chdir(p)
excluded={".git","node_modules",".next",".tools",".cache","__pycache__","artifacts","playwright-report","test-results"}
files=[]
for root,dirs,names in os.walk(p):
 dirs[:]=[d for d in dirs if d not in excluded]
 files.extend(Path(root)/name for name in names)
sources=json.loads(Path("data/manifests/sources.json").read_text())
assert len(sources)==4
for s in sources:
 f=p/s['path']; assert f.stat().st_size==s['bytes'] and hashlib.sha256(f.read_bytes()).hexdigest()==s['sha256'],s
print("PASS 원본 파일 4개: 크기 및 SHA-256 일치")
md=[x for x in files if x.suffix==".md"]; links=[]
for f in md:
 for link in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  if '://' in link or link.startswith('#'):continue
  resolved=f.parent/link.split('#')[0]
  assert resolved.exists(),(str(f.relative_to(p)),link)
  links.append(link)
print(f"PASS Markdown {len(md)}개, 상대 링크 {len(links)}개 대상 확인")
s=Path("docs/05_UI_UX_SPEC.md").read_text()
ids=re.findall(r'^\| ([UA]\d\d) \|',s,re.M)
assert set(ids)=={f'U{i:02d}' for i in range(1,25)}|{f'A{i:02d}' for i in range(1,13)} and len(ids)==36
print("PASS 사용자 24 + 관리자 12 화면 ID 정의")
s=Path("docs/03_DATA_MODEL.md").read_text()
assert len(re.findall(r'^\| [a-z_]+ \|',s,re.M))==33
print("PASS 논리 테이블 33개 명세 행 존재")
s=Path("docs/09_TEST_PLAN.md").read_text()
ts=re.findall(r'^\| (T-\d{3}) \|',s,re.M)
assert len(ts)==37 and set(ts)=={f'T-{i:03d}' for i in range(1,38)}
print("PASS 테스트 그룹 T-001~037 중복/누락 없음")
w=json.loads(Path("planning/work_packages.json").read_text())['packages']
assert len(w)==12
seen=set(); t=set()
for wp in w:
 assert wp["id"] not in seen and set(wp['depends_on'])<=seen
 assert all(test in ts for test in wp['tests'])
 seen.add(wp['id']); t.update(wp['tests'])
assert t==set(ts)
print("PASS 12개 WP: 순환/미정의 의존성 없음, 모든 테스트 그룹 참조")
for prefix,n,doc in [('CAL',16,'07_CALENDAR_SPEC'),('ELG',12,'06_AI_ENGINE'),('AI',7,'06_AI_ENGINE'),('ADM',12,'08_ADMIN_SPEC'),('DATA',10,'11_DATA_MAPPING'),('NOTIF',4,'13_NOTIFICATION_FUNDING'),('FUND',4,'13_NOTIFICATION_FUNDING')]:
 s=Path(f'docs/{doc}.md').read_text()
 assert all(f'{prefix}-{i:03d}' in s for i in range(1,n+1)),(prefix,n)
print("PASS 세부 모듈 CAL/ELG/AI/ADM/DATA/NOTIF/FUND ID 존재")
wb=load_workbook("data/raw/2027_startup_support_overview.xlsx",read_only=True,data_only=True)
counts={s.title:(s.max_row,s.max_column,sum(isinstance(r[0],int) for r in s.values)) for s in wb}
assert [x[2] for x in counts.values()]==[110,412]
print("PASS 예비 Excel 번호행 재현:",counts,"; 공식 사업·공고 대조는 미완료")
print("PASS 파일 수",len(files))
