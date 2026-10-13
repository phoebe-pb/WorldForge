# Testing

Final Report and Final Demo use one shared Test Demonstrate document and one execution baseline.

| Purpose | Shared material |
| --- | --- |
| **Final Report & Final Demo: Test Demonstrate** | [Combined testing evidence](docs/testing/README.md) |
| **Designed cases for every user story** | [40 stories, 149 AC entries and 126 supporting scenarios](docs/testing/README.md#acceptance-criteria-and-test-cases) |
| **Execution and bug fixes** | [Actual outcomes and regression evidence](docs/testing/README.md#execution-results-and-bug-fixes) |
| **Coverage screenshots and sufficiency** | [Frontend and two-part backend captures](docs/testing/README.md#test-coverage-and-sufficiency) |
| **Verification data** | [Execution JSON](docs/testing/evidence/execution.json), [case/AC mapping JSON](docs/testing/evidence/traceability.json) |

## Current baseline — 13 October 2026

Tested state: `7020b29` plus the local test/fix changes. Requirements: the 40 E1–E10 [repository user stories](docs/user_story/) from merged PR #94. All AI tests in this result use synthetic inputs and mocked providers.

| Layer | Passed | Failed |
| --- | ---: | ---: |
| Backend unit | 187 | 0 |
| Backend API/database integration | 659 | 0 |
| Frontend logic unit | 101 | 0 |
| React components | 422 | 0 |
| Chromium E2E | 18 | 0 |

All current suites completed with pass/fail outcomes and no skipped cases. Five obsolete whole-world rollback tests were removed; current object-scoped recovery tests remain active. The live-provider AI browser scenario is collected only with `E2E_AI_ENABLED=1`, which is outside this baseline. The production build passed on 12 October; production source has not changed since that check. Backend statement coverage is **93.23%**; frontend line coverage is **81.94%** (branches **69.67%**). Source coverage does not establish complete customer acceptance. The report section records acceptance gaps alongside coverage results.

## What belongs in the repository

- **Keep:** the shared Test Demonstrate Markdown, current execution/mapping JSON and native coverage/execution screenshots. JSON supports verification rather than being another reading assignment.
- **Process records:** superseded October audits, non-AI/round-by-round summaries, old acceptance/recovery matrices, duplicated Google Doc snapshots and the outdated US01–US21 demo script have been removed from active documentation. Their originals are backed up outside this repository. Useful bug/fix history remains in the report and execution JSON.
- **Archived reports — September 2026:** [dated report/figure index](docs/archive/README.md#reports-and-figures): September 18 coverage and E2E figure, plus a separate September 25 E2E HTML execution. These historical results do not represent the current implementation.
- **Archived performance — 17 September 2026:** [health and world-list measurements](docs/archive/performance/2026-09-17/). The current measurements are in the October execution JSON.
- **Archived development documents — August/September 2026:** [versions and exact dates](docs/archive/README.md#documents), [initial architecture/scope](docs/archive/initial-design/) and [earlier latency investigation/plan](docs/archive/development-notes/). Their scope, status and measurements describe earlier iterations.
- **Generated output:** native HTML, traces and temporary logs are tool output. Default coverage and local E2E reports now go to the ignored `frontend/coverage/final-report/` and `frontend/playwright-report/final-report/` folders. Current screenshots are in `docs/testing/evidence/figures/`. Older local non-AI and October 10/11 reports are archived outside this repository; share a complete current HTML folder or CI artifact when detailed reports are required.
- **Assessment briefs:** the two supplied requirement Markdown files stay in the parent workspace. They are reference instructions, not testing deliverables.

## Run tests

| Suite | Source | Working directory / command |
| --- | --- | --- |
| Backend unit | [backend/tests/unit](backend/tests/unit/) | `backend/`: `.venv/bin/python -m pytest tests/unit` |
| Backend API/database | [backend/tests/integration](backend/tests/integration/) | `backend/`: `.venv/bin/python -m pytest tests/integration` |
| Frontend logic | [frontend/tests/unit](frontend/tests/unit/) | `frontend/`: `pnpm test:unit` |
| React components | [frontend/tests/components](frontend/tests/components/) | `frontend/`: `pnpm test:components` |
| Chromium E2E, excluding live AI | [frontend/tests/e2e](frontend/tests/e2e/) | `frontend/`: `E2E_AI_ENABLED=0 pnpm exec playwright test --project=chromium` |
| Bounded API performance | [read_performance.py](backend/tests/performance/read_performance.py) | Repository root: `python backend/tests/performance/read_performance.py --help` |

API and E2E tests execute real application/database code with synthetic data, not actual project worlds. React component tests mock API responses; AI tests mock providers. [Data and dependency scope](docs/testing/README.md#execution-results-and-bug-fixes) describes each layer.

Backend tests use disposable SQLite and share a test database: run one pytest process at a time. `pytest tests` runs both backend layers; `pnpm test` runs frontend logic and components. Install dependencies first; install Chromium with `pnpm exec playwright install chromium` from `frontend/`.

The [Playwright configuration](frontend/playwright.config.ts) starts isolated services on ports 15173/18000 with `backend/tests/e2e.db`. Use `E2E_USE_RUNNING_SERVERS=1` only for existing isolated services. Firefox is configured for CI, but the recorded local results are Chromium only.

Full coverage-generation commands are below. Current native HTML locations, for local viewing, are:

```text
frontend/coverage/final-report/index.html
backend/htmlcov/final-report/index.html
frontend/playwright-report/final-report/index.html
```

These ignored folders are not published GitHub evidence. Default `pnpm test:coverage` / `pnpm test:e2e` now use the frontend locations above. Use the explicit commands below to also generate the machine-readable execution outputs. Refresh the summary and figures after a new execution before replacing the dated baseline; screenshots are not updated automatically.

The [CI workflow](.github/workflows/tests.yml) defines coverage, build, browser and performance jobs. Its existence is not evidence that CI passed for the uncommitted local changes.

## Regenerate the recorded report layout

From `backend/`, activate the existing test environment and run one pytest process at a time:

```bash
.venv/bin/python -m pytest tests --cov=app --cov-report=term-missing --cov-report=json:coverage-final.json --cov-report=html:htmlcov/final-report --junitxml=test-results-final.xml
```

From `frontend/`:

```bash
pnpm exec vitest run --coverage --coverage.reportsDirectory=coverage/final-report --coverage.reporter=json --coverage.reporter=json-summary --coverage.reporter=html --coverage.reporter=text-summary --reporter=json --outputFile=coverage/final-report/test-results.json
E2E_AI_ENABLED=0 PLAYWRIGHT_JSON_OUTPUT_NAME=coverage/final-report/e2e-results.json PLAYWRIGHT_HTML_OUTPUT_DIR=playwright-report/final-report PLAYWRIGHT_HTML_OPEN=never pnpm exec playwright test --project=chromium --reporter=list,json,html
pnpm build
```
