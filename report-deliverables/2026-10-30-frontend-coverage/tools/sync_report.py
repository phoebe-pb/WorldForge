from pathlib import Path
import json

ROOT=Path(__file__).resolve().parents[3]
EV=ROOT/'docs/testing/evidence/2026-10-30-frontend-coverage'
summary=json.loads((EV/'run-summary.json').read_text())
assert summary['passed_tests']==567 and summary['additional_tests']==44
coverage=summary['metrics']
line=coverage['lines']['pct']; branch=coverage['branches']['pct']
section=f'''## Frontend API coverage — 30 October 2026

The final frontend unit/component run passed **567 tests in 43 files** (145 unit/API-client tests and 422 component tests), with no failed or skipped tests. The **44 additional tests** execute real request wrappers/client code, checking authenticated routes, exact payloads, entity/relationship/image review and resolution, missing/empty history, access failures, non-JSON gateway responses and stale graph-cache responses.

| Measure | Final result |
| --- | ---: |
| Frontend lines | **{line:.2f}%** (3113 / 3777) |
| Frontend branches | **{branch:.2f}%** (2812 / 4023) |
| All eight `src/api/` files: lines / functions / statements | **100% / 100% / 100%** |
| `proposals.ts` branches | **100%** (8 / 8) |
| Executable files with 0% line coverage | **0** (52 executable files; 54 reported files) |

The former `worldVersions.ts` 0% and `proposals.ts` 50% line-coverage gaps are closed. World-version reads have no instrumented branches, so the native branch percentage there is vacuous, rather than evidence of extra decisions. Overall frontend branch coverage remains partial; API-client branches are 97.5%. No coverage exclusions, thresholds or production code were changed.

[Native test results](evidence/2026-10-30-frontend-coverage/frontend.json) · [Coverage data](evidence/2026-10-30-frontend-coverage/coverage-summary.json) · [Reproduce and inspect this run](evidence/2026-10-30-frontend-coverage/README.md) · [Google Doc paragraph](evidence/2026-10-30-frontend-coverage/google-doc-frontend-coverage.txt).

Figures [3a](evidence/2026-10-30-frontend-coverage/figure-3a-frontend-overview.png), [3b](evidence/2026-10-30-frontend-coverage/figure-3b-frontend-views.png) and [3c](evidence/2026-10-30-frontend-coverage/figure-3c-frontend-api.png) are labelled charts derived from native V8 JSON, not browser screenshots. The original HTML is generated locally at `frontend/coverage/report-2026-10-30/index.html`.

This run updates frontend coverage only. Earlier full-regression totals, backend coverage and 35-case E2E evidence remain separately dated; no new combined full-suite result or remote CI success is claimed.

'''
readme=ROOT/'docs/testing/README.md'; text=readme.read_text(encoding='utf-8')
marker='## Latest E2E story coverage — 27 October 2026'
assert marker in text and '## Frontend API coverage — 30 October 2026' not in text
readme.write_text(text.replace(marker,section+marker,1),encoding='utf-8')
entry=ROOT/'TESTING.md';text=entry.read_text(encoding='utf-8')
marker='## E2E expansion — 27 October 2026'
assert marker in text
brief=f'''## Frontend coverage — 30 October 2026

**567 frontend tests pass** after 44 additional API-contract/cache tests. Line coverage is **{line:.2f}%**, branch coverage **{branch:.2f}%**; all eight `src/api/` files reach 100% lines/functions/statements. No executable source file remains at 0% lines. [Native results, coverage and reproduction](docs/testing/evidence/2026-10-30-frontend-coverage/README.md). This frontend-only update is separate from the historical full-regression and E2E measurements below.

'''
entry.write_text(text.replace(marker,brief+marker,1),encoding='utf-8')

evidence='''# Final frontend API coverage — 30 October 2026

The final complete Vitest/V8 run passed **567 tests across 43 files**, with no failed or pending/skipped tests. The previous 523-test frontend inventory is retained; 44 meaningful tests were added. There were no product fixes or relaxed assertions required by these additions.

## What was added

- `worldVersions.test.mjs`: 7 cases for populated/empty activity, authenticated reads, 401/403/404/500 and network failures.
- `proposals.test.mjs`: 25 cases for real entity/relationship/image proposal routing, creation/edits, approval/rejection, resolution snapshots and image revision binding, unavailable snapshots and failed/uncertain writes.
- `api-wrapper-contracts.test.mjs`: 9 cases for object history, revision URL encoding and canonical relationship read/create/update/delete contracts.
- `api-client.test.mjs`: 2 extra non-JSON gateway-error cases, preserving readable errors for JSON and image requests.
- `relationships.test.mjs`: 1 extra asynchronous cache regression proving that an old response cannot overwrite newer graph state after invalidation.

Request-contract tests retain the real API wrappers and shared request client and replace only `fetch`. The cache test controls completion order at its supplied API boundary. These are frontend unit/request-contract checks, not a rerun of real-backend API or E2E acceptance.

## Results and scope

- Lines: **82.41%**, 3113/3777.
- Branches: **69.89%**, 2812/4023.
- Statements: **79.06%**, 3709/4691.
- Functions: **78.58%**, 1064/1354.
- All eight `src/api/` files: **100% lines/functions/statements**. API aggregate branches: 98.48%; the remaining API-client branch is not hidden.
- `proposals.ts`: 14/14 lines, 8/8 functions and 8/8 branches.
- `worldVersions.ts`: 1/1 executable line and 1/1 function; no instrumented branches.
- All **52 files with executable lines** have positive line coverage. Two additional reported files contain no executable lines.

The source denominator and Vitest exclusions/thresholds are unchanged. Partial view coverage remains visible. Passing these tests does not establish complete AC, production backend or live-provider acceptance. The earlier intermediate 555-pass run is retained under `intermediate-555/`; it is a successful intermediate execution, not a product-failure checkpoint or additional distinct tests.

## Evidence

[Native results](frontend.json) · [Full captured log](frontend.log) · [Coverage summary](coverage-summary.json) · [Detailed V8 coverage](coverage-final.json) · [Frozen source hashes](source-checkpoint.json) · [Execution provenance](run-summary.json) · [Report text](google-doc-frontend-coverage.txt).

[Figure 3a](figure-3a-frontend-overview.png) · [Figure 3b](figure-3b-frontend-views.png) · [Figure 3c](figure-3c-frontend-api.png).

The figures are summaries derived from native JSON, not screenshots. Native HTML is available locally in the ignored `frontend/coverage/report-2026-10-30/` directory, and can be regenerated below. Data records the tested branch baseline plus uncommitted test additions, rather than inventing a post-commit execution. Source hashes were verified after execution. No remote CI result is claimed.

## Reproduce

From `frontend/`, after installing the project dependencies, write fresh outputs to preserve the archived evidence:

```powershell
pnpm exec vitest run --coverage --pool=threads --maxWorkers=2 --coverage.reportsDirectory=coverage/final-review --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=default --reporter=json --outputFile.json=coverage/final-review-tests.json
```

Open `frontend/coverage/final-review/index.html` locally for the native HTML report. The recorded run used the same command with the dated output paths and the bundled Node runtime. Run targeted new tests with `pnpm exec vitest run tests/unit/worldVersions.test.mjs tests/unit/proposals.test.mjs tests/unit/api-wrapper-contracts.test.mjs tests/unit/api-client.test.mjs tests/unit/relationships.test.mjs --pool=threads --maxWorkers=2`.
'''
(EV/'README.md').write_text(evidence,encoding='utf-8')

