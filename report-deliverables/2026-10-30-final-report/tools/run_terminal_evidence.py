"""Execute real tests in a native terminal and retain their original output."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parents[1]
SNAPSHOTS = ROOT / 'report-deliverables/2026-10-27-terminal-evidence/snapshots'
PYTHON = ROOT / 'backend/.venv/Scripts/python.exe'
NODE = Path('C:/Users/THINKPAD/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe')
FOCUSED = ['test_ai_acceptance_contracts.py', 'test_world_creation_acceptance.py', 'test_ai_summary_controls.py']


def main():
    suite = sys.argv[1]
    assert suite in {'before', 'after', 'frontend'}
    evidence = OUT / 'native'
    evidence.mkdir(parents=True, exist_ok=True)
    assert not (evidence / f'{suite}.log').exists(), 'Preserve existing executions; choose a fresh evidence folder.'
    env = os.environ.copy()
    env.update(PYTHONIOENCODING='utf-8', FORCE_COLOR='1', TERM='xterm-256color')
    env.pop('NO_COLOR', None)
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    if suite in {'before', 'after'}:
        other = 'after' if suite == 'before' else 'before'
        for name in FOCUSED:
            assert (SNAPSHOTS / suite / 'backend/tests/integration' / name).read_bytes() == (SNAPSHOTS / other / 'backend/tests/integration' / name).read_bytes()
        snapshot = SNAPSHOTS / suite
        checkpoint = json.loads((snapshot / 'source.json').read_text())
        revision = checkpoint['revision']
        for relative, digest in checkpoint['sha256'].items():
            if relative.endswith('.py'):
                assert hashlib.sha256((snapshot / relative).read_bytes()).hexdigest() == digest, relative
        cwd = snapshot / 'backend'
        args = [str(PYTHON), '-m', 'pytest', '-p', 'no:cacheprovider',
                *['tests/integration/' + name for name in FOCUSED], '--color=yes', '--tb=short', '--disable-warnings',
                '--junitxml=' + str(evidence / f'{suite}.xml'), '--basetemp=' + str(OUT / 'tmp' / suite)]
    else:
        assert NODE.is_file()
        env['PATH'] = str(NODE.parent) + os.pathsep + env.get('PATH', '')
        cwd = ROOT / 'frontend'
        args = [str(NODE), 'node_modules/vitest/vitest.mjs', 'run', '--pool=threads', '--maxWorkers=2',
                '--reporter=default', '--reporter=json', '--outputFile.json=' + str(evidence / 'frontend.json')]
    started = datetime.now(ZoneInfo('Australia/Sydney')).isoformat()
    print(f'REAL TEST EXECUTION | {suite.upper()} | {started[:19]} Australia/Sydney', flush=True)
    print(f'Source: {revision}', flush=True)
    print('Command: ' + subprocess.list2cmdline(args[1:]), flush=True)
    print(flush=True)
    proc = subprocess.Popen(args, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    with (evidence / f'{suite}.log').open('wb') as log:
        while chunk := proc.stdout.read1(4096):
            log.write(chunk)
            log.flush()
            sys.stdout.buffer.write(chunk)
            sys.stdout.buffer.flush()
    code = proc.wait()
    finished = datetime.now(ZoneInfo('Australia/Sydney')).isoformat()
    metadata = {'suite': suite, 'revision': revision, 'started': started, 'finished': finished,
                'cwd': str(cwd), 'argv': args, 'exit_code': code,
                'log_sha256': hashlib.sha256((evidence / f'{suite}.log').read_bytes()).hexdigest()}
    (evidence / f'{suite}-run.json').write_text(json.dumps(metadata, indent=2), encoding='utf-8')
    print(f'\nCompleted {suite.upper()} | source {revision[:7]} | process exit {code}', flush=True)
    print(f'Actual re-execution: {finished[:19]} Australia/Sydney', flush=True)
    return code


if __name__ == '__main__':
    raise SystemExit(main())
