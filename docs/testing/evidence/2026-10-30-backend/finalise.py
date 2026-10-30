"""Archive native backend coverage and derive report data after pytest completes."""
import hashlib
import json
import re
import shutil
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
coverage = json.loads((HERE / 'backend-coverage.json').read_text(encoding='utf-8'))
cases = ET.parse(HERE / 'backend.xml').getroot().findall('.//testcase')
assert cases and not any(c.find('failure') is not None or c.find('error') is not None or c.find('skipped') is not None for c in cases)
passed = re.findall(r'\b(\d+) passed\b', (HERE / 'backend.log').read_text(encoding='utf-8-sig'))
assert passed and int(passed[-1]) == len(cases), 'Wait for the complete log and matching JUnit before finalising.'
totals = coverage['totals']
files = coverage['files']
executable = {name: data for name, data in files.items() if data['summary']['num_statements']}
minimum = min(data['summary']['percent_covered'] for data in executable.values())
warnings = re.findall(r'\b(\d+) warnings\b', (HERE / 'backend.log').read_text(encoding='utf-8-sig'))
baseline_commit = '285a424a4dc9d2f46ff139232a4721804366a761'
baseline = json.loads(subprocess.check_output(['git', 'show', baseline_commit + ':docs/testing/evidence/2026-10-30-backend/backend-coverage.json'], cwd=ROOT, text=True))
function_comparison = []
for filename, data in baseline['files'].items():
    for name, original in data.get('functions', {}).items():
        if not name or not original['summary']['num_statements'] or original['summary']['percent_covered'] >= 80:
            continue
        current = files[filename]['functions'][name]
        function_comparison.append({'file': filename, 'function': name,
            'before': original['summary']['percent_covered'], 'after': current['summary']['percent_covered'],
            'missing_lines': current['missing_lines']})
