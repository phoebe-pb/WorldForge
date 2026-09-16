# Test Results & Coverage

_Last generated: 2026-09-16_

## Summary

| Suite | Passed | Failed | XFail | Total | Command |
|---|---|---|---|---|---|
| Frontend pure-logic unit | 17 | 0 | – | 17 | `node --test` |
| Frontend component unit (Phase 2) | 109 | 0 | – | 109 | `vitest run` |
| Frontend combined | 126 | 0 | – | 126 | `pnpm test` |
| Backend unit | 125 | 0 | – | 125 | `pytest tests/unit` |
| Backend API/integration | 467 | 0 | 0 | 467 | `pytest tests/integration` |
| Backend combined (root) | 592 | 0 | 0 | 592 | `pytest` (run from `backend/`) |
| E2E | — | — | — | — | Not run — no E2E framework or tests exist yet (`e2e/` has only a README) |

**No failures, no xfail.** The 4 known behavior gaps recorded in the previous version of this report have all been resolved this pass — 2 were pure bug fixes, 2 were product decisions the team made explicitly (see below) — and the backend gained ~130 new tests targeting the coverage gaps that version identified.

### What changed since the last pass

| Issue | Resolution |
|---|---|
| Search `q` param leaked `%`/`_` as SQL wildcards | Fixed: input is now escaped before use in `ILIKE` (`app/api/routes/auth.py`) |
| Custom entity types silently discarded `description`/`layer_order`/`field_schema` | Fixed: added the missing columns (`app/models.py`, `app/db/session.py`, migration `20260916_custom_entity_type_description_and_field_schema.sql`) and wired the create endpoint to persist them |
| Two users could not share a `display_name` (product decision: **keep unique**) | `username` uniqueness kept as-is; fixed a real bug in the error path — a duplicate display name was misreported as "Email is already registered" instead of naming the actual conflict |
| A co-owner could not be demoted (product decision: **allow demotion**) | `PUT /worlds/{id}/access`'s `viewer_emails` now demotes an existing member to viewer directly (owner-only, cannot demote the original owner); previously any non-empty `viewer_emails` was unconditionally rejected |

### Bugs found and fixed along the way (not part of the original 4)

- **AccessModal invite search hid legitimate promotion candidates.** The "Invite co-owner" search excluded *every* existing member (any role) from its candidate list, so an existing editor could never be found to promote to co-owner. Fixed by making each picker (editor vs. co-owner) filter candidates by role priority instead of one shared exclusion set (`frontend/src/components/AccessModal.tsx`, `frontend/src/utils/format.ts`).
- **AI draft-retention pruning could delete the draft it had just created.** The query that trims old drafts to the 3 most recent ordered by `(created_at, id) desc` — but `id` is a random UUID4, not time-ordered, so on a `created_at` tie the brand-new draft could be ranked as "stale" and deleted before the response finished building, crashing the request. Fixed by excluding the current draft's own id from the pruning query (`app/api/routes/ai.py`); a test with 4 rapid-fire generations guards it.

## Backend coverage

`pytest --cov=app --cov-report=term-missing` (unit + integration together, 592 test items).

**TOTAL: 96% (3285 statements, 146 missed)** — up from 90% (342 missed) at the start of this pass.