for rel in ['report-deliverables/2026-10-24-testing/Report Sections - Concise.txt',
            'report-deliverables/2026-10-27-e2e/Report Sections - Expanded Sufficiency.txt',
            'report-deliverables/2026-10-27-terminal-evidence/Google Doc - Revised Sections.txt']:
    path=ROOT/rel;t=path.read_text(encoding='utf-8')
    start=t.index('The recorded source coverage was')
    end=t.index('WorldWorkspace reached',start)
    t=t[:start]+f'''Backend statement coverage remains 93.29% from the earlier full regression. The final frontend run on 30 October 2026 passed all 567 tests, with {line:.2f}% line coverage and {branch:.2f}% branch coverage (Figures 3a and 3b). No executable source file has 0% line coverage. The denominator and coverage rules are unchanged. Green indicates at least 80%, yellow 50% to below 80%, and red below 50%; these colours measure executed code rather than test success.

'''+t[end:]
    start=t.index('Coverage is weaker for API wrappers:')
    end=t.index('The E2E suite provides',start)
    t=t[:start]+'''The API-wrapper gaps are now addressed (Figure 3c). All eight src/api/ files have 100% line, function and statement coverage, including worldVersions.ts and proposals.ts; all eight proposal branches are exercised. The 44 additional tests verify real request routing, authentication, payload serialization, conflict resolution, object history and failure propagation, plus protection against stale graph responses. Network responses are controlled; these checks do not replace real-backend acceptance tests. API-client branch coverage remains 97.5%, while broader UI decision paths remain partially covered. Backend administrative scripts, a legacy snapshot helper and some version-history/image-proposal paths retain their earlier coverage gaps.

'''+t[end:]
    captions={
      'Figure 3a. Frontend coverage overview.':'Figure 3a. Final frontend source coverage, derived from native V8 JSON (30 October 2026).',
      'Figure 3b. View-level coverage showing remaining decision-path gaps.':'Figure 3b. View-level coverage and remaining decision-path gaps, derived from native V8 JSON.',
      'Figure 3c. Uncovered and partially covered API wrappers.':'Figure 3c. Final API-wrapper/client coverage: all eight files have 100% line and function coverage. This is a chart derived from native V8 JSON.'}
    for old,new in captions.items():t=t.replace(old,new)
    for letter,suffix in [('3a','frontend-overview'),('3b','frontend-views'),('3c','frontend-api')]:
        old=(ROOT/f'report-deliverables/2026-10-24-testing/figures/figure-{letter}-{suffix}.png').as_posix()
        t=t.replace(old,(EV/f'figure-{letter}-{suffix}.png').as_posix())
    assert 'worldVersions.ts has 0%' not in t and 'proposals.ts has 50%' not in t
    path.write_text(t,encoding='utf-8')

appendix=ROOT/'report-deliverables/2026-10-24-testing/Appendix T - Testing Evidence.txt'
t=appendix.read_text(encoding='utf-8')
t+='\n\nT11. Final frontend source coverage — 30 October 2026\n\n567 tests passed after 44 API-contract/cache additions. Overall: 82.41% lines, 69.89% branches. All eight src/api/ files have 100% line/function/statement coverage; no executable frontend file remains at 0% lines. The historical full-regression/backend/E2E results are separate measurements. Figures 3a–3c are data-derived charts, not screenshots.\n\n'
for name in ['README.md','frontend.json','frontend.log','coverage-summary.json','coverage-final.json','source-checkpoint.json','run-summary.json','figure-3a-frontend-overview.png','figure-3b-frontend-views.png','figure-3c-frontend-api.png']:
    t+=(EV/name).as_posix()+'\n'
appendix.write_text(t,encoding='utf-8')
print('Synchronized TESTING.md, docs/testing/README.md, report TXT copies and appendix.')
