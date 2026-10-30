# Testing

The Final Report and Final Demo share [Test Demonstrate](docs/testing/README.md), containing **40 user stories, 150 concise AC summaries and 136 reviewed scenario groups**. Each AC links to its complete wording in the [user-story files](docs/user_story/), synchronised with the Google document reviewed on 16 October 2026; the recorded execution remains 13 October. The normal/boundary/abnormal inputs/actions and Expected results follow the main-branch acceptance matrix at b937f8d, with concise Passed outcomes. A passing scenario is not automatic acceptance of every AC in its story.

## Backend coverage — 30 October 2026

**996 backend tests pass**, with zero failures, errors or skips. Statement coverage reaches **98.77%** (4881/4942). Branch coverage was not collected. Tests assert snapshot restoration, audit integrity, image archive recovery, proposal conflicts, permissions and failed/superseded AI generation. External providers are mocked; database tests use disposable SQLite.

The [function-level comparison](docs/testing/evidence/2026-10-30-backend/function-coverage.md) separates file totals from per-function statement coverage. Two redundant action guards remain at 66.67%: enum validation rejects unsupported values before those error branches; tests verify supported and unsupported inputs through the public schemas.

The unused schema-reset helper and optional demo-data seeder, including its README instructions and seeder-only tests, are removed. This removes 124 statements from the historical 5066-statement denominator; the percentage change reflects both new assertions and source removal. Application databases were not edited, and synthetic test fixtures remain. No exclusions or coverage thresholds changed.

[Execution and reproduction](docs/testing/evidence/2026-10-30-backend/README.md) · [Native HTML](docs/testing/evidence/2026-10-30-backend/native-report/index.html) · [Native JUnit](docs/testing/evidence/2026-10-30-backend/backend.xml) · [Coverage denominators and source hashes](docs/testing/evidence/2026-10-30-backend/run-summary.json) · [Google Doc text](docs/testing/evidence/2026-10-30-backend/google-doc-backend-coverage.txt).

## Frontend coverage — 30 October 2026

**795 frontend tests pass across 45 files**, with zero failures or skips (163 unit/request-contract; 632 component tests).

| Measure | Result |
| --- | ---: |
| Lines | **96.29%** |
| Branches | **87.24%** |
| Functions | **92.90%** |
| Statements | **94.03%** |

All 52 frontend files containing executable lines, including App and all six views, achieve at least 80% in each measure. All eight `src/api/` files achieve 100% lines/statements/functions and 98.48% combined branches. Permissions, review, image cropping, accessibility, graph interaction, streaming cancellation and failure recovery are asserted. Source coverage supports regression confidence but does not establish complete AC acceptance.

[Native execution, per-file metrics and reproduction](docs/testing/evidence/2026-10-30-app-views/README.md) · [Original HTML report](docs/testing/evidence/2026-10-30-app-views/native-report/index.html) · [Google Doc text](docs/testing/evidence/2026-10-30-app-views/google-doc-frontend-coverage.txt).

Backend and E2E results below are separately dated.

## E2E expansion — 27 October 2026

The browser suite now contains **35 Chromium cases (17 added), all passing without retries/failures/skips**, collected in five sequential shards and combined with Playwright's native merger. **40/40 user stories have passing mapped workflow evidence**; this is selected story-level coverage, not complete AC or code coverage. Only external AI adapters are deterministic; the browser, application routes, auth, retrieval and SQLite persistence execute normally.

[Story-to-test mapping](docs/testing/evidence/2026-10-27-e2e/story-coverage.md) · [Native merged results](docs/testing/evidence/2026-10-27-e2e/execution.json) · [Native HTML](docs/testing/evidence/2026-10-27-e2e/native-report/index.html) · [Execution image](docs/testing/evidence/2026-10-27-e2e/execution.png) · [Reproduction and limits](docs/testing/evidence/2026-10-27-e2e/README.md).

The full-regression counts and source-coverage results below remain historical; this expansion reran E2E only.

