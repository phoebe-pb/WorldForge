# Client milestone test evidence

Browser tests live in `frontend/e2e/` and use Playwright against a running frontend and backend. The default suite covers login/world creation/logout, invitation acceptance and decline, Editor access request/approval, proposal review and merge, relationship creation with graph refresh, and owner forum thread/reply. Each run creates unique accounts and worlds. Use an isolated local database, never the shared Neon database or a client environment.

## Run browser tests locally

Install backend requirements and frontend dependencies, then install Chromium:

```bash
cd backend && pip install -r requirements.txt
cd ../frontend && pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

Set `DATABASE_URL` to a disposable SQLite file, `SECRET_KEY` to a test value and `VITE_API_BASE_URL=http://127.0.0.1:8000/api`. From `frontend/`, run `pnpm test:e2e`. Playwright starts both services unless `E2E_USE_RUNNING_SERVERS=1` is set. Failed test traces and screenshots are saved in `frontend/test-results/` and uploaded by CI.

The AI draft/adoption test is opt-in because it needs a real configured Ollama or other AI provider and model. Set `E2E_AI_ENABLED=1` only after confirming that provider is running and the disposable test environment can reach it. It is skipped in CI until a deterministic test provider is supplied; record the result separately during the client demo.

CI also runs Firefox for browser compatibility. To run it locally, set `E2E_FIREFOX_ENABLED=1` and install Firefox with `pnpm exec playwright install firefox`. The Windows sandbox used for this work could not launch Firefox (`spawn UNKNOWN`); the Chromium suite passed. A CI Firefox result must be inspected before calling compatibility testing complete. CI also runs `pnpm test:coverage` and uploads the frontend HTML/JSON coverage report.

## Run a bounded non-functional check

`read_performance.py` sends concurrent read-only GET requests and records p50/p95/max latency, error rate, status codes and thresholds. The default target is the local health endpoint:

```bash
python e2e/read_performance.py --base-url http://127.0.0.1:8000 --requests 50 --concurrency 5 --p95-ms 1000 --output performance-results.json
```

The 1000 ms p95 and 1% error-rate limits are provisional local CI gates, not client-approved service targets. Before testing a client environment, agree on endpoint, data size, concurrent users, response-time limit, error budget and testing window. The script caps concurrency at 20. Set `PERF_BEARER_TOKEN` for an authorized read-only endpoint such as `/api/worlds`; never include the token in the report.

On an **isolated local server only**, run the authenticated world-list check without handling a token manually. The flag creates a unique test account and is restricted to local `/api/worlds`:

```bash
python e2e/read_performance.py --local-test-account --path /api/worlds --requests 50 --concurrency 5 --p95-ms 1000 --max-error-rate 0.01 --output performance-worlds.json
```

The generated account has no worlds, so this is a baseline API check rather than a production-sized workload. The [client report](../docs/client-testing-report.md) links the two dated local JSON results and distinguishes them from client-environment results.

## Deployment evidence

CI proves behavior on a GitHub runner, not the client's infrastructure. Its backend and browser jobs produce JUnit XML; the frontend component job produces Vitest JSON and coverage HTML/JSON. During deployment record the commit SHA, platform, redacted configuration names, startup and migration logs, database version, `/api/health` result, browser versions, user-story acceptance results, client integration evidence and performance JSON. Use `docs/client-testing-report-template.md`. Do not mark a client-environment check as passed until it has run there.
