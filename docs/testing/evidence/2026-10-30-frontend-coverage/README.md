# Final frontend API coverage — 30 October 2026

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
