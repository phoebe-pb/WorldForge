"""Render the shared Test Demonstrate Markdown from verified execution/mapping."""
import html
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs/testing"
RUN = "evidence/2026-10-13-ai"
GITHUB = "https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def link(path, line=1):
    return "../../" + quote(path, safe="/") + f"#L{line}"


def table_html(value):
    """Render the matrix's links, bold labels and breaks inside HTML cells."""
    value = html.escape(value.replace(r"\|", "|")).replace("&lt;br&gt;", "<br>")
    value = re.sub(
        r"\[([^\]]+)\]\(([^)]+)\)",
        lambda match: '<a href="' + html.escape(html.unescape(match[2]), quote=True)
        + '">' + match[1] + '</a>',
        value,
    )
    return re.sub(r"\*\*(.*?)\*\*", r"<strong>\1</strong>", value)


def main():
    summary = read(DOCS / RUN / "after/summary.json")
    mapping = read(DOCS / "evidence/traceability.json")
    layers = summary["layers"]
    source = summary["backend_coverage"]
    front = summary["frontend_coverage"]
    story_count, ac_count, case_count = len(mapping["stories"]), len(mapping["acceptance_criteria"]), mapping['report_case_source']['scenarios']
    text = f"""# Test Demonstrate — Final Report & Final Demo

This section demonstrates the designed acceptance scenarios, their actual execution, and verified bug fixes. The requirements are the complete E1–E10 ACs in the [User stories update document](https://docs.google.com/document/d/1Q41xxKikG2UWhKjtQwrQanbD0RDSXn5lsl2ycKXe8xA/edit?tab=t.0), reviewed on **16 October 2026**: **{story_count} stories and {ac_count} unique ACs**. The [repository copies](../user_story/) have been synchronised to that wording. The source identifier `AC-E3-01- 03` is displayed as `AC-E3-01-03`; the requirement text is otherwise retained in full. E4 now has a separate label-display AC and E6 removal is AC-E6-05-04. Requirement review is separate from the execution date below.

The application was updated from `main` at [`e129f80`]({GITHUB}/commit/e129f80). Newly designed failing tests and their original report were committed at [`3f0ea82`]({GITHUB}/commit/3f0ea82), before product fixes at [`de49337`]({GITHUB}/commit/de49337). Execution date: **13 October 2026**. The final evidence includes subsequent test-fixture corrections and stronger Stop assertions; [source fingerprints, native outcomes and case matching]({RUN}/after/summary.json) identify the tested files.

[Execution and bug fixes](#execution-results-and-bug-fixes) · [Coverage and limits](#test-coverage-and-sufficiency) · [Acceptance criteria and test cases](#acceptance-criteria-and-test-cases) · [Appendix: run the tests](#appendix-a--reproduce-the-tests)

## Execution results and bug fixes

*Table 1. Final outcomes across the complete regression suite after the fixes. Scenario groups below overlap these suites and are never added to their totals.*

| Test layer | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
"""
    for name, label in [("backend_unit", "Backend unit"), ("backend_integration", "Backend API/database"),
                        ("frontend_unit", "Frontend logic unit"), ("frontend_components", "React components"), ("chromium_e2e", "Chromium E2E")]:
        values = layers[name]
        text += f"| {label} | {values.get('passed', 0)} | {values.get('failed', 0) + values.get('error', 0)} | {values.get('skipped', 0) + values.get('pending', 0)} |\n"
    total = sum(sum(values.values()) for values in layers.values())
    text += f"""
The regression suite contains **{total:,} distinct tests**. The full backend process initially recorded a temporary-directory setup error for one legacy-forum migration test; its isolated rerun with a fresh local temporary directory is recorded separately in [rerun JUnit]({RUN}/after/backend-rerun.xml) and [rerun output]({RUN}/after/backend-rerun.log). Table 1 uses each test's final recorded outcome; the [execution summary]({RUN}/after/summary.json) retains initial status and rerun provenance. This is not a claim that the initial backend process had zero errors. Coverage was appended during that rerun.

The focused acceptance comparison contains **52 tests: 39 passed / 13 failed before fixes, then 52 passed / 0 failed after fixes**. The 30 added native tests supplement existing AI and non-AI tests. The acceptance matrix retains **{case_count} scenario groups** and their Normal/Boundary/Abnormal descriptions, Expected results and Passed outcomes from `main` at `b937f8d`. Requirement wording was reviewed on 16 October; execution results remain dated 13 October. No new test execution is claimed.

Evidence: [before JUnit]({RUN}/before/acceptance.xml), [before failed assertions]({RUN}/before/acceptance.log), [after JUnit]({RUN}/after/acceptance.xml), [after focused output]({RUN}/after/acceptance.log), [complete backend JUnit]({RUN}/after/backend.xml), [frontend native results]({RUN}/after/frontend.json), [Chromium native results]({RUN}/after/e2e.json), and [successful production build]({RUN}/after/build.log). These files are lodged in GitHub beside the executable tests; ignored local HTML reports are not the only evidence.

*Table 2. Reproduced product defects and their fixes. Each after assertion uses the same inputs and expected behaviour as its failing checkpoint.*

| Defect / requirement | Before: observed result | Fix | After: observable result |
| --- | --- | --- | --- |
| **BUG-AI-01**, AC-E8-02-05 — word-count validation | `true`, `"1"` and `1.0` were coerced into 1 in both transports: **6 failures**. `false` was already rejected. | Require a positive JSON integer or null rather than coercing other JSON types. | All **8 type partitions** return 422 with a field error; provider calls and retained drafts remain zero. Existing positive/default length cases still pass. |
| **BUG-AI-02**, AC-E8-03-02 — entity image defaults | Omitting entity aspect ratio yielded 16:9: **1 failure**. | Apply target-dependent defaults while preserving explicit valid selections. | **2 default cases** pass: entity 1:1, cover 16:9, painterly style; preparation does not apply an image. |
| **BUG-AI-03**, AC-E8-01-01 / AC-E8-04-03 — completed-draft integrity | Synchronous Gemini responses marked `MAX_TOKENS`, `SAFETY`, or with no completion reason were stored as successful drafts: **3 failures**. | Require `finishReason: STOP` for a non-empty cloud candidate, consistent with streaming completion handling. | All **3 failure partitions** return 503 and retain no draft or entity. Existing successful adapter tests remain active. This is an application adapter defect, not evidence of an actual model outage. |
| **BUG-WORLD-01**, AC-E2-01-02 — required Description | Missing, empty and whitespace-only Description created a world with 201: **3 failures**. | Require non-blank Description in `WorldCreate`; valid frontend behaviour already required it. | All **3 rejected partitions** return 422, create no world/membership, and the one-character valid boundary returns 201 with Owner role. |

The [checkpoint record]({RUN}/README.md) explains reproduction and classification. Test-only corrections are separate: valid Gemini fixtures now include STOP, world-name/access/browser fixtures supply a valid Description, and the old relationship-label mapping now uses the complete test function name. A Windows browser-service launch path was made absolute and quoted. Missing local Pillow and an incomplete frontend fork-worker run were environment failures, not product defects. The complete frontend rerun uses thread workers with the original coverage floors. Integration fixtures retain real bcrypt verification at a lower test-only work factor; production and unit-security settings retain the default cost. No authentication-throughput claim is made.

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
| Backend Python statements under `app/` | **{source['percent_covered']:.2f}%** | {source['covered_lines']} / {source['num_statements']} |
| Frontend lines under `src/` | **{front['lines']['pct']:.2f}%** | {front['lines']['covered']} / {front['lines']['total']} |
| Frontend branches | **{front['branches']['pct']:.2f}%** | {front['branches']['covered']} / {front['branches']['total']} |

[Current backend coverage data]({RUN}/after/backend-coverage.json) · [current frontend coverage data]({RUN}/after/frontend-coverage.json). Browser pass counts are execution evidence, not source-coverage percentages. Earlier [frontend](evidence/figures/frontend-coverage.png), [backend part 1](evidence/figures/backend-coverage-part-1.png), [backend part 2](evidence/figures/backend-coverage-part-2.png) and [Chromium](evidence/figures/chromium-execution.png) screenshots belong to the previous execution snapshot; they are historical figures and are not labelled as regenerated evidence for these fixes.

The cases partition Owner/Co-owner/Editor/Viewer/outsider access, public/private worlds, valid/invalid inputs, draft/submitted/approved/discarded states, and current/stale proposals. Boundaries include password length, relationship-label length, word-count validity, prompt length, reference limits, empty lists and repeated adoption. Abnormal cases include foreign-world references, revoked access, incomplete providers, lost responses, conflicts and failed transactions. Tests reread entities, proposals, resources and histories to check failed writes do not mutate canonical content. Query-count ceilings test bounded read growth; they do not establish production latency or stress capacity.

This is sufficient for substantial regression confidence in the implemented scope: API persistence checks, visible component assertions and selected real-browser journeys cover complementary risks. It is **not complete customer acceptance**. Outstanding limitations include the source's conflicting <=20 MB versus >5 MB entity-image rules, MB versus MiB, the Editor deleted-object Restore proposal workflow, conflict-entry wording, and live AI quality/word-count compliance. The requirements review also identified UI details, exact messages and role combinations outside the selected assertions. E6's old duplicate numbering is corrected in the current source; the old 13 October reports retain their historical identifiers. The former required-Description API gap is fixed and demonstrated. PostgreSQL, additional browsers, sustained load and per-teammate AI installation were not established by this run.

## Acceptance criteria and test cases

*Table 4. {story_count} stories, {ac_count} concise AC summaries and {case_count} reviewed scenario groups. Each AC links to its complete wording in the user-story files. Test inputs/actions and Expected results are retained; Passed indicates the recorded outcome, with matched native-result counts retained in the traceability data. Boundary cases include value limits, empty results, role transitions and state transitions.*

**R1 (E1 password definition):** at least 8 characters with an uppercase letter, a lowercase letter and a digit. The E3 reference to R1 concerns its [predefined entity schema](../user_story/E3%20-%20Entity%20Types%20%26%20Entities.md), not this password rule.


"""
    text += """<table>
<thead>
<tr><th rowspan="2" scope="col">No.</th><th rowspan="2" scope="col">User Story</th><th rowspan="2" scope="col">Acceptance Criteria</th><th colspan="3" scope="colgroup">Testing Cases</th></tr>
<tr><th scope="col">Normal Testcase</th><th scope="col">Boundary Testcase</th><th scope="col">Abnormal Testcase</th></tr>
</thead>
<tbody>
"""
    ac_occurrences = Counter(ac["id"] for ac in mapping["acceptance_criteria"])
    for number, story in enumerate(mapping["stories"], start=1):
        acs = [ac for ac in mapping["acceptance_criteria"] if ac["story"] == story["id"]]
        requirements = []
        for ac in acs:
            description = ac['report_summary']
            occurrence = f" (entry {ac['occurrence']})" if ac_occurrences[ac["id"]] > 1 else ""
            requirement = f"• [{ac['id']}]({link(ac['source'], ac['line'])}){occurrence} — {description}"
            requirements.append(requirement.replace("|", "\\|"))
        cells = [mapping['report_case_columns'][story['id']][kind] for kind in ['Normal', 'Boundary', 'Abnormal']]
        values = [str(number), f"[{story['id']}]({link(story['path'], story['line'])})", '<br>'.join(requirements), *cells]
        text += '<tr>' + ''.join('<td>' + table_html(value) + '</td>' for value in values) + '</tr>\n'
    text += "</tbody>\n</table>\n"
    text += "\n## Appendix A — Reproduce the tests\n" + """

The marker should use the native reports linked above for recorded outcomes and the following steps to reproduce them. Install Python and frontend dependencies first (`python -m pip install -r backend/requirements.txt`; `pnpm install` in `frontend/`). Activate `backend/.venv` so `python` refers to the project environment; on Windows use `.venv\\Scripts\\Activate.ps1`, on macOS/Linux use `source .venv/bin/activate` from `backend/`.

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
"""
    (DOCS / "README.md").write_text(text, encoding="utf-8")
    entry = f"""# Testing

The Final Report and Final Demo share [Test Demonstrate](docs/testing/README.md), containing **{story_count} user stories, {ac_count} concise AC summaries and {case_count} reviewed scenario groups**. Each AC links to its complete wording in the [user-story files](docs/user_story/), synchronised with the Google document reviewed on 16 October 2026; the recorded execution remains 13 October. The normal/boundary/abnormal inputs/actions and Expected results follow the main-branch acceptance matrix at b937f8d, with concise Passed outcomes. A passing scenario is not automatic acceptance of every AC in its story.

## Execution — 13 October 2026

`main` was pulled at `e129f80`. The failing acceptance checkpoint is `3f0ea82`; product fixes are in `de49337`. Later fixture and Stop-assertion changes are included in the final evidence. [Source fingerprints and all matched native outcomes](docs/testing/{RUN}/after/summary.json) identify the final tested state.

The focused comparison is **39 passed / 13 failed → 52 passed / 0 failed**. Final outcomes across **{total:,} distinct regression tests** are passing, with no unresolved failures or skips: {layers['backend_unit']['passed']} backend unit, {layers['backend_integration']['passed']} backend API/database, {layers['frontend_unit']['passed']} frontend logic, {layers['frontend_components']['passed']} React component and {layers['chromium_e2e']['passed']} Chromium tests. One backend temporary-directory setup error required an isolated rerun; [both original and rerun outcomes](docs/testing/{RUN}/after/summary.json) are retained. The production build also passed.

Coverage: backend statements **{source['percent_covered']:.2f}%**, frontend lines **{front['lines']['pct']:.2f}%**, frontend branches **{front['branches']['pct']:.2f}%**. Exact denominators, sufficiency and acceptance limitations are in the report. AI providers are mocked: this does not establish real generated-content quality or real word-count compliance. Chromium/SQLite results do not establish additional-browser, PostgreSQL or production-stress acceptance.

| Purpose | Evidence |
| --- | --- |
| Concise ACs, links to full requirements and normal/boundary/abnormal scenarios | [Acceptance matrix](docs/testing/README.md#acceptance-criteria-and-test-cases) |
| Reproduced defects and before/after runs | [Checkpoint record](docs/testing/{RUN}/README.md), [failed JUnit](docs/testing/{RUN}/before/acceptance.xml), [passed JUnit](docs/testing/{RUN}/after/acceptance.xml) |
| Complete native reports | [Backend](docs/testing/{RUN}/after/backend.xml), [frontend](docs/testing/{RUN}/after/frontend.json), [Chromium](docs/testing/{RUN}/after/e2e.json), [build](docs/testing/{RUN}/after/build.log) |
| Source coverage | [Backend JSON](docs/testing/{RUN}/after/backend-coverage.json), [frontend JSON](docs/testing/{RUN}/after/frontend-coverage.json) |
| Requirement/test mapping | [Traceability JSON](docs/testing/evidence/traceability.json) |

## Run the tests

Follow [Appendix A](docs/testing/README.md#appendix-a--reproduce-the-tests) for installation, shell-specific instructions, isolated services, and native report generation. Backend test sources are in `backend/tests/unit/` and `backend/tests/integration/`; frontend logic/component/browser sources are in `frontend/tests/`. Run only one backend pytest process at a time because its synthetic fixtures share disposable `backend/tests/test.db`. Browser tests use a separate `backend/tests/e2e.db`. Actual project worlds are not used.

The recorded frontend execution uses thread workers to avoid local fork-startup timeouts, retaining all assertions and coverage thresholds. Integration fixtures use real bcrypt with a reduced test-only work factor; production and unit-security configuration retain the default cost. Live AI browser tests are collected only with `E2E_AI_ENABLED=1`, outside this run.

## Retained evidence

The current before/after reports are checked in under `docs/testing/{RUN}/`. Earlier [execution data](docs/testing/evidence/previous-execution.json), [bug/fix narrative](docs/testing/historical-regressions.md), and screenshots under `docs/testing/evidence/figures/` remain as clearly labelled historical evidence. September reports are indexed in [the archive](docs/archive/README.md).

Generated HTML and traces stay in ignored coverage, htmlcov and playwright-report folders. Recreate local native HTML using the appendix commands; do not confuse those ignored files with the checked-in JSON/XML/log evidence. The [CI workflow](.github/workflows/tests.yml) defines broader automated checks, but no remote CI success is claimed by this local execution.
"""
    (ROOT / "TESTING.md").write_text(entry, encoding="utf-8")
    print(f"Rendered {story_count} stories and {case_count} verified scenario groups.")


if __name__ == "__main__":
    main()