## Execution — 13 October 2026

`main` was pulled at `e129f80`. The failing acceptance checkpoint is `3f0ea82`; product fixes are in `de49337`. Later fixture and Stop-assertion changes are included in the final evidence. [Source fingerprints and all matched native outcomes](docs/testing/evidence/2026-10-13-ai/after/summary.json) identify the final tested state.

The focused comparison is **39 passed / 13 failed → 52 passed / 0 failed**. Final outcomes across **1,417 distinct regression tests** are passing, with no unresolved failures or skips: 187 backend unit, 689 backend API/database, 101 frontend logic, 422 React component and 18 Chromium tests. One backend temporary-directory setup error required an isolated rerun; [both original and rerun outcomes](docs/testing/evidence/2026-10-13-ai/after/summary.json) are retained. The production build also passed.

Coverage: backend statements **93.29%**, frontend lines **81.94%**, frontend branches **69.67%**. Exact denominators, sufficiency and acceptance limitations are in the report. AI providers are mocked: this does not establish real generated-content quality or real word-count compliance. Chromium/SQLite results do not establish additional-browser, PostgreSQL or production-stress acceptance.

| Purpose | Evidence |
| --- | --- |
| Concise ACs, links to full requirements and normal/boundary/abnormal scenarios | [Acceptance matrix](docs/testing/README.md#acceptance-criteria-and-test-cases) |
| Reproduced defects and before/after runs | [Checkpoint record](docs/testing/evidence/2026-10-13-ai/README.md), [failed JUnit](docs/testing/evidence/2026-10-13-ai/before/acceptance.xml), [passed JUnit](docs/testing/evidence/2026-10-13-ai/after/acceptance.xml) |
| Complete native reports | [Backend](docs/testing/evidence/2026-10-13-ai/after/backend.xml), [frontend](docs/testing/evidence/2026-10-13-ai/after/frontend.json), [Chromium](docs/testing/evidence/2026-10-13-ai/after/e2e.json), [build](docs/testing/evidence/2026-10-13-ai/after/build.log) |
| Source coverage | [Backend JSON](docs/testing/evidence/2026-10-13-ai/after/backend-coverage.json), [frontend JSON](docs/testing/evidence/2026-10-13-ai/after/frontend-coverage.json) |
| Requirement/test mapping | [Traceability JSON](docs/testing/evidence/traceability.json) |

## Run the tests

Follow [Appendix A](docs/testing/README.md#appendix-a--reproduce-the-tests) for installation, shell-specific instructions, isolated services, and native report generation. Backend test sources are in `backend/tests/unit/` and `backend/tests/integration/`; frontend logic/component/browser sources are in `frontend/tests/`. Run only one backend pytest process at a time because its synthetic fixtures share disposable `backend/tests/test.db`. Browser tests use a separate `backend/tests/e2e.db`. Actual project worlds are not used.

The recorded frontend execution uses thread workers to avoid local fork-startup timeouts, retaining all assertions and coverage thresholds. Integration fixtures use real bcrypt with a reduced test-only work factor; production and unit-security configuration retain the default cost. Live AI browser tests are collected only with `E2E_AI_MODE=live` and `E2E_AI_ENABLED=1`, outside this run.

## Retained evidence

The current before/after reports are checked in under `docs/testing/evidence/2026-10-13-ai/`. Earlier [execution data](docs/testing/evidence/previous-execution.json), [bug/fix narrative](docs/testing/historical-regressions.md), and screenshots under `docs/testing/evidence/figures/` remain as clearly labelled historical evidence. September reports are indexed in [the archive](docs/archive/README.md).

Generated HTML and traces stay in ignored coverage, htmlcov and playwright-report folders. Recreate local native HTML using the appendix commands; do not confuse those ignored files with the checked-in JSON/XML/log evidence. The [CI workflow](.github/workflows/tests.yml) defines broader automated checks, but no remote CI success is claimed by this local execution.
