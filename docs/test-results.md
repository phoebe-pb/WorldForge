# Test Results & Coverage

_Last generated: 2026-09-16 (updated after the App.tsx / WorldWorkspace.tsx coverage pass)_

**Current client milestone update (17 September):** see [the client-facing testing report](client-testing-report.md) and its [criterion register](acceptance-criteria-register.csv). The table below is the 16 September code-suite snapshot. On 17 September, the frontend logic suite passed 17/17, components passed 248/248 with 71.79% TSX statement coverage, the build passed, and Playwright Chromium passed 6/6 executed cases with one AI-provider case skipped. The complete backend suite is being rerun separately; do not treat the older row as its latest execution until that run finishes. CI now stores machine-readable results and coverage. The historical notes below describe the earlier testing phase.

## Summary

| Suite | Passed | Failed | XFail | Total | Command |
|---|---|---|---|---|---|
| Frontend pure-logic unit | 17 | 0 | – | 17 | `pnpm test:unit` |
| Frontend component unit (Phase 2) | 248 | 0 | – | 248 | `vitest run` |
| Frontend combined | 265 | 0 | – | 265 | `pnpm test:unit` + `pnpm exec vitest run --coverage` |
| Backend unit | 125 | 0 | – | 125 | `pytest tests/unit` |
| Backend API/integration | 467 | 0 | 0 | 467 | `pytest tests/integration` |
| Backend combined (root) | 592 | 0 | 0 | 592 | `pytest` (run from `backend/`) |
| E2E (added 17 Sep) | 6 | 0 | 1 skipped AI case | 7 | `pnpm test:e2e` from `frontend/`, local Chromium |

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

### Component unit tests — `vitest run --coverage`

Vitest + jsdom + React Testing Library (`vitest.config.ts`, `src/test/setup.ts`), separate from the `node --test` suite above and wired into `pnpm test` alongside it. 248 tests across 20 `.tsx` files:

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
| `views/Dashboard.tsx` | 100% | loading state, owned/co-owned world list, quick actions, notification counts |
| `views/Notifications.tsx` | 93.5% | channel switching, per-status tabs, detail panels, submitting state |
| `ai-assistant/AssistantPanel.tsx` | 90.4% | generate/cancel, streaming draft states, create vs. update mode, errors |
| `components/knowledge-graph/KnowledgeGraphPanel.tsx` | 94.9% | filtering, node/edge selection, create/update/delete, permission gating (mocks `GraphCanvas`, the Cytoscape wrapper, and the relationships API) |
| `views/WorldWorkspace.tsx` | 72.5% | tab navigation, entity/type CRUD incl. proposal fallback for editors, relationships CRUD + proposal fallback, pull-request review/edit, image-upload validation |
| `App.tsx` | 72.3% | auth, loading, permissions, entity mutation/partial upload failures, editor proposal routing, invitation search and stale-response handling, world isolation, deletion/access-save recovery, notification errors |
| `views/KnowledgeGraph.tsx` | 100% | empty-world prompt vs. graph panel, back navigation |

Vitest component-suite coverage of `src/**/*.tsx`: **71.79%** statements — branches 62.85%, functions 70.60%, lines 74.68%. This is not combined coverage of all frontend `.ts`/`.tsx` files; the pure-logic Node suite is reported separately above.

**Status: the priority gap list from the previous round is now covered; two areas remain intentionally thin.** `App.tsx` and `WorldWorkspace.tsx` — previously the two root orchestrators with zero coverage — now have dedicated test files exercising the behaviors that were actually missing: loading states, world switching, role-gated actions (owner vs. editor vs. viewer), and failure recovery (a 3-attempt retry-then-toast on `loadWorlds`, a 401 forcing return to login). `AssistantPanel`, `KnowledgeGraphPanel`, `Dashboard`, and `Notifications` are also now covered. What's still thin, deliberately:
- `App.tsx` sits at 72.3% line coverage. Its component tests mock child views to isolate state/orchestration logic. Separate child tests do not verify actual parent-child interaction or cross-component synchronization; these remain meaningful integration gaps. Further focused tests can cover duplication/deletion of entities and world-creation failures.
- `GraphCanvas.tsx` (Cytoscape wrapper) stays at 0% by design — real graph rendering in jsdom is not a productive place to spend unit-test effort; it belongs in integration/E2E.