| Module | Stmts | Miss | Cover | What's left, and why |
|---|---|---|---|---|
| `app/ai_assistant/providers.py` | 118 | 0 | **100%** | was 76% |
| `app/ai_assistant/retrieval.py` | 163 | 0 | **100%** | was 96% |
| `app/ai_assistant/routes.py` | 227 | 1 | 99% | 1 line: a session-expired race (the authenticated user is deleted mid-stream) with no account-deletion endpoint to trigger it safely |
| `app/ai_assistant/schemas.py` | 23 | 0 | **100%** | was 91% |
| `app/api/routes/ai.py` | 33 | 0 | **100%** | was 97% |
| `app/api/routes/auth.py` | 57 | 3 | 95% | the `IntegrityError` fallback in `register()` — a genuine TOCTOU race between two concurrent registrations that both pass the proactive uniqueness check first; not practical to force deterministically in a synchronous test |
| `app/api/routes/entities.py` | 192 | 0 | **100%** | was 95% |
| `app/api/routes/forums.py` | 61 | 0 | **100%** | was 98% |
| `app/api/routes/notifications.py` | 71 | 1 | 99% | 1 dead line: an "unsupported invitation role" check that can never fire — the preceding visibility check already rejects every role that would trip it |
| `app/api/routes/proposals.py` | 408 | 1 | 99% | was 87% (55 missed); 1 dead line in a notify-reviewers loop, unreachable given who is allowed to call it |
| `app/api/routes/relationships.py` | 122 | 0 | **100%** | already full |
| `app/api/routes/worlds.py` | 276 | 7 | 97% | was 93% (19 missed); the 7 remaining are `if not world: 404` checks duplicated *after* `require_world_role` already validated the same world exists — dead by construction |
| `app/core/config.py` | 20 | 1 | 95% | Postgres URL-scheme rewrite; only runs for a `postgresql://` `DATABASE_URL`, not available in this environment |
| `app/db/reset_schema.py` | 20 | 20 | **0%** | dev/ops utility script, not exercised by any test |
| `app/db/seed_wizarding_world.py` | 104 | 104 | **0%** | seed-data script, not exercised by any test |
| `app/db/session.py` | 91 | 3 | 97% | was 80% (18 missed); the 3 remaining are Postgres-only DDL (`ALTER TYPE`, connection-pool options) that a SQLite engine cannot execute even with its dialect name spoofed |
| `app/models.py` | 499 | 2 | 99% | was 98%; 2 lines in `seed_entity_type_templates`'s deep migration path (removing a field/type definition that no longer exists) — deprioritized given the setup cost for a startup-only migration helper |
| `app/schemas.py` | 442 | 1 | 99% | 1 dead line: a password-length check already unreachable behind the field's own `min_length=8` constraint |
| `app/services/proposal_merge.py` | 48 | 0 | **100%** | was 94% |
| `app/services/world_versions.py` | 188 | 2 | 99% | was 81% (35 missed); 2 dead lines: a version-renumbering branch for a `target_type="world"` + `STRUCTURE`-level change that no code path currently produces |
| Everything else (`api/deps`, `main`, `security`, `llm_service`, `world_context`, `__init__` modules, etc.) | — | 0 | **100%** | |

**Reading the "dead code" findings:** roughly 12 of the 22 non-Postgres, non-dev-script missed lines are provably unreachable given the current code (a guard duplicated after a check that already covers it, or a condition implied false by an earlier one) — not bugs, just redundant belt-and-suspenders code discovered while writing tests against every branch. They're listed above rather than silently ignored so the reasoning is checkable.

Excluding the two 0%-coverage dev scripts (124 statements never reached by any test, by design), effective coverage of actual application code is **~99.3%** (3139/3161 statements).

Full line-by-line HTML report available locally at the path printed by the run (`--cov-report=html`); not checked into the repo.

## Frontend coverage

### Pure-logic modules — `node --experimental-test-coverage --test` (unchanged this pass)

| File under test | Line % | Branch % | Funcs % |
|---|---|---|---|
| `ai-assistant/api.ts` | 98.70 | 96.55 | 89.66 |
| `api/relationships.ts` | 100.00 | 100.00 | 100.00 |
| `components/knowledge-graph/entityTypeColors.ts` | 100.00 | 100.00 | 100.00 |
| `components/knowledge-graph/relationshipVisuals.ts` | 100.00 | 100.00 | 100.00 |
| `utils/forms.ts` | 100.00 | 100.00 | 100.00 |
| **All tested files** | **99.60** | **98.21** | **94.12** |

**Caveat on how to read this table:** Node's native coverage attributes executed lines back to whichever file they were `import`-ed from. These five test files compile their target `.ts` module with `ts.transpileModule` and dynamically `import()` the result as a `data:` URI (no bundler/build step in this repo), so V8 reports the coverage against the compiled in-memory module — practically identical to the source `.ts` file it was compiled from, but Node's report labels it by the test file. Read the numbers above as "coverage of the module under test," not literally "coverage of the `.test.mjs` file."

### Component unit tests (Phase 2, new this pass) — `vitest run --coverage`

