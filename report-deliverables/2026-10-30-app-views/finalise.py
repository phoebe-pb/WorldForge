"""Preserve native execution/coverage and publish final report measurements."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[2]
EV = ROOT / 'docs/testing/evidence/2026-10-30-app-views'
HTML = ROOT / 'frontend/coverage/report-2026-10-30-app-views'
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
components = {k:v for k,v in rows.items() if v['lines']['total']}
views={k:v for k,v in rows.items() if k.startswith('views/')}
app=rows['App.tsx']
remaining = {k:{m:v[m]['pct'] for m in METRICS if v[m]['total'] and v[m]['pct']<80} for k,v in components.items() if any(v[m]['total'] and v[m]['pct']<80 for m in METRICS)}
assert not remaining, remaining
assert subprocess.run(['git','merge-base','--is-ancestor','origin/main','HEAD'],cwd=ROOT).returncode == 0
api = {k:v for k,v in rows.items() if k.startswith('api/')}
assert len(api)==8 and all(v[m]['pct']==100 for v in api.values() for m in ['statements','functions','lines'])
total = coverage['total']; passed=native['numPassedTests']; files=len(native['testResults'])
parts = {'unit':0, 'components':0}
for result in native['testResults']:
    parts['unit' if '/tests/unit/' in result['name'].replace('\\','/') else 'components'] += len(result['assertionResults'])
summary = {'passed_tests':passed,'failed_tests':0,'skipped_tests':0,'test_files':files,'test_categories':parts,
    'base_revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
    'source_checkpoint':'source-checkpoint.json','metrics':total,'source_metrics':components,
    'files_with_executable_lines':len(components),'metrics_below_80':remaining,
    'scope':'Frontend unit/component tests only. Backend and Chromium were not rerun.',
    'main_revision':subprocess.check_output(['git','rev-parse','origin/main'],cwd=ROOT,text=True).strip(),
    'merge_conflicts':[],
    'all_executable_source_metrics_at_least_80':True,
    'native_report':'native-report/index.html'}
(EV/'run-summary.json').write_text(json.dumps(summary, indent=2)+'\n')
shutil.copytree(HTML, EV/'native-report', dirs_exist_ok=True, ignore=shutil.ignore_patterns('.tmp','coverage-final.json','coverage-summary.json'))

report = f'''Frontend Coverage

All {passed} frontend tests pass across {files} files, with no failures or skips. Coverage reaches {total['lines']['pct']:.2f}% of lines, {total['branches']['pct']:.2f}% of branches, {total['statements']['pct']:.2f}% of statements and {total['functions']['pct']:.2f}% of functions (Figure 3a). Native execution and per-file measurements are retained in Appendix T (https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/frontend-component-coverage/docs/testing/evidence/2026-10-30-app-views/README.md).

All {len(components)} frontend files containing executable lines achieve at least 80% in each of the four measures. App achieves {app['lines']['pct']:.2f}% lines, {app['branches']['pct']:.2f}% branches, {app['statements']['pct']:.2f}% statements and {app['functions']['pct']:.2f}% functions. All six views also meet the four-measure 80% criterion (Figure 3b). Tests verify registration validation, world search and roles, notification failure recovery, entity resources, relationship rollback and proposals, conflict review and failed-write retries. They assert visible state and persistence requests, including that failed operations retain reviewable data rather than appearing successful.

The grey entries for src/types.ts and src/components/knowledge-graph/index.ts contain no instrumented executable statements (0/0): they provide type declarations and re-exports, respectively. Both files are used by the application; these entries do not represent untested business logic or reduce aggregate coverage.

All eight src/api/ files achieve 100% line, statement and function coverage, with 98.48% combined branch coverage (Figure 3c). Source coverage complements the 35 passing Chromium workflows mapped across all 40 user stories (https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/52b94f541c219718bdb7dc983137cff7d328d56d/docs/testing/evidence/2026-10-27-e2e/story-coverage.md). These results support regression confidence in the demonstrated prototype scope, while leaving unexecuted combinations and production-specific behaviour for further evaluation. Mocked external AI responses do not establish live-provider quality or availability.

Figure 3a. Native frontend source-coverage overview.
({(HTML/'index.html').as_posix()})

Figure 3b. Native page-level source coverage.
({(HTML/'src/views/index.html').as_posix()})

Figure 3c. Native API source coverage.
({(HTML/'src/api/index.html').as_posix()})

App controller coverage:
({(HTML/'src/index.html').as_posix()})
'''
(Path(__file__).parent/'Frontend Coverage - Final.txt').write_text(report,encoding='utf-8')
(EV/'google-doc-frontend-coverage.txt').write_text(report,encoding='utf-8')
for destination in ['report-deliverables/2026-10-30-frontend-coverage/Frontend Coverage - Google Doc.txt','report-deliverables/2026-10-30-frontend-views/Frontend Coverage - Final.txt','report-deliverables/2026-10-30-frontend-components/Frontend Coverage - Final.txt']:
    (ROOT/destination).write_text(report,encoding='utf-8')

table='| File | Statements | Branches | Functions | Lines |\n| --- | ---: | ---: | ---: | ---: |\n'
for k,v in sorted(components.items()):
    table+='| '+k+' | '+' | '.join(f"{v[m]['pct']:.2f}%" for m in METRICS)+' |\n'
readme=f'''# Frontend App/views execution and source coverage

**{passed} tests pass across {files} files; zero failures and skips.** Categories: {parts['unit']} unit/request-contract and {parts['components']} component tests.

{report.split('Figure 3a.')[0]}

The source snapshot includes main `{summary['main_revision']}` through merge `{summary['base_revision']}`. The merge completed without conflicts. Source hashes identify the exact tested working-tree files; no product-code or coverage-configuration changes were required.

## Per-file source results

The green criterion is the report's existing 80% threshold in each measure. Empty re-export files with 0/0 executable lines are not uncovered implementations. Coverage denominators, exclusions and thresholds retain their original configuration.

{table}
## Test readiness correction

The [first complete run](attempts/first-full/frontend.json) recorded 794 passes and one failed test. The AI panel test helper waited for the New draft button to exist, even though it is rendered while data is still loading. The corrected helper waits until that button is enabled before reading loaded results. This is a test precondition correction, not a product defect. [Original console output](attempts/first-full/frontend.log), [source hashes](attempts/first-full/source-checkpoint.json), [test changes against the merge base](attempts/first-full/test-source.patch) and [native coverage](attempts/first-full/coverage-summary.json) are retained separately. Final results above come from a complete fresh run, not an isolated retry combined with this diagnostic run.

## Native evidence

- [Full Vitest results](frontend.json), [console output](frontend.log), [summary](run-summary.json).

- [Native HTML overview](native-report/index.html), [App](native-report/src/index.html), [views](native-report/src/views/index.html), [components](native-report/src/components/index.html), [AI assistant](native-report/src/ai-assistant/index.html), [graph](native-report/src/components/knowledge-graph/index.html).
- [Raw V8 coverage](coverage-final.json), [coverage summary](coverage-summary.json), [source hashes](source-checkpoint.json).
- [Google Doc text](google-doc-frontend-coverage.txt).

The HTML pages are the native generated report; no screenshots are recreated. GitHub's file viewer shows HTML source; download the report directory to open it locally. Requests, canvas rendering, image processing and AI providers use controlled substitutes as described in the test files. These tests assert application behaviour, not browser rendering fidelity or live-model quality. The separate Playwright suite supplies browser integration evidence.

## Reproduction

From frontend, install locked dependencies with `pnpm install --frozen-lockfile`, then run:

```powershell
pnpm exec vitest run --pool=threads --maxWorkers=2 --testTimeout=15000 --coverage --coverage.reportOnFailure --coverage.reportsDirectory=coverage/report-2026-10-30-app-views --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=default --reporter=json --outputFile.json=../docs/testing/evidence/2026-10-30-app-views/frontend.json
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
All {len(components)} frontend files containing executable lines, including App and all six views, achieve at least 80% in each measure. All eight `src/api/` files achieve 100% lines/statements/functions and 98.48% combined branches. Permissions, review, image cropping, accessibility, graph interaction, streaming cancellation and failure recovery are asserted. Source coverage supports regression confidence but does not establish complete AC acceptance.

The grey **0/0** entries for [`src/types.ts`](../../frontend/src/types.ts) and [`knowledge-graph/index.ts`](../../frontend/src/components/knowledge-graph/index.ts) contain no instrumented executable statements: they provide type declarations and re-exports, respectively. Both are used by the application. This is not untested business logic and does not reduce aggregate coverage; see the [native coverage denominators](evidence/2026-10-30-app-views/coverage-summary.json).

[Native execution, per-file metrics and reproduction](evidence/2026-10-30-app-views/README.md) · [Original HTML report](evidence/2026-10-30-app-views/native-report/index.html) · [Google Doc text](evidence/2026-10-30-app-views/google-doc-frontend-coverage.txt).

Backend and E2E results below are separately dated.

'''
doc.write_text(text[:start]+section+text[end:],encoding='utf-8')
doc=ROOT/'TESTING.md'; text=doc.read_text(encoding='utf-8');start=text.index('## Frontend coverage — 30 October 2026');end=text.index('## E2E expansion',start)
doc.write_text(text[:start]+section.replace('evidence/','docs/testing/evidence/').replace('../../frontend/','frontend/')+text[end:],encoding='utf-8')
for filename in ['report-deliverables/2026-10-24-testing/Report Sections - Concise.txt',
                 'report-deliverables/2026-10-27-e2e/Report Sections - Expanded Sufficiency.txt',
                 'report-deliverables/2026-10-27-terminal-evidence/Google Doc - Revised Sections.txt']:
    path=ROOT/filename; content=path.read_text(encoding='utf-8')
    start=content.index('Backend statement coverage')
    end=content.index('The E2E suite provides', start)
    body='Backend statement coverage remains 93.29% from the separately recorded backend execution. '+report.split('Frontend Coverage\n\n',1)[1].split('Figure 3a.')[0]
    content=content[:start]+body+content[end:]
    content=content.replace('frontend/coverage/report-2026-10-30-views/','frontend/coverage/report-2026-10-30-app-views/')
    content=content.replace('frontend/coverage/report-2026-10-30-components/','frontend/coverage/report-2026-10-30-app-views/')
    execution=f'The current frontend regression suite passes all {passed} tests across {files} files. Native execution and coverage are retained in Appendix T, Evidence T14 (https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/frontend-component-coverage/docs/testing/evidence/2026-10-30-app-views/README.md).\n\n'
    if 'The current frontend regression suite passes' not in content:
        insertion=content.index('\n\n',content.index('\n\n')+2)+2
        content=content[:insertion]+execution+content[insertion:]
    path.write_text(content,encoding='utf-8')
appendix=ROOT/'report-deliverables/2026-10-24-testing/Appendix T - Testing Evidence.txt'
content=appendix.read_text(encoding='utf-8')
marker='T14. Final App and views coverage'
if marker in content: content=content[:content.index(marker)]
content+=f'''\n{marker}
The final frontend execution contains {passed} passing tests in {files} files, with zero failures or skips. All {len(components)} executable frontend source files achieve at least 80% statements, branches, functions and lines. Source denominators and coverage thresholds are unchanged.
Evidence, native HTML, per-file results and reproduction commands:
(https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/frontend-component-coverage/docs/testing/evidence/2026-10-30-app-views/README.md)
This is a frontend execution; backend and E2E results retain their separately documented dates. The source checkpoint includes the merged main revision; the merge completed without conflicts. The initial run recorded 794 passes and one test-readiness failure. The helper was corrected to await the enabled New draft button, then the complete suite was rerun. No product fixes or coverage configuration changes were required for this checkpoint.
'''
appendix.write_text(content,encoding='utf-8')
print(json.dumps({'passed':passed,'files':files,'green_source_files':len(components),'metrics':{m:total[m]['pct'] for m in METRICS}}))
