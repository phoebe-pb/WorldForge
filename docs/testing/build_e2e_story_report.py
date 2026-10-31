"""Derive user-story workflow coverage from native Playwright JSON annotations.



This measures mapped story workflows, not all acceptance criteria or source lines.

Usage: python docs/testing/build_e2e_story_report.py <native-report.json>

"""

from pathlib import Path

import hashlib

import html
import os

import json

import re

import subprocess

import sys



ROOT = Path(__file__).resolve().parents[2]





def build(native_path):

    native_path = Path(native_path).resolve()

    out = native_path.parent

    native = json.loads(native_path.read_text(encoding='utf-8-sig'))
    assert not native.get('errors'), 'Native Playwright run contains global errors'
    assert all(native['stats'][k] == 0 for k in ['skipped', 'unexpected', 'flaky']), 'Native outcomes are not clean'

    source_stories = {}

    for path in sorted((ROOT / 'docs/user_story').glob('*.md')):

        for match in re.finditer(r'^## (US-E\d+-\d+)\s+[^\w\s]+\s*(.+)$', path.read_text(encoding='utf-8'), re.M):

            source_stories[match[1]] = {'title': match[2].strip(), 'source': path.relative_to(ROOT).as_posix()}

    assert len(source_stories) == 40, 'Review the requirement inventory if the story count changes'

    cases = []



    def visit(suite):

        for spec in suite.get('specs', []):

            for test in spec['tests']:

                if test.get('projectName') != 'chromium':

                    continue

                annotations = test.get('annotations', [])

                ids = sorted({a['description'] for a in annotations if a['type'] == 'user_story'})

                assert ids, 'Unmapped test: ' + spec['title']

                assert set(ids) <= set(source_stories), ids

                results = test.get('results', [])

                passed = (test.get('status') == 'expected' and test.get('expectedStatus') == 'passed'

                          and len(results) == 1 and results[0]['status'] == 'passed')

                cases.append({'title': spec['title'], 'source': 'frontend/tests/e2e/' + spec['file'].replace('\\', '/'),

                              'line': spec['line'], 'stories': ids, 'passed_without_retry': passed,

                              'status': test['status'], 'attempt_statuses': [r['status'] for r in results]})

        for child in suite.get('suites', []):

            visit(child)



    for suite in native['suites']:

        visit(suite)

    rows = []

    key = lambda sid: tuple(map(int, re.findall(r'\d+', sid)))

    for sid in sorted(source_stories, key=key):

        matched = [c for c in cases if sid in c['stories']]

        status = 'Passed' if matched and all(c['passed_without_retry'] for c in matched) else 'Incomplete'

        rows.append({'id': sid, **source_stories[sid], 'status': status, 'tests': matched})

    covered = sum(row['status'] == 'Passed' for row in rows)

    summary = {'date': native['stats']['startTime'], 'source_revision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),

               'branch': subprocess.check_output(['git', 'branch', '--show-current'], cwd=ROOT, text=True).strip(),

               'source_has_uncommitted_changes': bool(subprocess.check_output(['git', 'status', '--porcelain', '--untracked-files=no'], cwd=ROOT, text=True).strip()),

               'native_file': native_path.name, 'native_sha256': hashlib.sha256(native_path.read_bytes()).hexdigest(),

               'stats': native['stats'], 'distinct_chromium_cases': len(cases), 'stories_passed': covered,

               'stories_total': len(rows), 'workflow_coverage_percent': covered / len(rows) * 100,

               'scope': 'At least one explicitly asserted workflow per story; not complete AC coverage or source-code coverage. Real browser/frontend/backend/SQLite. External AI adapters deterministic; no claim about live-provider quality or word-count accuracy.',

               'stories': rows}

    sources = [ROOT / c['source'] for c in cases]

    sources += [ROOT / 'frontend/tests/e2e/support.ts', ROOT / 'frontend/playwright.config.ts', ROOT / 'backend/tests/e2e_support/server.py']

    assert len({(c['source'], c['title']) for c in cases}) == len(cases), 'Duplicate native test cases'
    assert len(cases) == native['stats']['expected'], 'Native case count does not match the Chromium inventory'
    summary['source_sha256'] = {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(sources))}

    checkpoint_path = out / 'source-checkpoint.json'
    if checkpoint_path.exists():
        checkpoint = json.loads(checkpoint_path.read_text(encoding='utf-8'))
        assert summary['source_sha256'] == checkpoint, 'Test sources changed between shards and report generation'
        summary['source_checkpoint_sha256'] = hashlib.sha256(checkpoint_path.read_bytes()).hexdigest()
    shard_paths = sorted(out.glob('shard-*.json'))
    if shard_paths:
        assert len(shard_paths) == 5, 'Expected all five native shards'
        shard_data = [json.loads(p.read_text(encoding='utf-8-sig')) for p in shard_paths]
        assert all(not d.get('errors') and d['stats']['expected'] == 7 and all(d['stats'][k] == 0 for k in ['skipped','unexpected','flaky']) for d in shard_data), 'A shard is incomplete'
        summary['execution_mode'] = 'Five sequential Playwright shards, combined by native merge-reports'
        summary['shard_sha256'] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in shard_paths}
    (out / 'story-coverage.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')

    lines = ['# E2E user-story workflow coverage', '',

             f'Native execution: **{len(cases)} Chromium cases; {covered}/{len(rows)} stories have passing mapped workflow evidence**.', '',

             'Execution uses five sequential shards merged by native Playwright reporting. This is story-level workflow coverage. It does not mean all ACs, role/input combinations, browsers or source lines are covered. AI uses deterministic adapters at the external-provider boundary; all application routes, permissions, retrieval and persistence remain real.', '',

             f'[Native results]({native_path.name}) · [Machine-readable mapping](story-coverage.json)', '',

             '| Story | Workflow result | Executed test evidence |', '| --- | --- | --- |']

    for row in rows:

        names = '<br>'.join(f"[{c['title']}]({Path(os.path.relpath(ROOT / c['source'], out)).as_posix()}#L{c['line']})" for c in row['tests'])

        lines.append(f"| {row['id']} — {row['title']} | {row['status']} | {names or 'No executed mapping'} |")

    lines += ['', '## Remaining acceptance limitations', '',

              '- Model-generated quality, approximate word counts from a live provider and provider availability remain unverified.',

              '- Image-size requirements still conflict (5 MB versus 20 MB); a small valid image journey does not resolve that conflict.',

              '- Editor deleted-object restoration proposals and unsupported settings paths are not established by these selected workflows.',

              '- Chromium and SQLite do not establish Firefox/WebKit, PostgreSQL, load or security-audit acceptance.',

              '- API-created synthetic fixtures establish preconditions; actions under test use browser controls, with API reads/reloads verifying effects.',

              '- Earlier 24 October source coverage remains historical. This E2E run does not increase the Vitest/pytest source-coverage figures.']

    (out / 'story-coverage.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')

    body = []

    for row in rows:

        names = '<br>'.join(html.escape(c['title']) for c in row['tests'])

        body.append('<tr><td>' + html.escape(row['id']) + '</td><td>' + html.escape(row['title']) + '</td><td class="' + ('passed' if row['status']=='Passed' else 'incomplete') + '">' + row['status'] + '</td><td>' + names + '</td></tr>')

    page = f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>E2E user-story workflow coverage</title>

