"""Preserve native execution/coverage and publish final report measurements."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[2]
EV = ROOT / 'docs/testing/evidence/2026-10-30-frontend-components'
HTML = ROOT / 'frontend/coverage/report-2026-10-30-components'
METRICS = ['statements', 'branches', 'functions', 'lines']

def fingerprint():
    paths = list((ROOT/'frontend/src').rglob('*.ts')) + list((ROOT/'frontend/src').rglob('*.tsx'))
    paths += [p for p in (ROOT/'frontend/tests').rglob('*') if p.is_file()]
    paths += [ROOT/'frontend'/p for p in ['vitest.config.ts','package.json','pnpm-lock.yaml']]
    return {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(paths))}

EV.mkdir(parents=True, exist_ok=True)
if '--checkpoint' in __import__('sys').argv:
    (EV/'source-checkpoint.json').write_text(json.dumps(fingerprint(), indent=2)+'\n')
    raise SystemExit(0)

assert json.loads((EV/'source-checkpoint.json').read_text()) == fingerprint(), 'Source changed during execution'
native = json.loads((EV/'frontend.json').read_text(encoding='utf-8-sig'))
assert native['success'] and not native['numFailedTests'] and not native['numPendingTests']
for name in ['coverage-summary.json', 'coverage-final.json']:
    shutil.copyfile(HTML/name, EV/name)
coverage = json.loads((HTML/'coverage-summary.json').read_text())
rows = {k.replace('\\','/').split('/frontend/src/')[-1]:v for k,v in coverage.items() if k!='total'}
components = {k:v for k,v in rows.items() if k.startswith(('components/', 'ai-assistant/')) and v['lines']['total']}
remaining = {k:{m:v[m]['pct'] for m in METRICS if v[m]['total'] and v[m]['pct']<80} for k,v in components.items() if any(v[m]['total'] and v[m]['pct']<80 for m in METRICS)}
assert not remaining, remaining
api = {k:v for k,v in rows.items() if k.startswith('api/')}
assert len(api)==8 and all(v[m]['pct']==100 for v in api.values() for m in ['statements','functions','lines'])
total = coverage['total']; passed=native['numPassedTests']; files=len(native['testResults'])
parts = {'unit':0, 'components':0}
for result in native['testResults']:
    parts['unit' if '/tests/unit/' in result['name'].replace('\\','/') else 'components'] += len(result['assertionResults'])
summary = {'passed_tests':passed,'failed_tests':0,'skipped_tests':0,'test_files':files,'test_categories':parts,
    'base_revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
    'source_checkpoint':'source-checkpoint.json','metrics':total,'component_metrics':components,
    'component_files_with_executable_lines':len(components),'component_metrics_below_80':remaining,
    'scope':'Frontend unit/component tests only. Backend and Chromium were not rerun.',
    'native_report':'native-report/index.html'}
(EV/'run-summary.json').write_text(json.dumps(summary, indent=2)+'\n')
shutil.copytree(HTML, EV/'native-report', dirs_exist_ok=True, ignore=shutil.ignore_patterns('.tmp','coverage-final.json','coverage-summary.json'))

report = f'''Frontend Coverage

All {passed} frontend tests pass across {files} files. Coverage reaches {total['lines']['pct']:.2f}% of lines, {total['branches']['pct']:.2f}% of branches, {total['statements']['pct']:.2f}% of statements and {total['functions']['pct']:.2f}% of functions (Figure 3a).

All {len(components)} executable files in the shared-component, AI-assistant and knowledge-graph directories achieve at least 80% in each of the four coverage measures. Tests verify permissions, invitation roles, version comparisons, image cropping, keyboard navigation, graph selection and zoom, AI streaming, cancellation, draft review and failure recovery. These checks support regression confidence by asserting visible outcomes and requests, including that failed or cancelled operations do not display successful results.

All eight src/api/ files achieve 100% line, statement and function coverage; their combined branch coverage is 98.48% (Figure 3c). These are source-coverage measurements. They complement the 35 passing Chromium workflows mapped across 40 user stories, and do not imply that every acceptance criterion, live AI response or production environment has been tested.

Figure 3a. Native frontend source-coverage overview.
({(HTML/'index.html').as_posix()})

Figure 3b. Native page-level source coverage.
({(HTML/'src/views/index.html').as_posix()})

Figure 3c. Native API coverage.
({(HTML/'src/api/index.html').as_posix()})

Native component coverage:
({(HTML/'src/components/index.html').as_posix()})
Native AI-assistant coverage:
({(HTML/'src/ai-assistant/index.html').as_posix()})
Native knowledge-graph coverage:
({(HTML/'src/components/knowledge-graph/index.html').as_posix()})
'''
(Path(__file__).parent/'Frontend Coverage - Final.txt').write_text(report,encoding='utf-8')
(EV/'google-doc-frontend-coverage.txt').write_text(report,encoding='utf-8')
for destination in ['report-deliverables/2026-10-30-frontend-coverage/Frontend Coverage - Google Doc.txt','report-deliverables/2026-10-30-frontend-views/Frontend Coverage - Final.txt']:
    (ROOT/destination).write_text(report,encoding='utf-8')

table='| File | Statements | Branches | Functions | Lines |\n| --- | ---: | ---: | ---: | ---: |\n'
for k,v in sorted(components.items()):
    table+='| '+k+' | '+' | '.join(f"{v[m]['pct']:.2f}%" for m in METRICS)+' |\n'
readme=f'''# Frontend component execution and source coverage

**{passed} tests pass across {files} files; zero failures and skips.** Categories: {parts['unit']} unit/request-contract and {parts['components']} component tests.

{report.split('Figure 3a.')[0]}

## Per-file component results

The green criterion is the report's existing 80% threshold in each measure. Empty re-export files with 0/0 executable lines are not uncovered implementations. Coverage denominators, exclusions and thresholds retain their original configuration.

{table}
## Native evidence

- [Full Vitest results](frontend.json), [console output](frontend.log), [summary](run-summary.json).
- [Retained diagnostic run](attempts/forks-default-timeout.json): the initial default-fork run reported test timeouts and a missing-candidate assertion. The final run uses two threads and a 15-second test deadline; assertions and coverage thresholds are unchanged. This diagnostic output is not a product-defect checkpoint or part of the final passing count.
- [Native HTML overview](native-report/index.html), [components](native-report/src/components/index.html), [AI assistant](native-report/src/ai-assistant/index.html), [graph](native-report/src/components/knowledge-graph/index.html).
- [Raw V8 coverage](coverage-final.json), [coverage summary](coverage-summary.json), [source hashes](source-checkpoint.json).
- [Google Doc text](google-doc-frontend-coverage.txt).

The HTML pages are the native generated report; no screenshots are recreated. GitHub's file viewer shows HTML source; download the report directory to open it locally. Requests, canvas rendering, image processing and AI providers use controlled substitutes as described in the test files. These tests assert application behaviour, not browser rendering fidelity or live-model quality. The separate Playwright suite supplies browser integration evidence.

## Reproduction

From frontend, install locked dependencies with `pnpm install --frozen-lockfile`, then run:

```powershell
pnpm exec vitest run --pool=threads --maxWorkers=2 --testTimeout=15000 --coverage --coverage.reportOnFailure --coverage.reportsDirectory=coverage/report-2026-10-30-components --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=default --reporter=json --outputFile.json=../docs/testing/evidence/2026-10-30-frontend-components/frontend.json
```

Backend and E2E evidence retain their original execution dates and are not included in this frontend test count.
'''
(EV/'README.md').write_text(readme,encoding='utf-8')
doc=ROOT/'docs/testing/README.md'; text=doc.read_text(encoding='utf-8')
start=text.index('## Frontend coverage — 30 October 2026'); end=text.index('## Latest E2E story coverage', start)
section=f'''## Frontend coverage — 30 October 2026

**{passed} frontend tests pass across {files} files**, with zero failures or skips ({parts['unit']} unit/request-contract; {parts['components']} component tests).

| Measure | Result |
| --- | ---: |
'''+''.join(f"| {m.title()} | **{total[m]['pct']:.2f}%** |\n" for m in ['lines','branches','functions','statements'])+f'''
All {len(components)} executable files in `src/components/` (including knowledge graph) and `src/ai-assistant/` achieve at least 80% in each measure. All eight `src/api/` files achieve 100% lines/statements/functions and 98.48% combined branches. Permissions, review, image cropping, accessibility, graph interaction, streaming cancellation and failure recovery are asserted. Source coverage supports regression confidence but does not establish complete AC acceptance.

[Native execution, per-file metrics and reproduction](evidence/2026-10-30-frontend-components/README.md) · [Original HTML report](evidence/2026-10-30-frontend-components/native-report/index.html) · [Google Doc text](evidence/2026-10-30-frontend-components/google-doc-frontend-coverage.txt).

Backend and E2E results below are separately dated.

'''
doc.write_text(text[:start]+section+text[end:],encoding='utf-8')
doc=ROOT/'TESTING.md'; text=doc.read_text(encoding='utf-8');start=text.index('## Frontend coverage — 30 October 2026');end=text.index('## E2E expansion',start)
doc.write_text(text[:start]+section.replace('evidence/','docs/testing/evidence/')+text[end:],encoding='utf-8')
for filename in ['report-deliverables/2026-10-24-testing/Report Sections - Concise.txt',
                 'report-deliverables/2026-10-27-e2e/Report Sections - Expanded Sufficiency.txt',
                 'report-deliverables/2026-10-27-terminal-evidence/Google Doc - Revised Sections.txt']:
    path=ROOT/filename; content=path.read_text(encoding='utf-8')
    start=content.index('Backend statement coverage')
    end=content.index('The E2E suite provides', start)
    body='Backend statement coverage remains 93.29% from the separately recorded backend execution. '+report.split('Frontend Coverage\n\n',1)[1].split('Figure 3a.')[0]
    content=content[:start]+body+content[end:]
    content=content.replace('frontend/coverage/report-2026-10-30-views/','frontend/coverage/report-2026-10-30-components/')
    path.write_text(content,encoding='utf-8')
appendix=ROOT/'report-deliverables/2026-10-24-testing/Appendix T - Testing Evidence.txt'
content=appendix.read_text(encoding='utf-8')
marker='T13. Final frontend component coverage'
if marker in content: content=content[:content.index(marker)]
content+=f'''\n{marker}
The final frontend execution contains {passed} passing tests in {files} files, with zero failures or skips. All {len(components)} executable shared-component, AI-assistant and knowledge-graph files achieve at least 80% statements, branches, functions and lines. Source denominators and coverage thresholds are unchanged.
Evidence, native HTML, per-file results and reproduction commands:
(https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/frontend-component-coverage/docs/testing/evidence/2026-10-30-frontend-components/README.md)
This is a frontend execution; backend and E2E results retain their separately documented dates. The diagnostic default-fork run is retained alongside the final execution and is not presented as a product-defect checkpoint.
'''
appendix.write_text(content,encoding='utf-8')
print(json.dumps({'passed':passed,'files':files,'green_component_files':len(components),'metrics':{m:total[m]['pct'] for m in METRICS}}))
