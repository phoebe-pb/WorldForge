"""Refresh source locations/outcomes; preserve reviewed AC links and categories."""
import ast
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PATH = ROOT / 'docs/testing/evidence/traceability.json'


def main():
    data = json.loads(PATH.read_text(encoding='utf-8'))
    summary = json.loads((PATH.parent / data['execution_evidence']).read_text(encoding='utf-8'))
    for folder, expected in summary['source_sha256'].items():
        digest = hashlib.sha256()
        for path in sorted((ROOT / folder).rglob('*')):
            if path.is_file() and path.suffix in {'.py', '.ts', '.tsx', '.mjs', '.css'}:
                digest.update(path.relative_to(ROOT).as_posix().encode())
                digest.update(path.read_bytes())
        if digest.hexdigest() != expected:
            # The recording laptop used Windows ordering/mixed line endings.
            # Use the checked-in evidence checkpoint as a separate Git content
            # provenance check, without pretending its aggregate byte hash matches.
            checkpoint = data['requirements_review']['evidence_recording_commit']
            difference = subprocess.run(['git', 'diff', '--exit-code', checkpoint, '--', folder],
                                        cwd=ROOT, capture_output=True, text=True)
            if difference.returncode:
                raise ValueError(f'{folder} differs from the evidence checkpoint; record new test results before refreshing outcomes')
    acs = {ac['id']: ac for ac in data['acceptance_criteria']}
    for ac in acs.values():
        ac['cases'] = []
        lines = (ROOT / ac['source']).read_text(encoding='utf-8').splitlines()
        ac['line'] = next(i for i, line in enumerate(lines, 1) if '**' + ac['id'] + '**' in line)
    for story in data['stories']:
        lines = (ROOT / story['path']).read_text(encoding='utf-8').splitlines()
        story['line'] = next(i for i, line in enumerate(lines, 1) if line.startswith('## ' + story['id'] + ' '))
    for case in data['cases']:
        path = ROOT / case['path']
        text = path.read_text(encoding='utf-8')
        selector = case['selector']
        if path.suffix == '.py':
            function = next(node for node in ast.walk(ast.parse(text))
                            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name == selector)
            case['line'] = function.lineno
            matches = [r for r in summary['results'] if r['path'] == case['path'] and r['name'].split('[')[0] == selector]
        else:
            case['line'] = next(i for i, line in enumerate(text.splitlines(), 1) if case.get('source_selector', selector) in line)
            matches = [r for r in summary['results'] if r['path'] == case['path'] and selector in r['name']]
        if not matches:
            raise ValueError(f'No recorded native result for {case["id"]}')
        case['execution_count'] = len(matches)
        case['execution_status'] = 'Passed' if all(r['status'] == 'passed' for r in matches) else 'Failed'
        case['native_results'] = [{'name': r['name'], 'status': r['status']} for r in matches]
        case['source_sha256'] = hashlib.sha256(path.read_bytes()).hexdigest()
        for aid in case.get('acceptance_criteria', []):
            acs[aid]['cases'].append(case['id'])
    PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'Validated {len(acs)} full ACs and {len(data["cases"])} reviewed scenario groups against unchanged tested sources.')


if __name__ == '__main__':
    main()