**Covered so far, behaviorally (not just by line count):**
- Form validation, the graph's reciprocal/parallel-edge geometry, and the retrieval cache (pure-logic suite).
- `AccessModal`: role-priority candidate filtering (this pass's regression fix), visibility-gated invite sections, submit/cancel.
- `EntityDetailCard`: tab switching, relationship/version/resource lists, edit/duplicate/remove permission gating.
- `WorldManagement`: tab filtering, search, sort, pagination, the world detail panel and its owner-only actions.
- `ForumPanel`, `UserSearchCombobox`, `ConfirmDialog`/`EntityEditModal`: async loading states, debounce and stale-response handling, dialog interaction patterns.
- `Dashboard`/`Notifications`: world-list capping and empty states, notification channel/tab filtering, sorting, and detail-panel review actions.
- `AssistantPanel`: generate/cancel/regenerate, streaming text accumulation, create-vs-update mode switching, submitting a draft as a proposal.
- `KnowledgeGraphPanel`: search/type filtering, node/edge selection, relationship create/update/delete (including the `data`-prop static-view guard that no-ops writes), read-only mode for viewers.
- `WorldWorkspace`: every tab (Overview, Entities, Relationships, Pull Requests, AI Assistant, Forum), owner-vs-editor action routing (direct write vs. submitted proposal), image-upload type/size validation, custom entity-type creation.
- `App`: login/register/reset-password flows and their error paths, first-load and per-world loading states, the 3-attempt `loadWorlds` retry-then-toast on failure, world deletion (confirm and cancel), access-settings open/close, role-gated entity-type creation from within a world, notification-driven actions (mark read, respond to invitation, review editor request, jump to a pull request's world), and 401-triggered session clearing back to the login screen.

**Better suited to integration/E2E than unit tests, once that layer exists:** actual graph rendering in a real browser, and cross-component sync such as whether the page reflects a newly created relationship without a manual refresh — Cytoscape-in-jsdom and full page-state propagation are the wrong problems for a component-level unit test to solve.

**Coverage scope:** the 71.79% figure measures only `.tsx` source files included by Vitest. It includes untested `GraphCanvas.tsx` and uncovered portions of `App.tsx`/`WorldWorkspace.tsx`, but excludes the `.ts` pure-logic modules and API wrappers. Do not interpret it as a combined frontend coverage percentage.

## Notes

- Latest focused pass added 18 App tests: entity creation retry with preserved input/data; create/update partial image-upload failure; successful image upload; update failure; editor create/update proposal routing; viewer update denial; normalized invitation search and blank clearing; stale search success/error suppression; current search failure recovery; collaboration visibility gating; stale world success/error suppression; editor/viewer world-deletion denial; failed deletion retry. All 17 Node + 248 component tests and `pnpm build` passed. No production code changed. Backend was not rerun.
- Separate frontend defense-in-depth issue found during inspection: `App.createEntity` has no viewer-role early return, unlike `updateEntity`. The visible UI gates editing, and backend `create_entity` enforces `DIRECT_COMMIT_ROLES`, so this is not a demonstrated authorization bypass. A directly invoked create callback could still send a denied request. Reported without changing behavior or adding a test that assumes the missing guard exists.
- Verified this frontend round: 17 Node tests and 230 Vitest component tests passed; `pnpm build` passed. Added 10 isolated App cases covering denied editor/viewer actions, allowed co-owner creation, preservation of existing types after failure, successful retries, workspace loading recovery, access-load/save errors, and three notification-operation failures. No production code changed and no new production bug was identified. Backend results above are retained from the previous run, not rerun this round. Restricted Node discovery to the existing `*.test.mjs` files because bare `node --test` also discovered `src/test/setup.ts` and attempted to execute Vitest setup outside Vitest. jsdom emitted three non-failing `HTMLFormElement.requestSubmit` warnings; real-browser form behavior still requires browser-level verification.
- Backend `pytest.ini` sets `addopts = -q`; passing `-q` again on the command line stacks to `-qq`, which suppresses pytest's final "`N passed`" summary line (but not per-test dots or `-r` report lines). Omit the extra `-q` if you want that line to print.
- **Run tests one at a time.** The suite shares one file-based SQLite database (`tests/test.db`) reset per-test by an autouse fixture; running two `pytest` invocations concurrently (e.g., a background full-suite run plus a foreground diagnostic run) corrupts it — symptoms are spurious "Email is already registered" / "Could not validate credentials" failures with no code-level cause. Delete `tests/test.db` and rerun clean if this happens.
- Two backend unit tests (`test_ai_assistant_services.py`, AI retrieval cases) previously depended implicitly on an `autouse` provider stub defined only in `tests/integration/conftest.py`. After splitting tests into `unit/` and `integration/`, that stub was no longer in scope, so the unit tests attempted a real connection to a local Ollama instance. Fixed by declaring `fake_embedding_provider` as an explicit fixture in the unit test file.
- New test files added this pass: `tests/unit/test_entity_model_properties.py`, `tests/unit/test_security.py`, `tests/integration/test_world_context.py`, `tests/integration/test_proposal_edge_cases.py`, `tests/integration/test_db_schema_migrations.py`; substantial additions to `tests/unit/test_world_version_rules.py`, `tests/unit/test_ai_assistant_services.py`, `tests/unit/test_proposal_merge.py`, and most files under `tests/integration/`.
- Frontend: `pnpm test` now runs both suites (`test:unit` for the pure-logic `node --test` suite, then `test:components` for the new Vitest one); `pnpm test:components:watch` runs Vitest in watch mode. New devDependencies: `vitest`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`.
- `App.tsx` was refactored minimally to make it testable: `App` is now exported (it was a bare unexported function used only for its side effect), and the module-level `createRoot(...).render(<App />)` bootstrap call is now guarded behind `document.getElementById("root")` being present. Behavior is unchanged in production (`index.html` always has `#root`); in tests (jsdom's default empty document), the guard just skips the real DOM mount so `App` can be imported and rendered directly.
- jsdom's HTML5 form validation is real enough to matter in tests: a `<button type="submit">` click inside a `<form>` with an empty-but-`required` field silently does not fire `onSubmit` (matching real browsers) — one `WorldWorkspace.component.test.tsx` proposal-edit test failed for exactly this reason until its fixture's `proposed_snapshot` included the required `name` field.
- A test-helper bug, not a component bug: `WorldWorkspace.component.test.tsx`'s `renderWorkspace()` originally returned the *default* mock callbacks object rather than the merged props actually passed to the component, so a test that did `renderWorkspace({ onCreateEntityType: vi.fn()... })` and then asserted against the destructured return value was asserting on a mock that was never wired to the component. Fixed by having the helper build one `props` object, pass it to `render`, and return that same object.