(HERE / 'function-coverage.json').write_text(json.dumps({'baseline_commit': baseline_commit, 'functions': function_comparison}, indent=2) + '\n', encoding='utf-8')
function_rows = ['| Function | Before | Current |', '| --- | ---: | ---: |']
function_rows += [f"| `{row['function']}` | {row['before']:.2f}% | {row['after']:.2f}% |" for row in function_comparison]
function_note = '''The Functions tab measures statement coverage within each function; it is not branch coverage. Two after-validators retain 66.67%: `EntityProposalCreate.action_must_be_entity_change` and `RelationshipProposalCreate.action_must_be_relationship_change`. Their argument is already a validated four-member `ProposalAction` enum, and the subsequent membership check repeats those exact four members. Unsupported raw inputs are rejected by Pydantic's enum validation before these validators run. Tests assert all four supported actions and the unsupported-input rejection. The same defensive branch leaves the containing `RelationshipProposalCreate` class at 75% (3/4 statements); every other class with measurable statements reaches at least 80%. The remaining defensive raises cannot be reached by a normally validated request; no direct invalid-type calls, exclusions or threshold changes were used to inflate their percentages.'''
(HERE / 'function-coverage.md').write_text('# Function-level statement coverage\n\n[Native Functions view](native-report/function_index.html) · [Source data](function-coverage.json)\n\n' + '\n'.join(function_rows) + '\n\n' + function_note + '\n', encoding='utf-8')
summary = {
    'date': '2026-10-30',
    'base_commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
    'passed': len(cases), 'failed': 0, 'errors': 0, 'skipped': 0,
    'unit': sum('tests.unit.' in c.attrib.get('classname', '') for c in cases),
    'integration': sum('tests.integration.' in c.attrib.get('classname', '') for c in cases),
    'totals': totals,
    'executable_files': len(executable),
    'zero_coverage_executable_files': [name for name, data in executable.items() if not data['summary']['covered_lines']],
    'removed_modules': {'app/db/reset_schema.py': 20, 'app/db/seed_wizarding_world.py': 104},
    'historical_statements': 5066,
    'measurement': 'Statements only; branch coverage was not collected. No exclusions or thresholds changed.',
    'source_sha256': {
        str(p.relative_to(ROOT)).replace('\\', '/'): hashlib.sha256(p.read_bytes()).hexdigest()
        for folder in ('backend/app', 'backend/tests')
        for p in sorted((ROOT / folder).rglob('*.py'))
        if '__pycache__' not in p.parts
    },
}
(HERE / 'run-summary.json').write_text(json.dumps(summary, indent=2) + '\n', encoding='utf-8')
shutil.copytree(ROOT / 'backend/htmlcov/report-2026-10-30', HERE / 'native-report', dirs_exist_ok=True)
percent = totals['percent_covered']
link = 'https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/frontend-component-coverage/docs/testing/evidence/2026-10-30-backend/README.md'
text = f'''Backend Coverage

All {len(cases):,} backend tests pass, with no failures, errors or skips. Statement coverage reaches {percent:.2f}% ({totals['covered_lines']:,}/{totals['num_statements']:,}; Figure 4). Tests check permissions, validation, transaction integrity, version restoration, image archives and AI transport failures. They verify that failed or superseded operations do not overwrite newer state or retain partial results ({link}).

The {len(executable)} modules containing executable statements range from {minimum:.2f}% to 100% coverage, with none at 0%. Remaining gaps include provider interruptions, concurrent cancellation, selected authorization rejections and PostgreSQL migration paths. Passing tests and high statement coverage support regression confidence; they do not establish branch completeness, live AI quality or production-database compatibility.

Function-level review covers image-stream interruption/retry, deleted targets, missing archives, relationship-world validation and input normalization. Two action validators retain 66.67% because unsupported values are rejected by enum validation before their redundant defensive error branches; tests verify all four legal actions and illegal-value rejection. Detailed function results are retained with the native report ({link.replace('README.md', 'function-coverage.md')}).

The unused schema-reset helper and optional demo-data seeder are removed, including the README seeding instructions. This removes 124 statements from the historical coverage denominator; the percentage change therefore reflects both additional testing and this smaller source scope. Test fixtures remain isolated from application data.

Figure 4. Native backend statement-coverage report.
({(ROOT / 'backend/htmlcov/report-2026-10-30/index.html').as_posix()})
'''
(HERE / 'google-doc-backend-coverage.txt').write_text(text, encoding='utf-8')
rows = ['| File | Statements covered | Coverage |', '| --- | ---: | ---: |']
for name, data in executable.items():
    stat = data['summary']
    rows.append(f"| {name} | {stat['covered_lines']}/{stat['num_statements']} | {stat['percent_covered']:.2f}% |")
