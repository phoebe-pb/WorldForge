# Backend execution and statement coverage — 30 October 2026

**996 tests pass; zero failures, errors or skips.** Statement coverage: **98.77%** (4881/4942). Branch coverage was not collected.

[Native execution log](backend.log) · [JUnit outcomes](backend.xml) · [Coverage JSON](backend-coverage.json) · [Original HTML](native-report/index.html) · [Source hashes and totals](run-summary.json) · [Google Doc text](google-doc-backend-coverage.txt)

## Scope and evidence

New assertions exercise legacy world-snapshot reconstruction, audit reference detachment and numbering migration, image resource archives and recovery, proposal baselines/conflicts, provider validation and HTTP/SSE protocols, and route permissions, interrupted/superseded generation and failed crop persistence. External AI is mocked; API/database tests execute real handlers and disposable SQLite transactions.

The unused destructive `reset_schema.py` helper (20 statements) and optional demo-data seeder `seed_wizarding_world.py` (104 statements) were removed at the user's request. Its README instructions and newly authored seeder-only tests were removed too. The historical denominator was 5066 statements; this run measures 4942. Removal is a scope change, not new test execution. No exclusions or coverage thresholds changed. Real application databases were not edited. Synthetic test fixtures remain necessary for repeatable tests. Archived historical evidence is unchanged.

During test authoring, a reserved pytest parameter name, a missing legacy-renumbering precondition and a missing required entity type in the foreign-world fixture were corrected before the full regression run. These were test setup errors, not newly demonstrated product defects. Existing historical bug/fix checkpoints remain documented separately. Function-level tests change no application source relative to `285a424`; that committed report remains the preserved 965-test baseline.

## Reproduce

From `backend/`, with dependencies installed, run one pytest process at a time:

```powershell
$env:COVERAGE_FILE = '../docs/testing/evidence/2026-10-30-backend/.coverage'
.venv/Scripts/python.exe -m pytest -p no:cacheprovider --cov=app --cov-report=term-missing --cov-report=html:htmlcov/report-2026-10-30 --cov-report=json:../docs/testing/evidence/2026-10-30-backend/backend-coverage.json --junitxml=../docs/testing/evidence/2026-10-30-backend/backend.xml --basetemp=tests/.tmp-backend-full-2026-10-30
.venv/Scripts/python.exe -m coverage html --precision=2 -d htmlcov/report-2026-10-30
```

The test conftest sets a disposable `backend/tests/test.db`; do not point these fixtures at application databases. HTML is the native coverage.py output, not a reconstructed image. A screenshot is separate from this HTML artifact and must be captured from an actual rendered report.

## Sufficiency and remaining limits

All 31 modules with executable statements reach 95.93% or higher; none has zero executed statements. Image archives/context/proposal baselines, authentication and version restoration reach 100% statements. The remaining 61 statements include provider interruptions, concurrent generation/cancellation guards, selected authorization rejections and PostgreSQL-only migration paths. These remain test targets, except for the two redundant enum guards explained below. Database isolation, denied writes and retained state are asserted, supporting regression confidence in the prototype. This statement-only run does not establish branch completeness, live-provider availability or PostgreSQL behaviour. The run emitted 3888 warnings, retained in the native log and not counted as test failures.

## Function-level evidence

[Function comparison and precise limits](function-coverage.md) · [Native Functions view](native-report/function_index.html)

The Functions tab measures statement coverage within each function; it is not branch coverage. Two after-validators retain 66.67%: `EntityProposalCreate.action_must_be_entity_change` and `RelationshipProposalCreate.action_must_be_relationship_change`. Their argument is already a validated four-member `ProposalAction` enum, and the subsequent membership check repeats those exact four members. Unsupported raw inputs are rejected by Pydantic's enum validation before these validators run. Tests assert all four supported actions and the unsupported-input rejection. The same defensive branch leaves the containing RelationshipProposalCreate class at 75% (3/4 statements); every other class with measurable statements reaches at least 80%. The remaining defensive raises cannot be reached by a normally validated request; no direct invalid-type calls, exclusions or threshold changes were used to inflate their percentages.

## Per-module statement coverage

| File | Statements covered | Coverage |
| --- | ---: | ---: |
| app\ai_assistant\config.py | 15/15 | 100.00% |
| app\ai_assistant\entity_images.py | 82/82 | 100.00% |
| app\ai_assistant\image_context.py | 85/85 | 100.00% |
| app\ai_assistant\image_proposals.py | 74/74 | 100.00% |
| app\ai_assistant\image_provider.py | 368/372 | 98.92% |
| app\ai_assistant\image_routes.py | 424/442 | 95.93% |
| app\ai_assistant\image_schemas.py | 43/44 | 97.73% |
| app\ai_assistant\providers.py | 145/147 | 98.64% |
| app\ai_assistant\retrieval.py | 171/171 | 100.00% |
| app\ai_assistant\routes.py | 276/280 | 98.57% |
| app\ai_assistant\schemas.py | 45/45 | 100.00% |
| app\api\deps.py | 48/48 | 100.00% |
| app\api\routes\ai.py | 33/33 | 100.00% |
| app\api\routes\auth.py | 136/136 | 100.00% |
| app\api\routes\entities.py | 254/254 | 100.00% |
| app\api\routes\forums.py | 92/92 | 100.00% |
| app\api\routes\notifications.py | 103/105 | 98.10% |
| app\api\routes\proposals.py | 465/471 | 98.73% |
| app\api\routes\relationships.py | 159/159 | 100.00% |
| app\api\routes\worlds.py | 335/349 | 95.99% |
| app\core\config.py | 20/20 | 100.00% |
| app\core\images.py | 15/15 | 100.00% |
| app\core\security.py | 14/14 | 100.00% |
| app\db\session.py | 121/125 | 96.80% |
| app\main.py | 31/31 | 100.00% |
| app\models.py | 541/543 | 99.63% |
| app\schemas.py | 523/527 | 99.24% |
| app\services\llm_service.py | 14/14 | 100.00% |
| app\services\proposal_merge.py | 48/48 | 100.00% |
| app\services\world_context.py | 14/14 | 100.00% |
| app\services\world_versions.py | 187/187 | 100.00% |
