# Acceptance execution and defect checkpoints — 13 October 2026

This run extends the E1–E10 acceptance scenarios in [Test Demonstrate](../../README.md). Application baseline: [`e129f80`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/commit/e129f80), with the new tests committed before production fixes.

## Before fixing production code

The focused acceptance run executed **52 tests: 39 passed, 13 failed**, with no skips or collection errors. [Native JUnit report](before/acceptance.xml) · [Captured pytest output and assertions](before/acceptance.log).

| Defect | Requirement / quality constraint | Failing examples and observed result | Expected result |
| --- | --- | --- | --- |
| BUG-AI-01 | AC-E8-02-05; reject invalid word-count types before inference | `true`, `"1"`, and `1.0` were coerced to integer 1 in JSON and streaming endpoints: **6 failures**. `false` already failed validation. | HTTP 422, field error, no provider call or saved draft. |
| BUG-AI-02 | AC-E8-03-02; entity-image default aspect ratio | Omit aspect ratio for an existing entity: response reports **16:9**, **1 failure**. Cover default 16:9 already passed. | Entity default 1:1; cover default 16:9; both painterly. Explicit valid selections remain available. |
| BUG-AI-03 | AC-E8-01-01 and AC-E8-04-03; reliability of editable completed drafts | A synchronous Gemini HTTP response with `MAX_TOKENS`, `SAFETY`, or absent completion reason was returned as a successful stored draft: **3 failures**. | HTTP 503 and no retained partial/blocked draft, consistent with the existing streaming adapter. |
| BUG-WORLD-01 | AC-E2-01-02; validation and failed-write integrity | Omit Description, send empty Description, or send whitespace: API created worlds with HTTP 201: **3 failures**. | HTTP 422 with a Description error; no world or owner membership created. |

The type checks specify the API representation: callers must send a positive JSON integer or null, matching the frontend's numeric payload. String/float coercion is deliberately excluded. These checks do not assess a real model's ability to follow length instructions.

The failing tests and reports are preserved in commit [`3f0ea82`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/commit/3f0ea82). Comparing it with `e129f80` shows no production application changes. The two new acceptance-test files are unchanged by the subsequent fixes.

Two existing test fixtures were corrected before this checkpoint: the synthetic successful Gemini response now includes `finishReason: STOP`, and isolated world-name tests supply a valid Description so they test only Name. Neither is presented as a product bug or bug fix.

## Execution environment issues

The [first backend attempt](before/environment-backend.log) could not collect two image modules because this laptop's environment lacked Pillow. Installing the dependency already declared in `backend/requirements.txt` resolved collection. An [initial frontend run](before/environment-frontend.log) passed 399 tests but failed to start two fork workers, leaving incomplete coverage. It is not a passing complete run. Thread-worker reruns retained all assertions and coverage thresholds; the final complete run uses two thread workers. The legacy-forum migration test also required a fresh pytest temporary directory because the laptop's existing `pytest-of-THINKPAD` directory denied access. Environment failures are separate from the four product defects above. An exploratory full before run was interrupted and is excluded from outcome totals; the complete focused before run is the failing checkpoint used for comparison.

## After fixing production code

Product fixes were committed at [`de49337`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/commit/de49337). The [same focused test set](after/acceptance.xml) now records **52 passed, 0 failed**; [captured output](after/acceptance.log) retains the actual execution. The full [backend report](after/backend.xml), [environment retry](after/backend-rerun.xml), [frontend results](after/frontend.json), [Chromium results](after/e2e.json), [coverage data](after/summary.json) and [production build output](after/build.log) support the final report. The summary keeps initial backend error status beside the explicit rerun outcome rather than presenting the first process as error-free.

Later test-only maintenance strengthens Stop assertions and adds required Descriptions to three browser fixture payloads. Existing test expectations for unrelated access/deletion/discovery behaviour are retained. API integration fixtures use real bcrypt with a reduced test-only work factor; production and unit-security configuration retain the default cost. This speeds synthetic account creation and does not support an authentication-throughput claim.

## Reproduction

Use the checkout containing the test checkpoint for the red run, and the subsequent fix commit for the green run. From `backend/`, after installing `requirements.txt`:

```text
python -m pytest -p no:cacheprovider tests/integration/test_ai_acceptance_contracts.py tests/integration/test_world_creation_acceptance.py tests/integration/test_ai_summary_controls.py --junitxml=acceptance.xml
python -m pytest -p no:cacheprovider tests --cov=app --cov-report=json:coverage.json --junitxml=backend.xml
```

The first command is intentionally expected to exit 1 at the test checkpoint. Both commands use synthetic fixtures and disposable SQLite. Run one pytest process at a time. No real inference or paid service is called. The original before acceptance XML/log files are retained unchanged.
