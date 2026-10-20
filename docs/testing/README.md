# Test Demonstrate — Final Report & Final Demo

This section demonstrates the designed acceptance scenarios, their actual execution, and verified bug fixes. The requirements are the repository's [E1–E10 User Stories](../user_story/): **40 stories and 149 AC entries** (148 unique AC IDs; E6 contains a duplicate identifier).

The application was updated from `main` at [`e129f80`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/commit/e129f80). Newly designed failing tests and their original report were committed at [`3f0ea82`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/commit/3f0ea82), before product fixes at [`de49337`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/commit/de49337). Execution date: **13 October 2026**. The final evidence includes subsequent test-fixture corrections and stronger Stop assertions; [source fingerprints, native outcomes and case matching](evidence/2026-10-13-ai/after/summary.json) identify the tested files.

[Execution and bug fixes](#execution-results-and-bug-fixes) · [Coverage and limits](#test-coverage-and-sufficiency) · [Full Wiki catalogue](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Test-Demonstrate) · [Appendix: run the tests](#appendix-a--reproduce-the-tests)

The [20 October acceptance coverage audit](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/docs/test-demonstrate-report-draft/docs/testing/acceptance-coverage-audit.md) reconciles 40 stories, 149 AC entries and 136 scenario groups, replaces blanket story-to-AC associations with specific assertions, and maps the report FR01–FR25 / NFR01–NFR17. [Per-scenario source and recorded result links](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/docs/test-demonstrate-report-draft/docs/testing/evidence/case-results.md) retain the dated execution evidence; [remaining acceptance checks](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/wiki/Acceptance-Coverage-Audit#unexecuted-acceptance-procedures) are explicitly unexecuted.

## Execution results and bug fixes

*Table 1. Final outcomes across the complete regression suite after the fixes. Scenario groups below overlap these suites and are never added to their totals.*

| Test layer | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Backend unit | 187 | 0 | 0 |
| Backend API/database | 689 | 0 | 0 |
| Frontend logic unit | 101 | 0 | 0 |
| React components | 422 | 0 | 0 |
| Chromium E2E | 18 | 0 | 0 |

The regression suite contains **1,417 distinct tests**. The full backend process initially recorded a temporary-directory setup error for one legacy-forum migration test; its isolated rerun with a fresh local temporary directory is recorded separately in [rerun JUnit](evidence/2026-10-13-ai/after/backend-rerun.xml) and [rerun output](evidence/2026-10-13-ai/after/backend-rerun.log). Table 1 uses each test's final recorded outcome; the [execution summary](evidence/2026-10-13-ai/after/summary.json) retains initial status and rerun provenance. This is not a claim that the initial backend process had zero errors. Coverage was appended during that rerun.

The focused acceptance comparison contains **52 tests: 39 passed / 13 failed before fixes, then 52 passed / 0 failed after fixes**. The 30 added native tests supplement existing AI and non-AI tests. All **136 scenario groups** have matching passing native assertions; this is supporting evidence, not a claim that every AC has been fully accepted.

Evidence: [before JUnit](evidence/2026-10-13-ai/before/acceptance.xml), [before failed assertions](evidence/2026-10-13-ai/before/acceptance.log), [after JUnit](evidence/2026-10-13-ai/after/acceptance.xml), [after focused output](evidence/2026-10-13-ai/after/acceptance.log), [complete backend JUnit](evidence/2026-10-13-ai/after/backend.xml), [frontend native results](evidence/2026-10-13-ai/after/frontend.json), [Chromium native results](evidence/2026-10-13-ai/after/e2e.json), and [successful production build](evidence/2026-10-13-ai/after/build.log). These files are lodged in GitHub beside the executable tests; ignored local HTML reports are not the only evidence.

*Table 2. Reproduced product defects and their fixes. Each after assertion uses the same inputs and expected behaviour as its failing checkpoint.*

| Defect / requirement | Before: observed result | Fix | After: observable result |
| --- | --- | --- | --- |
| **BUG-AI-01**, AC-E8-02-05 — word-count validation | `true`, `"1"` and `1.0` were coerced into 1 in both transports: **6 failures**. `false` was already rejected. | Require a positive JSON integer or null rather than coercing other JSON types. | All **8 type partitions** return 422 with a field error; provider calls and retained drafts remain zero. Existing positive/default length cases still pass. |
| **BUG-AI-02**, AC-E8-03-02 — entity image defaults | Omitting entity aspect ratio yielded 16:9: **1 failure**. | Apply target-dependent defaults while preserving explicit valid selections. | **2 default cases** pass: entity 1:1, cover 16:9, painterly style; preparation does not apply an image. |
| **BUG-AI-03**, AC-E8-01-01 / AC-E8-04-03 — completed-draft integrity | Synchronous Gemini responses marked `MAX_TOKENS`, `SAFETY`, or with no completion reason were stored as successful drafts: **3 failures**. | Require `finishReason: STOP` for a non-empty cloud candidate, consistent with streaming completion handling. | All **3 failure partitions** return 503 and retain no draft or entity. Existing successful adapter tests remain active. This is an application adapter defect, not evidence of an actual model outage. |
| **BUG-WORLD-01**, AC-E2-01-02 — required Description | Missing, empty and whitespace-only Description created a world with 201: **3 failures**. | Require non-blank Description in `WorldCreate`; valid frontend behaviour already required it. | All **3 rejected partitions** return 422, create no world/membership, and the one-character valid boundary returns 201 with Owner role. |

The [checkpoint record](evidence/2026-10-13-ai/README.md) explains reproduction and classification. Test-only corrections are separate: valid Gemini fixtures now include STOP, world-name/access/browser fixtures supply a valid Description, and the old relationship-label mapping now uses the complete test function name. A Windows browser-service launch path was made absolute and quoted. Missing local Pillow and an incomplete frontend fork-worker run were environment failures, not product defects. The complete frontend rerun uses thread workers with the original coverage floors. Integration fixtures retain real bcrypt verification at a lower test-only work factor; production and unit-security settings retain the default cost. No authentication-throughput claim is made.

Earlier regression work remains documented in [historical bug/fix evidence](historical-regressions.md) and [previous execution data](evidence/previous-execution.json). PR #95 has post-fix regression evidence but no recorded pre-fix failing execution; it must not be presented as a red-to-green demonstration. The four defects in Table 2 do have preserved before/after runs.

### What actually executes

| Layer | Application execution and controlled dependencies |
| --- | --- |
| Backend unit | Real validation, rules, retrieval and adapter functions; constructed inputs and mocked provider HTTP where required. |
| Backend API/database | Real FastAPI handlers and SQLite reads/writes in disposable `backend/tests/test.db`, reset per test; synthetic accounts/worlds/entities. External AI and selected faults are mocked. |
| Frontend unit / components | Real functions and React interactions in jsdom; API responses, streams and browser facilities are mocked where required. |
| Chromium E2E | Real browser, frontend, HTTP backend and separate `backend/tests/e2e.db`; synthetic users and worlds; selected response-loss/delay faults are deliberately injected. |

AI tests establish world-context selection, length instructions, transport handling, permissions, review/adoption and persistence contracts. They do **not** establish actual model prose quality, actual word-count compliance, image quality or provider availability. The optional live-provider browser case is collected only with `E2E_AI_ENABLED=1` and was outside this run; it is not a skipped test counted as a pass.

## Test coverage and sufficiency

*Table 3. Source coverage from this complete run, including AI source.*

| Measure | Result | Executed / total |
| --- | ---: | ---: |
| Backend Python statements under `app/` | **93.29%** | 4726 / 5066 |
| Frontend lines under `src/` | **81.94%** | 3095 / 3777 |
| Frontend branches | **69.67%** | 2803 / 4023 |

[Current backend coverage data](evidence/2026-10-13-ai/after/backend-coverage.json) · [current frontend coverage data](evidence/2026-10-13-ai/after/frontend-coverage.json). Browser pass counts are execution evidence, not source-coverage percentages. Earlier [frontend](evidence/figures/frontend-coverage.png), [backend part 1](evidence/figures/backend-coverage-part-1.png), [backend part 2](evidence/figures/backend-coverage-part-2.png) and [Chromium](evidence/figures/chromium-execution.png) screenshots belong to the previous execution snapshot; they are historical figures and are not labelled as regenerated evidence for these fixes.

The cases partition Owner/Co-owner/Editor/Viewer/outsider access, public/private worlds, valid/invalid inputs, draft/submitted/approved/discarded states, and current/stale proposals. Boundaries include password length, relationship-label length, word-count validity, prompt length, reference limits, empty lists and repeated adoption. Abnormal cases include foreign-world references, revoked access, incomplete providers, lost responses, conflicts and failed transactions. Tests reread entities, proposals, resources and histories to check failed writes do not mutate canonical content. Query-count ceilings test bounded read growth; they do not establish production latency or stress capacity.

This is sufficient for substantial regression confidence in the implemented scope: API persistence checks, visible component assertions and selected real-browser journeys cover complementary risks. It is **not complete customer acceptance**. Outstanding limitations are duplicate E6 AC numbering, the Editor deleted-object Restore proposal workflow, conflict-entry wording, and live AI quality/word-count compliance. The exact requirements and partial mapping remain in the [AC traceability](evidence/traceability.json). The former required-Description API gap is now fixed and demonstrated. PostgreSQL, additional browsers, sustained load and per-teammate AI installation were not established by this run.

## Appendix A — Reproduce the tests

The marker should use the native reports linked above for recorded outcomes and the following steps to reproduce them. Install Python and frontend dependencies first (`python -m pip install -r backend/requirements.txt`; `pnpm install` in `frontend/`). Activate `backend/.venv` so `python` refers to the project environment; on Windows use `.venv\Scripts\Activate.ps1`, on macOS/Linux use `source .venv/bin/activate` from `backend/`.

From `backend/`, run one pytest process at a time:

```text
python -m pytest -p no:cacheprovider tests --cov=app --cov-report=json:coverage.json --cov-report=html:htmlcov/acceptance --junitxml=backend.xml
python -m pytest -p no:cacheprovider tests/integration/test_ai_acceptance_contracts.py tests/integration/test_world_creation_acceptance.py tests/integration/test_ai_summary_controls.py --junitxml=acceptance.xml
```

From `frontend/`:

```text
pnpm exec vitest run --pool=threads --maxWorkers=2 --coverage --coverage.reportsDirectory=coverage/acceptance --coverage.reporter=json-summary --coverage.reporter=html --reporter=default --reporter=json --outputFile=coverage/acceptance/frontend.json
pnpm exec playwright install chromium
pnpm exec playwright test --project=chromium --workers=1 --reporter=list,json,html
pnpm build
```

For the recorded non-live-AI browser scope, set `E2E_AI_ENABLED=0`; the same scope is the default when unset. In PowerShell: `$env:E2E_AI_ENABLED='0'`. In Bash: prefix the browser command with `E2E_AI_ENABLED=0`. To save browser JSON and HTML at chosen paths, set `PLAYWRIGHT_JSON_OUTPUT_NAME`, `PLAYWRIGHT_HTML_OUTPUT_DIR` and `PLAYWRIGHT_HTML_OPEN=never` in that shell. The [configuration](../../frontend/playwright.config.ts) starts isolated services on ports 15173/18000 and a separate SQLite database. Use `E2E_USE_RUNNING_SERVERS=1` only with isolated test services.

To reproduce the failures, check out `3f0ea82` in a separate checkout and run the focused backend command; its expected result is 39 passed / 13 failed (exit 1). Check out `de49337` for the product fixes and rerun it; expected 52 passed (exit 0). The final browser fixtures also include the required Description. This preserves the original failed assertions rather than changing expectations to obtain green results.

The evidence-generation helpers operate on native outputs: `update_traceability.py` updates source selectors; `summarize_execution.py <stage-directory>` reads `backend.xml`, `frontend.json`, `e2e.json` and coverage JSON; rerun `update_traceability.py` then `render_report.py` to refresh matching outcomes and this document. Use a new dated folder for future runs and retain previous before/after artifacts. Do not reuse the current date, checkpoint IDs or outcome text for a different execution without updating them.
