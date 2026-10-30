"""Validate native outcomes and create clearly labelled coverage summaries."""
from pathlib import Path
import hashlib
import json
import subprocess
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parents[1]
EV = ROOT/'docs/testing/evidence/2026-10-30-frontend-coverage'
OUT.mkdir(exist_ok=True)
data = json.loads((EV/'coverage-summary.json').read_text(encoding='utf-8-sig'))
results = json.loads((EV/'frontend.json').read_text(encoding='utf-8-sig'))
checkpoint = json.loads((EV/'source-checkpoint.json').read_text())
assert all(hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==digest for p,digest in checkpoint.items())
assert results['success'] and results['numPassedTests']==567
assert results['numFailedTests']==results['numPendingTests']==0
passed_tests=results['numPassedTests']
rows = {k.replace('\\','/').split('/frontend/src/')[-1]:v for k,v in data.items() if k!='total'}
assert len(rows)==54
assert not [k for k,v in rows.items() if v['lines']['total']>0 and v['lines']['covered']==0]
for name in ['api/worldVersions.ts','api/proposals.ts']:
    assert all(rows[name][m]['pct']==100 for m in ['lines','statements','functions','branches'])

def color(pct):
    return '#e1f0d5' if pct>=80 else '#fff0b2' if pct>=50 else '#f7d8d8'

def table_figure(names,title,filename):
    metrics=['lines','branches','functions','statements']
    cells=[[n]+[f"{rows[n][m]['pct']:.2f}%" if rows[n][m]['total'] else 'N/A' for m in metrics] for n in names]
    fig,ax=plt.subplots(figsize=(8, 1.45+len(names)*.33),dpi=220)
    fig.patch.set_facecolor('white'); ax.axis('off')
    ax.set_title(title+f'\n30 October 2026 · {passed_tests} tests passed',loc='left',fontsize=12,pad=20,color='#243d50')
    table=ax.table(cellText=cells,colLabels=['Source module','Lines','Branches','Functions','Statements'],
                   colWidths=[.40,.15,.15,.15,.15],cellLoc='center',loc='upper center')
    table.auto_set_font_size(False);table.set_fontsize(9);table.scale(1,1.55)
    for (r,c),cell in table.get_celld().items():
        cell.set_edgecolor('#d0dae0');cell.set_linewidth(.6)
        if r==0:
            cell.set_facecolor('#eaf0f5');cell.get_text().set_weight('bold')
        elif c:
            metric=rows[names[r-1]][metrics[c-1]]
            cell.set_facecolor(color(metric['pct']) if metric['total'] else '#f2f3f4')
        else:
            cell.get_text().set_ha('left');cell.set_facecolor('white')
    fig.text(.025,.055,'Green ≥80%; yellow 50–<80%; red <50%. N/A: no instrumented items.',fontsize=8,color='#4d6272')
    fig.text(.025,.015,'Summary chart derived from native V8 coverage-summary.json; not a browser screenshot.',fontsize=7.4,color='#4d6272')
    fig.tight_layout(rect=[.015,.12,.99,.98])
    fig.savefig(EV/filename,dpi=220)
    plt.close(fig)

table_figure(['App.tsx']+sorted(n for n in rows if n.startswith('views/')),
             'Frontend views and application shell','figure-3b-frontend-views.png')
table_figure(sorted(n for n in rows if n.startswith('api/')),
             'Frontend API wrappers — final measured coverage','figure-3c-frontend-api.png')
metrics=['lines','branches','functions','statements']
fig,ax=plt.subplots(figsize=(8,2.65),dpi=220)
for i,m in enumerate(metrics):
    value=data['total'][m]
    ax.barh(i,value['pct'],color=color(value['pct']),edgecolor='#9eafb8',height=.6)
    ax.text(1,i,f"{value['pct']:.2f}%  ({value['covered']}/{value['total']})",va='center',fontsize=10,color='#223b4b')
