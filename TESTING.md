# Testing

Single entry point for test cases, commands and current tool-generated coverage reports. All test directories use the plural name `tests`. `test` remains the normal command/file convention (`pnpm test`, `test_auth.py`, `App.test.tsx`).

## Test cases

| Suite | Entry | Command / working directory |
| --- | --- | --- |
| Backend unit | [backend/tests/unit](backend/tests/unit/) | `backend/`: `pytest tests/unit` |
| Backend API/database integration | [backend/tests/integration](backend/tests/integration/) | `backend/`: `pytest tests/integration` |
| Frontend logic | [frontend/tests/unit](frontend/tests/unit/) | `frontend/`: `pnpm test:unit` |
| Frontend React components | [frontend/tests/components](frontend/tests/components/) | `frontend/`: `pnpm test:components` |
| Browser E2E | [frontend/tests/e2e](frontend/tests/e2e/) | `frontend/`: `pnpm test:e2e` |
| API performance | [read_performance.py](backend/tests/performance/read_performance.py) | Repository root: `python backend/tests/performance/read_performance.py --help` |

`pytest` runs both backend layers; `pnpm test` runs frontend logic and components. Shared frontend test initialization is [frontend/tests/setup.ts](frontend/tests/setup.ts). Backend fixtures use disposable SQLite; run one pytest invocation at a time.

## Current coverage — 18 September 2026

These images are screenshots of the native HTML reports. Open the HTML for file details; share its complete folder so styles and links work. No test-to-user-story mapping is used.

### Frontend

[Open frontend HTML](docs/test-coverage/frontend/index.html)

![Frontend coverage report](docs/test-coverage/frontend-report.png)

Vitest/V8 measures executable frontend source in `src/**/*.{ts,tsx}`, excluding tests. The report includes the 5 frontend logic unit test files and the 20 React component test files. It does not include Playwright E2E coverage. Label it **Frontend all-files coverage**.


### Backend

[Open backend HTML](docs/test-coverage/backend/index.html)

![Backend Python coverage](docs/test-coverage/backend-coverage.png)

pytest-cov/coverage.py measures executable Python statements under `app/`, using its native statement/missing/excluded columns.

## E2E test execution report

[Open Playwright HTML](docs/test-coverage/e2e/index.html)

![Playwright E2E execution report](docs/test-coverage/e2e-execution.png)

Current Chromium run: **6 passed, 1 skipped, 0 failed** in 27.8 seconds, against local services and disposable SQLite. The native All tab lists executed scenarios; click Skipped to inspect the AI scenario and its reason.

This is a native test execution report: scenario names, pass/fail/skip status, durations and test details. It is separate from code coverage. The AI-provider scenario is skipped unless explicitly enabled; its reason is recorded in the report. Failed runs retain screenshots and traces.

From `frontend/`, run `pnpm test:e2e` to regenerate the HTML and `pnpm test:e2e:report` to view it. Refresh this image by taking a screenshot of that report.

## Regenerate coverage

After installing dependencies, run from `frontend/`:

```bash
pnpm test:coverage
```

From `backend/`:

```bash
pytest --cov=app --cov-report=term-missing --cov-report=html:../docs/test-coverage/backend
```

These update the HTML reports. Refresh the images by taking screenshots of their summary tables. Replace current outputs; no dated report archive is needed. [CI](.github/workflows/tests.yml) uploads backend XML and frontend HTML/JSON coverage artifacts.

## Browser and performance setup

Install backend dependencies with `pip install -r backend/requirements.txt`. From `frontend/`, run `pnpm install --frozen-lockfile` and `pnpm exec playwright install chromium`. Playwright starts both services. Use disposable SQLite and test-only configuration:

```bash
DATABASE_URL=sqlite:///./e2e.db SECRET_KEY=test-only ENVIRONMENT=test FRONTEND_ORIGIN=http://127.0.0.1:5173 VITE_API_BASE_URL=http://127.0.0.1:8000/api pnpm test:e2e
```

Set `E2E_USE_RUNNING_SERVERS=1` to use existing isolated services. Firefox runs in CI; locally install it and set `E2E_FIREFOX_ENABLED=1`. The AI-provider case is opt-in via `E2E_AI_ENABLED=1` and requires a running provider. Browser traces/screenshots go to `frontend/test-results/`; local HTML goes to `docs/test-coverage/e2e/`, and CI HTML goes to `frontend/playwright-report/`.

The performance checker runs against an isolated running backend. From the repository root:

```bash
python backend/tests/performance/read_performance.py --requests 50 --concurrency 5 --output performance-results.json
```

Its p95/error-rate limits are provisional local checks. Add `--local-test-account --path /api/worlds` for the local authenticated baseline; it creates a disposable account with no worlds. Performance and E2E outcomes are separate from coverage.

Set `E2E_FRONTEND_URL` and `E2E_BACKEND_URL` to use different local ports; match `FRONTEND_ORIGIN` and `VITE_API_BASE_URL` to them.
