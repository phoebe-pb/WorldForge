# Final Chromium workflow evidence — 27 October 2026

**35 passing cases, no failures, skips or retries; 40/40 user stories have selected passing workflow evidence.** This is not complete AC or source-code coverage. The original execution date remains 27 October, even though the results are grouped with final-report evidence.

[Merged native execution](execution.json) · [Readable story mapping](story-coverage.md) · [Detailed mapping and native hash](story-coverage.json) · [Source checkpoint](source-checkpoint.json) · [Original Playwright shard archives](blobs/)

Five sequential shards retain their original JSON and logs (`shard-1` through `shard-5`). The ZIP files are native report-merger inputs, not draft document packs. Only external AI adapters are deterministic; the browser, application routes, permissions and SQLite persistence execute normally. These results do not establish live AI quality or production-database compatibility.

## Reproduce from frontend/

```powershell
pnpm exec playwright install chromium
$env:E2E_AI_MODE='stub'
$env:E2E_AI_ENABLED='0'
$env:PLAYWRIGHT_JSON_OUTPUT_NAME='playwright-report/final/execution.json'
$env:PLAYWRIGHT_HTML_OUTPUT_DIR='playwright-report/final/html'
$env:PLAYWRIGHT_HTML_OPEN='never'
pnpm exec playwright test --project=chromium --workers=1 --trace=off --reporter=list,json,html
```

From repository root, validate story coverage in the newly generated local results:

```powershell
python docs/testing/build_e2e_story_report.py frontend/playwright-report/final/execution.json
```

The launcher uses separate disposable `backend/tests/e2e.db`, never actual project worlds. Run one browser suite at a time on the test ports. The retained merger inputs and per-shard records document the original five-shard run; the command above is a fresh unsharded reproduction. Do not overwrite the archived files with an unrelated execution.