<style>body{{font:16px/1.5 Arial,sans-serif;margin:32px;color:#192c3f}}h1{{font-size:28px}}.summary{{background:#edf5fc;padding:18px;border-left:5px solid #2474a6}}table{{border-collapse:collapse;width:100%;margin-top:22px;font-size:14px}}td,th{{border:1px solid #ccd6e0;text-align:left;padding:10px;vertical-align:top}}th{{background:#edf1f5}}.passed{{background:#e3f4df;color:#225c20}}.incomplete{{background:#fff1cb}}td:first-child{{white-space:nowrap}}small{{color:#4a5e72}}</style>

<h1>E2E User-Story Workflow Coverage</h1><div class="summary"><strong>{covered}/{len(rows)} stories with passing mapped workflows; {len(cases)} Chromium test cases</strong><br>Derived from five sequential shards merged by native Playwright reporting. Execution: {html.escape(native['stats']['startTime'])}<br>Real frontend, HTTP backend and isolated SQLite; deterministic external AI adapters.</div>

<p><strong>Scope:</strong> selected asserted workflows per story. This is not 100% acceptance-criteria or source-code coverage. Live AI quality, additional browsers/databases and remaining AC gaps require further testing.</p>

<table><thead><tr><th>Story</th><th>User story</th><th>Result</th><th>Executed browser workflows</th></tr></thead><tbody>{''.join(body)}</tbody></table><p><small>Source hashes and detailed mapping: story-coverage.json. Native evidence: {html.escape(native_path.name)}.</small></p></html>'''

    (out / 'story-coverage.html').write_text(page, encoding='utf-8')

    print(f'{covered}/{len(rows)} stories with passing workflow evidence; {len(cases)} executed Chromium cases.')

    return covered == len(rows) and len(cases) > 18





if __name__ == '__main__':

    sys.stdout.reconfigure(encoding='utf-8')

    if not build(sys.argv[1]):

        sys.exit('Story workflow coverage is incomplete; inspect the native results.')