readme = f'''# Backend execution and statement coverage — 30 October 2026

**{len(cases):,} tests pass; zero failures, errors or skips.** Statement coverage: **{percent:.2f}%** ({totals['covered_lines']}/{totals['num_statements']}). Branch coverage was not collected.

[Native execution log](backend.log) · [JUnit outcomes](backend.xml) · [Coverage JSON](backend-coverage.json) · [Original HTML](native-report/index.html) · [Source hashes and totals](run-summary.json) · [Google Doc text](google-doc-backend-coverage.txt)

## Scope and evidence

New assertions exercise legacy world-snapshot reconstruction, audit reference detachment and numbering migration, image resource archives and recovery, proposal baselines/conflicts, provider validation and HTTP/SSE protocols, and route permissions, interrupted/superseded generation and failed crop persistence. External AI is mocked; API/database tests execute real handlers and disposable SQLite transactions.

The unused destructive `reset_schema.py` helper (20 statements) and optional demo-data seeder `seed_wizarding_world.py` (104 statements) were removed at the user's request. Its README instructions and newly authored seeder-only tests were removed too. The historical denominator was 5066 statements; this run measures {totals['num_statements']}. Removal is a scope change, not new test execution. No exclusions or coverage thresholds changed. Real application databases were not edited. Synthetic test fixtures remain necessary for repeatable tests. Archived historical evidence is unchanged.

During test authoring, a reserved pytest parameter name, a missing legacy-renumbering precondition and a missing required entity type in the foreign-world fixture were corrected before the full regression run. These were test setup errors, not newly demonstrated product defects. Existing historical bug/fix checkpoints remain documented separately. Function-level tests change no application source relative to `285a424`; that committed report remains the preserved 965-test baseline.

## Reproduce

From `backend/`, with dependencies installed, run one pytest process at a time:

```powershell
$env:COVERAGE_FILE = '../docs/testing/evidence/2026-10-30-backend/.coverage'
.venv/Scripts/python.exe -m pytest -p no:cacheprovider --cov=app --cov-report=term-missing --cov-report=html:htmlcov/report-2026-10-30 --cov-report=json:../docs/testing/evidence/2026-10-30-backend/backend-coverage.json --junitxml=../docs/testing/evidence/2026-10-30-backend/backend.xml --basetemp=tests/.tmp-backend-full-2026-10-30
.venv/Scripts/python.exe -m coverage html --precision=2 -d htmlcov/report-2026-10-30
```

The test conftest sets a disposable `backend/tests/test.db`; do not point these fixtures at application databases. HTML is the native coverage.py output, not a reconstructed image. A screenshot is separate from this HTML artifact and must be captured from an actual rendered report.

## Sufficiency and remaining limits

All {len(executable)} modules with executable statements reach {minimum:.2f}% or higher; none has zero executed statements. Image archives/context/proposal baselines, authentication and version restoration reach 100% statements. The remaining {totals['missing_lines']} statements include provider interruptions, concurrent generation/cancellation guards, selected authorization rejections and PostgreSQL-only migration paths. These remain test targets, except for the two redundant enum guards explained below. Database isolation, denied writes and retained state are asserted, supporting regression confidence in the prototype. This statement-only run does not establish branch completeness, live-provider availability or PostgreSQL behaviour. The run emitted {warnings[-1] if warnings else 'unparsed'} warnings, retained in the native log and not counted as test failures.

## Function-level evidence

[Function comparison and precise limits](function-coverage.md) · [Native Functions view](native-report/function_index.html)

{function_note}

## Per-module statement coverage

''' + '\n'.join(rows) + '\n'
(HERE / 'README.md').write_text(readme, encoding='utf-8')
delivery = ROOT / 'report-deliverables/2026-10-30-backend'
delivery.mkdir(parents=True, exist_ok=True)
(delivery / 'Backend Coverage - Final.txt').write_text(text, encoding='utf-8')
for destination, prefix in [(ROOT / 'docs/testing/README.md', 'evidence/2026-10-30-backend/'),
                            (ROOT / 'TESTING.md', 'docs/testing/evidence/2026-10-30-backend/')]:
    original = destination.read_text(encoding='utf-8')
    title = '## Backend coverage — 30 October 2026'
    if title in original:
        start = original.index(title)
        end = original.find('\n## ', start + len(title))
        original = original[:start] + (original[end + 1:] if end >= 0 else '')
    section = f'''{title}

**{len(cases):,} backend tests pass**, with zero failures, errors or skips. Statement coverage reaches **{percent:.2f}%** ({totals['covered_lines']}/{totals['num_statements']}). Branch coverage was not collected. Tests assert snapshot restoration, audit integrity, image archive recovery, proposal conflicts, permissions and failed/superseded AI generation. External providers are mocked; database tests use disposable SQLite.

The [function-level comparison]({prefix}function-coverage.md) separates file totals from per-function statement coverage. Two redundant action guards remain at 66.67%: enum validation rejects unsupported values before those error branches; tests verify supported and unsupported inputs through the public schemas.

The unused schema-reset helper and optional demo-data seeder, including its README instructions and seeder-only tests, are removed. This removes 124 statements from the historical 5066-statement denominator; the percentage change reflects both new assertions and source removal. Application databases were not edited, and synthetic test fixtures remain. No exclusions or coverage thresholds changed.

[Execution and reproduction]({prefix}README.md) · [Native HTML]({prefix}native-report/index.html) · [Native JUnit]({prefix}backend.xml) · [Coverage denominators and source hashes]({prefix}run-summary.json) · [Google Doc text]({prefix}google-doc-backend-coverage.txt).

'''
    marker = '## Frontend coverage — 30 October 2026'
    assert marker in original
    destination.write_text(original.replace(marker, section + marker, 1), encoding='utf-8')
print(json.dumps({k:v for k,v in summary.items() if k != 'source_sha256'}, indent=2))
