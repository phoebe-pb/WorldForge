# E2E user-story evidence — 27 October 2026

The expanded suite adds browser journeys for registration/profile, world settings and discovery, predefined/custom entities and image uploads, relationship maintenance, collaboration access, forum filtering, notifications/guides, and AI draft workflows. The original milestone tests remain active.

Every browser case carries `user_story` annotations. Generate the coverage matrix from the **native Playwright JSON**, rather than counting source tags alone:

```powershell
# From frontend/, after installing the normal frontend/backend dependencies:
pnpm exec playwright install chromium
$env:E2E_AI_MODE='stub'
$env:E2E_AI_ENABLED='0'
$env:PLAYWRIGHT_JSON_OUTPUT_NAME='../docs/testing/evidence/2026-10-27-e2e/execution.json'
$env:PLAYWRIGHT_HTML_OUTPUT_DIR='playwright-report/2026-10-27-e2e'
$env:PLAYWRIGHT_HTML_OPEN='never'
pnpm exec playwright test --project=chromium --workers=1 --trace=off --reporter=list,json,html

# From repository root:
python docs/testing/build_e2e_story_report.py docs/testing/evidence/2026-10-27-e2e/execution.json
```

The launcher starts a real backend/frontend with disposable `backend/tests/e2e.db`. API-created synthetic fixtures establish preconditions; browser interactions exercise the behaviour under test and API reads/reloads verify persistence. Run one browser suite at a time on the default test ports. Actual project worlds/Neon are not used.

Only external text/image/embedding providers are replaced by deterministic adapters in `backend/tests/e2e_support/server.py`. The launcher refuses any database other than the isolated test SQLite file. No application route, auth, permission, proposal, retrieval or persistence implementation is replaced. These tests establish application workflow contracts, not real provider quality or real generated word-count accuracy.

For an explicit live-provider evaluation, use `E2E_AI_MODE=live` and `E2E_AI_ENABLED=1` with configured providers. Deterministic AI cases are skipped in that separate mode; do not present it as the same 40-story run. Firefox remains an additional opt-in/CI project and is outside the local Chromium evidence.

`build_e2e_story_report.py` checks the inventory against all current user-story files, rejects unannotated/unknown cases, and records actual outcomes, source hashes, the native-file hash, revision and uncommitted-change state. Its green story rows mean selected mapped workflows passed without retry, not that every AC or source line is covered. It exits unsuccessfully for incomplete story evidence.

Earlier incomplete attempts and test-authoring failures are retained separately from the final run. Corrections include actual accessible-role/label matching, API read routes, the canonical visibility enum, and waiting for invitation acceptance before reading membership. These are test corrections, not new product bug fixes. The earlier archived four product defects retain their own before/fix checkpoints.

The previous 24 October unit/API/component counts and source coverage remain historical; the E2E expansion is a separate dated execution. Do not combine them into a claim that the full regression suite or source coverage was rerun today.

## Recorded execution

All 35 cases passed with zero retries, skips or unresolved failures. Five sequential seven-case shards were used to retain complete evidence despite interrupted earlier long-running sessions. Test/launcher source hashes were frozen in `source-checkpoint.json` and verified again during mapping generation.

For the recorded mode, run the browser command above with `--fully-parallel --shard=N/5 --reporter=list,json,blob` for N=1…5, one at a time. Set `PLAYWRIGHT_JSON_OUTPUT_NAME` to `shard-N.json` and `PLAYWRIGHT_BLOB_OUTPUT_FILE` to `blobs/shard-N.zip` for each shard (paths relative to frontend/). `--fully-parallel` permits even case distribution; `--workers=1` and sequential shard execution keep local database/services isolated.

After all five pass, from frontend/ set `PLAYWRIGHT_JSON_OUTPUT_NAME=../docs/testing/evidence/2026-10-27-e2e/execution.json`, `PLAYWRIGHT_HTML_OUTPUT_DIR=../docs/testing/evidence/2026-10-27-e2e/native-report` and `PLAYWRIGHT_HTML_OPEN=never`, then run:

```text
pnpm exec playwright merge-reports --reporter=html,json ../docs/testing/evidence/2026-10-27-e2e/blobs
```

Native shard files and the merged report are preserved together. `story-coverage.json` records their hashes and the source state at execution time, before this evidence commit. The frozen SHA-256 values identify the exact test sources included here. No remote CI success is claimed.

## Links for the report

- [Google Doc-ready report paragraph with inline links](google-doc-report.txt)
- [Native merged outcomes: 35 passed](execution.json)
- [All 40 story-to-test mappings](story-coverage.md)
- [Execution screenshot](execution.png)
- [Story coverage screenshot](story-coverage.png)
- [Readable table: stories 1–20](story-coverage-part-1.png) / [stories 21–40](story-coverage-part-2.png)
- [Native HTML report (download and open locally)](native-report/index.html)