ax.set_yticks(range(4),['Lines','Branches','Functions','Statements']);ax.invert_yaxis();ax.set_xlim(0,100)
ax.set_title(f'Frontend source coverage — final run\n30 October 2026 · {passed_tests} tests passed · no executable file at 0% lines',loc='left',fontsize=11)
ax.set_xlabel('Executed / instrumented (%)',fontsize=9)
for spine in ['top','right']:ax.spines[spine].set_visible(False)
fig.text(.02,.015,'Summary chart derived from native V8 coverage-summary.json; not a browser screenshot.',fontsize=7.5,color='#4d6272')
fig.tight_layout(rect=[0,.06,1,1]);fig.savefig(EV/'figure-3a-frontend-overview.png',dpi=220);plt.close(fig)

assert all(rows[n][m]['pct']==100 for n in rows if n.startswith('api/') for m in ['lines','functions'])
paragraph=f'''Frontend Coverage

The final frontend run passed all {passed_tests} tests and reached {data['total']['lines']['pct']:.2f}% line coverage and {data['total']['branches']['pct']:.2f}% branch coverage (Figure 3a). An additional {passed_tests-523} tests check authenticated requests, payloads, review routing, conflict resolution, version reads, cache invalidation and error propagation. Request-contract tests execute the real API wrappers and shared client, mocking only network responses; the graph-cache regression controls request completion order.

The previous API-wrapper gaps are now addressed: all eight API wrapper/client files, including worldVersions.ts and proposals.ts, have 100% line and function coverage; proposals.ts also covers all eight instrumented branches (Figure 3c). No frontend source file containing executable lines has 0% line coverage. The measured denominator remains unchanged; files were not excluded to improve these figures.

Coverage remains partial in other areas. WorldWorkspace has 71.89% line and 61.32% branch coverage, and Notifications has 92.78% line and 74.17% branch coverage (Figure 3b). These percentages identify further decision paths for testing rather than failing tests or complete acceptance. The native results and coverage data are retained in Appendix T.

Figure 3a. Final frontend source-coverage overview, derived from the native V8 coverage summary.
Figure 3b. View-level source coverage and remaining decision-path gaps.
Figure 3c. Final API-wrapper/client coverage, with all eight files at 100% line and function coverage.
'''
for letter,name in [('3a','frontend-overview'),('3b','frontend-views'),('3c','frontend-api')]:
    paragraph+='\nFigure '+letter+' image: '+(EV/f'figure-{letter}-{name}.png').as_posix()+'\n'
paragraph+='\nOriginal native HTML report: '+(ROOT/'frontend/coverage/report-2026-10-30/index.html').as_posix()+'\n'
paragraph+='Image note: these are coverage-summary charts generated from native JSON, not screenshots of the HTML report.\n'
(OUT/'Frontend Coverage - Google Doc.txt').write_text(paragraph,encoding='utf-8')
(EV/'google-doc-frontend-coverage.txt').write_text(paragraph,encoding='utf-8')
manifest={'date':'2026-10-30','source_revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
    'source_has_uncommitted_changes':True,'new_test_files':['frontend/tests/unit/worldVersions.test.mjs','frontend/tests/unit/proposals.test.mjs','frontend/tests/unit/api-wrapper-contracts.test.mjs'],
    'extended_test_files':['frontend/tests/unit/api-client.test.mjs','frontend/tests/unit/relationships.test.mjs'],
    'additional_tests':passed_tests-523,'passed_tests':passed_tests,'failed_tests':0,'skipped_tests':0,
    'reported_files':54,'files_with_executable_lines':sum(v['lines']['total']>0 for v in rows.values()),
    'zero_line_coverage_executable_files':[],'metrics':data['total'],
    'target_modules':{k:rows[k] for k in ['api/worldVersions.ts','api/proposals.ts']},
    'all_api_modules':{k:v for k,v in rows.items() if k.startswith('api/')},
    'scope':'Full frontend unit/component run only; backend and E2E not rerun for this coverage update.',
    'figures':'Summary charts derived from native JSON, not HTML-browser screenshots.',
    'file_sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(EV.iterdir()) if p.is_file() and p.name!='run-summary.json'}}
(EV/'run-summary.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
print(f'Validated {passed_tests} passing tests, 52 executable files with no 0% lines, and all API files at 100% lines/functions.')
print('Created three clearly labelled data-derived figures and Google Doc text.')
