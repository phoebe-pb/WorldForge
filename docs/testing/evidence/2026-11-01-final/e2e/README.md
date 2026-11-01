# Chromium workflow execution — 1 November 2026

**35 passed; zero failures, skips or test-attempt retries. Selected passing workflows map to 40/40 user stories.** This is not complete AC or source-code coverage.

[Native execution](execution.json) · [Console output](execution.log) · [Readable story mapping](story-coverage.md) · [Detailed mapping](story-coverage.json) · [Source hashes](source-checkpoint.json) · [Native HTML](native-report/index.html)

The browser, frontend, real application routes and disposable SQLite execute normally; only external AI adapters are deterministic. Persistence checks wait for completed writes. Invitation GETs allow one ECONNRESET transport retry, without retrying HTTP authorization results or writes. These tests do not establish production PostgreSQL or live AI quality.

## Reproduce from frontend/

```powershell
$env:E2E_AI_MODE='stub'
$env:E2E_AI_ENABLED='0'
$env:E2E_CHROMIUM_CHANNEL='msedge'
$env:E2E_FRONTEND_URL='http://127.0.0.1:15174'
$env:E2E_BACKEND_URL='http://127.0.0.1:18002'
$env:PLAYWRIGHT_JSON_OUTPUT_NAME='playwright-report/final/execution.json'
$env:PLAYWRIGHT_HTML_OUTPUT_DIR='playwright-report/final/html'
$env:PLAYWRIGHT_HTML_OPEN='never'
pnpm exec playwright test --project=chromium --workers=1 --reporter=list,json,html
```

Microsoft Edge supplies Chromium in this run. For bundled Chromium, install it with `pnpm exec playwright install chromium` and remove `E2E_CHROMIUM_CHANNEL`. Test services start automatically and use separate `backend/tests/e2e.db`; run one E2E suite at a time.
