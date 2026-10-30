"""Archive native results and write report prose using final measurements only."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess

ROOT=Path(__file__).resolve().parents[3]
OUT=Path(__file__).resolve().parents[1]
EV=ROOT/'docs/testing/evidence/2026-10-30-frontend-views'
HTML=ROOT/'frontend/coverage/report-2026-10-30-views'
for name in ['coverage-summary.json','coverage-final.json']:
    shutil.copyfile(HTML/name,EV/name)
data=json.loads((EV/'coverage-summary.json').read_text(encoding='utf-8-sig'))
native=json.loads((EV/'frontend.json').read_text(encoding='utf-8-sig'))
assert native['success'] and native['numPassedTests']==655
assert native['numFailedTests']==native['numPendingTests']==0
assert len(native['testResults'])==43
checkpoint=json.loads((EV/'source-checkpoint.json').read_text())
assert all(hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==digest for p,digest in checkpoint.items())
rows={k.replace('\\','/').split('/frontend/src/')[-1]:v for k,v in data.items() if k!='total'}
assert not [k for k,v in rows.items() if v['lines']['total']>0 and v['lines']['covered']==0]
api={k:v for k,v in rows.items() if k.startswith('api/')}
assert len(api)==8 and all(v[m]['pct']==100 for v in api.values() for m in ['lines','functions','statements'])
parts={'unit':0,'components':0}
for result in native['testResults']:
    parts['unit' if '/tests/unit/' in result['name'].replace('\\','/') else 'components']+=len(result['assertionResults'])
assert parts=={'unit':145,'components':510},parts
total=data['total']; app=rows['App.tsx']; ws=rows['views/WorldWorkspace.tsx']; notices=rows['views/Notifications.tsx']; profile=rows['views/UserProfile.tsx']
metrics=', '.join(f"{total[m]['pct']:.2f}% {m}" for m in ['lines','branches','statements','functions'])

report=f'''Frontend Coverage

The frontend suite passes all 655 tests across 43 files, with {total['lines']['pct']:.2f}% line coverage, {total['branches']['pct']:.2f}% branch coverage, {total['statements']['pct']:.2f}% statement coverage and {total['functions']['pct']:.2f}% function coverage (Figure 3a). Every source file containing executable lines is exercised by the suite.

Page tests verify world creation, permission-aware entity duplication, notification navigation, profile validation and failed-save recovery. Workspace tests check entity rollback, Editor proposal submission, nested conflict resolution, graph selection, object-history navigation and restoration after failed relationship writes. These assertions check visible outcomes and persistence requests, including that cancellation and rejected writes do not display success.

All eight files under src/api/ achieve 100% line, function and statement coverage; their combined branch coverage is 98.48% (Figure 3c). Request-contract tests verify authentication, endpoint selection, payload serialization and error propagation with controlled network responses.

WorldWorkspace achieves {ws['lines']['pct']:.2f}% line and {ws['branches']['pct']:.2f}% branch coverage. Notifications achieves {notices['lines']['pct']:.2f}% line and {notices['branches']['pct']:.2f}% branch coverage, while UserProfile achieves {profile['lines']['pct']:.2f}% line and {profile['branches']['pct']:.2f}% branch coverage (Figure 3b). The App controller achieves {app['lines']['pct']:.2f}% line and {app['branches']['pct']:.2f}% branch coverage. These measurements support regression confidence in the demonstrated workflows; they do not imply complete acceptance-criteria coverage. Native results and coverage data are retained in Appendix T.

Figure 3a. Frontend source-coverage overview from the native V8 HTML report.
Original report page: {(HTML/'index.html').as_posix()}

Figure 3b. Page-level source coverage from the native V8 HTML report.
Original report page: {(HTML/'src/views/index.html').as_posix()}

Figure 3c. API wrapper/client coverage from the native V8 HTML report.
Original report page: {(HTML/'src/api/index.html').as_posix()}
'''
(OUT/'Frontend Coverage - Final.txt').write_text(report,encoding='utf-8')
(EV/'google-doc-frontend-coverage.txt').write_text(report,encoding='utf-8')
# Keep the previously supplied local report entry point current as well.
(ROOT/'report-deliverables/2026-10-30-frontend-coverage/Frontend Coverage - Google Doc.txt').write_text(report,encoding='utf-8')

changed=['frontend/tests/components/'+n+'.test.tsx' for n in ['App','WorldWorkspace','Notifications','UserProfile','WorldManagement']]
metadata={'date':'2026-10-30','source_revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
    'source_has_uncommitted_changes':True,'passed_tests':655,'failed_tests':0,'skipped_tests':0,'test_files':43,
    'test_categories':parts,'metrics':total,'all_api_modules':api,'view_modules':{k:v for k,v in rows.items() if k.startswith('views/')},
    'app_controller':app,'reported_files':len(rows),'files_with_executable_lines':sum(v['lines']['total']>0 for v in rows.values()),
    'zero_line_coverage_executable_files':[],'view_test_files':changed,
    'scope':'Full frontend unit/component execution; backend and E2E were not rerun for this measurement.',
    'report_pages':{n:(HTML/p).as_posix() for n,p in [('3a','index.html'),('3b','src/views/index.html'),('3c','src/api/index.html')]},
    'screenshots':'Use original native HTML pages for screenshots. No recreated charts are substituted for screenshots.'}

evidence=f'''# Final frontend execution and source coverage

The native Vitest/V8 run records **655 passed tests in 43 files**, with no failures or skipped tests: **145 frontend unit/request-contract tests and 510 component tests**.

| Measure | Result | Executed / instrumented |
| --- | ---: | ---: |
'''
for m in ['lines','branches','functions','statements']:
    v=total[m];evidence+=f"| {m.title()} | **{v['pct']:.2f}%** | {v['covered']} / {v['total']} |\n"
evidence+='''
All eight `src/api/` files have 100% lines/functions/statements; their aggregate branches are 98.48%. No file with executable lines has 0% line coverage. There are 54 reported source files, of which 52 contain executable lines. Denominators, production code, exclusions and thresholds were not changed.

## Behaviour evidence

- App: canonical/proposal/Viewer mutation rules; world creation, error recovery and numeric form values; guide permissions and destinations; notification deep links; graph navigation; cover cache reuse/revocation; avatar failure; local password reset.
- WorldWorkspace: description ownership and failed-save retention; direct versus Editor-proposal rollback and cancellation; entity/graph duplication and removal; relationship optimistic-write recovery; activity-to-object history and deletion guidance; nested conflict values kept separate from approval.
- Notifications: linked notification channels, direct row review, rejection and detail dismissal.
- UserProfile: photo type/size validation, cancellation, failure retention, profile/password dialog dismissal, member-date fallbacks and activity text.
- WorldManagement: pagination boundaries, sorting reset and co-owner access management without owner-only deletion controls.

Graph renderers and App child pages have independent component tests. Some parent-controller tests expose child callback boundaries with lightweight view harnesses, while asserting the actual parent requests and state outcomes. Component APIs/network responses are controlled; these results do not establish live-backend E2E acceptance. Branch coverage remains partial and is not described as full acceptance.

## Native evidence and report pages

[Test results](frontend.json) · [Captured output](frontend.log) · [Coverage summary](coverage-summary.json) · [Detailed V8 data](coverage-final.json) · [Source hashes](source-checkpoint.json) · [Provenance](run-summary.json) · [Google Doc text](google-doc-frontend-coverage.txt).

Native HTML is generated locally under `frontend/coverage/report-2026-10-30-views/`. Figure 3a uses `index.html`, Figure 3b `src/views/index.html`, and Figure 3c `src/api/index.html`. Take screenshots directly from these original pages. No generated summary image is labelled as a screenshot.

The earlier [API checkpoint](../2026-10-30-frontend-coverage/README.md) and historical backend/E2E reports are separate records. The dated source checkpoint identifies this execution before test changes are committed; no post-commit execution or remote CI success is invented. Exploratory test-authoring selector corrections are not product bug fixes and are not included as passing complete runs.

## Reproduce

From `frontend/`, after installing dependencies, use fresh output paths to preserve the archived reports:

```powershell
pnpm exec vitest run --coverage --pool=threads --maxWorkers=2 --coverage.reportsDirectory=coverage/final-review --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=default --reporter=json --outputFile.json=coverage/final-review-tests.json
```

Open `frontend/coverage/final-review/index.html` for the native report. The recorded execution used the same options with dated paths and the bundled Node runtime. Full backend and 35-case E2E evidence remain separately dated; no new combined full-regression result is claimed here.
'''
(EV/'README.md').write_text(evidence,encoding='utf-8')

# Present only final measurements in the user-facing current sections.
readme=ROOT/'docs/testing/README.md';t=readme.read_text(encoding='utf-8')
start=t.index('## Frontend API coverage — 30 October 2026');end=t.index('## Latest E2E story coverage',start)
section=f'''## Frontend coverage — 30 October 2026

The frontend suite passes **655 tests across 43 files** (145 unit/request-contract tests and 510 component tests), with no failed or skipped tests.

| Measure | Result |
| --- | ---: |
| Lines | **{total['lines']['pct']:.2f}%** |
| Branches | **{total['branches']['pct']:.2f}%** |
| Functions | **{total['functions']['pct']:.2f}%** |
| Statements | **{total['statements']['pct']:.2f}%** |
| All eight `src/api/` files: lines / functions / statements | **100% / 100% / 100%** |

Every executable source file has positive line coverage. The suite exercises page permissions, mutation outcomes, object recovery, conflicts, notification routing, profile validation, pagination and controlled request failures. Coverage percentages describe executed code, not full AC acceptance. Production code and coverage rules are unchanged.

[Native execution, coverage and reproduction](evidence/2026-10-30-frontend-views/README.md) · [Google Doc text](evidence/2026-10-30-frontend-views/google-doc-frontend-coverage.txt).

Figures 3a–3c use the original HTML report generated at `frontend/coverage/report-2026-10-30-views/`: overview `index.html`, views `src/views/index.html`, APIs `src/api/index.html`. The backend and E2E measurements below remain separately dated.

'''
readme.write_text(t[:start]+section+t[end:],encoding='utf-8')
entry=ROOT/'TESTING.md';t=entry.read_text(encoding='utf-8')
start=t.index('## Frontend coverage — 30 October 2026');end=t.index('## E2E expansion',start)
entry.write_text(t[:start]+f'''## Frontend coverage — 30 October 2026

**655 frontend tests pass** across 43 files. Coverage is **{total['lines']['pct']:.2f}% lines, {total['branches']['pct']:.2f}% branches, {total['functions']['pct']:.2f}% functions and {total['statements']['pct']:.2f}% statements**. All eight `src/api/` files have 100% lines/functions/statements; every executable source file has positive line coverage. [Native evidence and reproduction](docs/testing/evidence/2026-10-30-frontend-views/README.md). Backend and E2E results are separate measurements.

'''+t[end:],encoding='utf-8')

for rel in ['report-deliverables/2026-10-24-testing/Report Sections - Concise.txt',
            'report-deliverables/2026-10-27-e2e/Report Sections - Expanded Sufficiency.txt',
            'report-deliverables/2026-10-27-terminal-evidence/Google Doc - Revised Sections.txt']:
    p=ROOT/rel;t=p.read_text(encoding='utf-8')
    a=t.index('Backend statement coverage remains');b=t.index('The E2E suite provides',a)
    body=report.split('Frontend Coverage\n\n',1)[1].split('\nFigure 3a.',1)[0]
    body='Backend statement coverage is 93.29% in its separately recorded execution. '+body
    t=t[:a]+body+'\n\n'+t[b:]
    for letter,suffix,page in [('3a','frontend-overview','index.html'),('3b','frontend-views','src/views/index.html'),('3c','frontend-api','src/api/index.html')]:
        old=(ROOT/f'docs/testing/evidence/2026-10-30-frontend-coverage/figure-{letter}-{suffix}.png').as_posix()
        t=t.replace('Image path: '+old,'Original report page: '+(HTML/page).as_posix())
    t=t.replace('Figure 3a. Final frontend source coverage, derived from native V8 JSON (30 October 2026).','Figure 3a. Frontend source coverage from the native V8 HTML report.')
    t=t.replace('Figure 3b. View-level coverage and remaining decision-path gaps, derived from native V8 JSON.','Figure 3b. Page-level source coverage from the native V8 HTML report.')
    t=t.replace('Figure 3c. Final API-wrapper/client coverage: all eight files have 100% line and function coverage. This is a chart derived from native V8 JSON.','Figure 3c. API wrapper/client source coverage from the native V8 HTML report.')
    p.write_text(t,encoding='utf-8')

appendix=ROOT/'report-deliverables/2026-10-24-testing/Appendix T - Testing Evidence.txt';t=appendix.read_text(encoding='utf-8')
t+='\n\nT12. Frontend page and API source coverage\n\n655 tests pass in 43 files. Source coverage: '+metrics+'. Native HTML provides the original pages for Figures 3a–3c. Backend/E2E remain separate measurements.\n\n'
for name in ['README.md','frontend.json','frontend.log','coverage-summary.json','coverage-final.json','source-checkpoint.json','run-summary.json']:
    t+=(EV/name).as_posix()+'\n'
appendix.write_text(t,encoding='utf-8')
metadata['file_sha256']={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(EV.iterdir()) if p.is_file() and p.name!='run-summary.json'}
(EV/'run-summary.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
print('Verified final execution:',parts)
print(metrics)
for name in ['App.tsx','views/WorldWorkspace.tsx','views/Notifications.tsx','views/UserProfile.tsx','views/WorldManagement.tsx']:
    print(name,{m:rows[name][m]['pct'] for m in ['lines','branches','functions','statements']})
print('Report text now presents final measurements only; original HTML pages retained for screenshots.')
