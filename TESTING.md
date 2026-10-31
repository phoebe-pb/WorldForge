# Testing

[Test Demonstrate](docs/testing/README.md) contains the reviewed 40 user stories, 150 AC summaries and normal/boundary/abnormal scenarios. [User-story files](docs/user_story/) retain the full requirements. Passing a selected workflow is not complete acceptance of every AC.

## Retained final evidence

| Suite | Recorded result | Evidence and reproduction |
| --- | --- | --- |
| Backend, 30 October | 996 passed; 98.77% statements | [Backend](docs/testing/evidence/2026-10-30-final/backend/README.md) |
| Frontend, 30 October | 795 passed; 96.29% lines, 94.03% statements, 92.90% functions, 87.24% branches | [Frontend](docs/testing/evidence/2026-10-30-final/frontend/README.md) |
| Chromium, 27 October | 35 passed; workflows mapped to 40/40 stories | [E2E and mapping](docs/testing/evidence/2026-10-30-final/e2e/README.md) |
| Real terminal re-executions, 30 October | Frontend 795 passed; focused 39 passed/13 failed before, 52 passed after | [Original execution records](docs/testing/evidence/2026-10-30-final/terminal-reruns/README.md) |

These are separate dated runs, not one combined execution. The 52 focused cases overlap backend totals. [Historical defect evidence](docs/testing/evidence/2026-10-13-ai/README.md) retains the four product defects, original failures, fixes, and earlier environment-error rerun. [Traceability JSON](docs/testing/evidence/traceability.json) retains requirement/test mapping.

All 52 executable frontend files meet 80% in each measure. The type/re-export files have 0/0 instrumented statements, not untested logic. Backend Functions/Classes group statement coverage; branch coverage was not collected. The [two enum-guard exceptions](docs/testing/evidence/2026-10-30-final/backend/function-coverage.md) are explained with actual input-validation tests.

## Run tests

Follow each evidence README above for dependency installation, commands and generated output paths. Backend source tests remain in `backend/tests/`; frontend unit/component/browser tests remain in `frontend/tests/`. Run one backend pytest process at a time: fixtures reset disposable `backend/tests/test.db`. E2E uses separate disposable `backend/tests/e2e.db` and isolated test ports. Actual project databases are not used.

External AI is deterministic in the recorded tests; this does not establish live model quality or provider availability. SQLite/Chromium does not establish PostgreSQL, cross-browser or production stress acceptance. [CI configuration](.github/workflows/tests.yml) defines additional automated checks; this cleanup does not claim a new test run or remote CI success.

## Evidence organization

Only `2026-10-13-ai/` and `2026-10-30-final/` plus `traceability.json` remain under `docs/testing/evidence/`. [Migration provenance](docs/testing/evidence/2026-10-30-final/migration-manifest.json) verifies preserved file hashes. Original execution dates and metadata paths remain unchanged. Final native coverage HTML is retained with its required assets; drafts, screenshots, copied Google Doc prose and intermediate attempts are removed. Current documentation uses the new paths; fixed-commit links already inserted into Google Doc continue to refer to their original history.
