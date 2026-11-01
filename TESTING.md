# Testing

[Test Demonstrate](docs/testing/README.md) documents the 40 user stories, 150 AC summaries, scenario groups, test results and limitations. [User-story files](docs/user_story/) contain the full requirements. Passing selected workflows does not establish complete acceptance of every AC.

## Test results — 1 November 2026

| Suite | Result | Evidence and reproduction |
| --- | --- | --- |
| Backend | 1,022 passed; 98.69% statements | [Backend](docs/testing/evidence/2026-11-01-final/backend/README.md) |
| Frontend | 801 passed; 96.31% lines, 94.04% statements, 92.94% functions, 87.25% branches | [Frontend](docs/testing/evidence/2026-11-01-final/frontend/README.md) |
| Chromium | 35 passed; selected workflows for 40/40 stories | [E2E and mapping](docs/testing/evidence/2026-11-01-final/e2e/README.md) |

These separate suites contain **1,858 distinct passing tests**, with zero failures, errors or skips. The 52 focused acceptance cases overlap backend totals. [Historical checkpoints](docs/testing/evidence/2026-10-13-ai/README.md) and [their terminal re-executions](docs/testing/evidence/2026-11-01-final/terminal-reruns/README.md) preserve the four product defects and fixes.

All 52 executable frontend files reach at least 80% in all four measures. The type/re-export entries have 0/0 instrumented statements. Backend coverage measures statements, including grouped function/class views; it does not measure branches. See [function coverage](docs/testing/evidence/2026-11-01-final/backend/function-coverage.md).

## Run tests

Use each evidence README above for commands and native report generation. Run one backend pytest process at a time: fixtures reset disposable `backend/tests/test.db`. E2E uses separate `backend/tests/e2e.db` and isolated ports. Actual project databases are not used.

Version histories retain the latest three snapshots per world/entity/relationship, limiting rollback and long-term auditing. External AI is controlled; these results do not establish live-provider quality, PostgreSQL compatibility, cross-browser support or production stress acceptance. [CI configuration](.github/workflows/tests.yml) defines additional checks.