Added Vitest + jsdom + React Testing Library (`vitest.config.ts`, `src/test/setup.ts`), separate from the `node --test` suite above and wired into `pnpm test` alongside it. 109 tests across 13 `.tsx` files:

| File | Line % | Notes |
|---|---|---|
| `components/ConfirmDialog.tsx` | 100% | |
| `components/AppTopBar.tsx` | 100% | |
| `components/ComingSoon.tsx` | 100% | |
| `components/knowledge-graph/RelationshipThumbnail.tsx` | 100% | |
| `components/UserSearchCombobox.tsx` | 91.8% | debounce, stale-response race, keyboard nav |
| `components/AuthPanel.tsx` | 88.9% | |
| `components/EntityEditModal.tsx` | 94.1% | |
| `components/EntityDetailCard.tsx` | 100% | |
| `components/Sidebar.tsx` | 75.8% | create-world modal, invite pickers |
| `components/ForumPanel.tsx` | 93.8% | exercised against the real `api/forums.ts` wrapper, not a module mock |
| `components/AccessModal.tsx` | 84.4% | regression test for this pass's role-priority candidate-filtering fix |
| `views/UserProfile.tsx` | 100% | |
| `views/WorldManagement.tsx` | 100% | tabs, sort, pagination, detail panel |

`src/components` as a whole: **86.5%** line coverage. Overall repo-wide `.tsx` coverage (all 33 `.tsx` files, including the untouched ones below): **13.83%** statements / 13.92% lines — up from the 0% this suite started at.

**Deliberately not covered this pass** (left for a future round — cost rose sharply relative to the files above):
- `App.tsx` (1127 lines) and `views/WorldWorkspace.tsx` (1569 lines) — the two root orchestrator components; heavy state and API wiring, low value without a broader integration-style harness.
- `ai-assistant/AssistantPanel.tsx` — streaming AI generation UI.
- `components/knowledge-graph/GraphCanvas.tsx` and `KnowledgeGraphPanel.tsx` — wrap Cytoscape, which is awkward to exercise meaningfully under jsdom.
- `views/Dashboard.tsx`, `views/Notifications.tsx` (523 lines) — mid-sized, API-heavy views.

**Repo-wide context:** the frontend has 33 non-test `.ts`/`.tsx` source files totaling ~6,957 lines. The 5 pure-logic files above (~286 lines) plus the 13 components/views covered this pass account for the current 13.83%; the files listed as not covered make up most of the remainder.

## Notes

- Backend `pytest.ini` sets `addopts = -q`; passing `-q` again on the command line stacks to `-qq`, which suppresses pytest's final "`N passed`" summary line (but not per-test dots or `-r` report lines). Omit the extra `-q` if you want that line to print.
- **Run tests one at a time.** The suite shares one file-based SQLite database (`tests/test.db`) reset per-test by an autouse fixture; running two `pytest` invocations concurrently (e.g., a background full-suite run plus a foreground diagnostic run) corrupts it — symptoms are spurious "Email is already registered" / "Could not validate credentials" failures with no code-level cause. Delete `tests/test.db` and rerun clean if this happens.
- Two backend unit tests (`test_ai_assistant_services.py`, AI retrieval cases) previously depended implicitly on an `autouse` provider stub defined only in `tests/integration/conftest.py`. After splitting tests into `unit/` and `integration/`, that stub was no longer in scope, so the unit tests attempted a real connection to a local Ollama instance. Fixed by declaring `fake_embedding_provider` as an explicit fixture in the unit test file.
- New test files added this pass: `tests/unit/test_entity_model_properties.py`, `tests/unit/test_security.py`, `tests/integration/test_world_context.py`, `tests/integration/test_proposal_edge_cases.py`, `tests/integration/test_db_schema_migrations.py`; substantial additions to `tests/unit/test_world_version_rules.py`, `tests/unit/test_ai_assistant_services.py`, `tests/unit/test_proposal_merge.py`, and most files under `tests/integration/`.
- Frontend: `pnpm test` now runs both suites (`test:unit` for the pure-logic `node --test` suite, then `test:components` for the new Vitest one); `pnpm test:components:watch` runs Vitest in watch mode. New devDependencies: `vitest`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`.
