"""Offline design/reference checks. Does not certify runtime API or G0."""
from pathlib import Path
from datetime import datetime, timezone
import hashlib
import json
import re
import unicodedata

from jsonschema import Draft202012Validator

ROOT=Path(__file__).resolve().parents[1]


def run():
    api=json.loads((ROOT/'planning/api_contract.openapi.json').read_text())
    checks=[]
    def check(name, value):
        assert value, name
        checks.append({'name':name,'status':'PASS'})
    check('OpenAPI declared 3.1.0',api['openapi']=='3.1.0')
    for name,schema in api['components']['schemas'].items():
        Draft202012Validator.check_schema(schema)
    check('component JSON Schema structure valid',True)
    def walk(value):
        if isinstance(value,dict):
            if '$ref' in value:
                ref=value['$ref'];assert ref.startswith('#/components/schemas/')
                assert ref.rsplit('/',1)[1] in api['components']['schemas'],ref
            for child in value.values():walk(child)
        elif isinstance(value,list):
            for child in value:walk(child)
    walk(api)
    check('all local schema references resolve',True)
    ids=[]
    for path,methods in api['paths'].items():
        check('path expanded '+path,'[' not in path and ':id' not in path)
        required=set(re.findall(r'\{([^}]+)\}',path))
        for method,op in methods.items():
            ids.append(op['operationId'])
            check(method+' '+path+' path params',required=={p['name'] for p in op['parameters'] if p['in']=='path' and p['required']})
            check(method+' '+path+' error schema and authorization',all(s in op['responses'] for s in ['400','401','403','404','409','422','429','500','503']) and bool(op['x-authorization']))
            if '204' in op['responses']:check(method+' '+path+' 204 has no content','content' not in op['responses']['204'])
    check('97 unique operation IDs',len(ids)==len(set(ids))==97)
    screen=json.loads((ROOT/'planning/screen_traceability.json').read_text())['screens']
    expected={f'U{i:02d}' for i in range(1,25)}|{f'A{i:02d}' for i in range(1,13)}
    check('all 36 design screens traced',{s['screenId'] for s in screen}==expected)
    html=(ROOT/'reference/BIZ_RADAR_UIUX_Prototype.html').read_text()
    check('all 36 original prototype IDs correspond',set(re.findall(r'\["([UA]\d\d)",',html))==expected)
    source='\n'.join(p.read_text() for p in (ROOT/'docs').glob('*.md'))
    known=set()
    for prefix,low,high in re.findall(r'([A-Z]+)-(\d{3})(?:~(\d{3}))?',source):
        known.update(f'{prefix}-{i:03d}' for i in range(int(low),int(high or low)+1))
    for s in screen:
        for req in s['requirements']:
            m=re.fullmatch(r'([A-Z]+)-(\d{3})(?:~(\d{3}))?',req);assert m,req
            prefix,low,high=m.groups()
            check(s['screenId']+' requirement '+req,all(f'{prefix}-{i:03d}' in known for i in range(int(low),int(high or low)+1)))
        check(s['screenId']+' common states',len(s['states'])==8)
        check(s['screenId']+' valid operation refs',set(s['operationIds'])<=set(ids))
    initial=json.loads((ROOT/'qa/evidence/initial_inventory.json').read_text())['files']
    for name in ['AGENTS.md','PHASE_0_EXECUTION.md']:
        old=next(x for x in initial if x['path']==name)
        check(name+' unchanged',hashlib.sha256((ROOT/name).read_bytes()).hexdigest()==old['sha256'])
    # Unicode filename normalization can matter on Linux; preserve original
    # path and explicitly report portability rather than renaming raw inputs.
    unicode_paths=[str(p.relative_to(ROOT)) for p in (ROOT/'reference').iterdir() if unicodedata.normalize('NFC',p.name)!=p.name]
    report={'executedAt':datetime.now(timezone.utc).isoformat(),'command':'python3 qa/validate_contracts.py',
        'exitCode':0,'assertions':len(checks),'checks':checks,
        'limits':['strict entity schemas incomplete','no OpenAPI provider/runtime validation','no SQL/RLS execution',
                  '36-screen auth/async/accessibility functionality unimplemented'],
        'unicodeNfdPaths':unicode_paths,'gate':'BLOCKED_PENDING_REVIEW'}
    (ROOT/'qa/evidence/contract_checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(f'PASS {len(checks)} offline design structure checks; G0 remains BLOCKED')


if __name__=='__main__':run()
