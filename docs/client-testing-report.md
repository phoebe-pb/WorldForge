# WorldForge — first client deployment testing report

**Prepared:** 17 September 2026 (pre-deployment baseline)
**Acceptance source:** [Client Demo Report — user story complete](https://docs.google.com/document/d/15UONvqzecm5obwQStX_h_32RkHc0gOIQ/edit)
**Evidence register:** [226 acceptance criteria](acceptance-criteria-register.csv)
**Code under review:** `codex/testing-main`; record the immutable commit SHA and CI run URL in the deployment copy.
**Sign-off:** Pending client demonstration and deployment-environment checks.

## 1. What the client can conclude now

The common paths for signing in, creating a world, accepting or declining an invitation, approving Editor access, reviewing and merging a proposal, creating a relationship that refreshes graph data, and posting/replying in a forum worked in a real Chromium browser against a local frontend, backend and disposable SQLite database. The backend and frontend automated suites also passed in their recorded runs. This is useful prototype evidence, but it is **not yet client acceptance**: the target infrastructure has not been selected or tested, the AI-provider flow has not run, and many acceptance criteria have no criterion-level test trace.

The source Google Doc is a **requirements and status register**, not an executed testing report. Its “Passed” entries are project status claims; this report records what was run and what is still unknown. The client should confirm the stories to be demonstrated, expected behavior, target environment and acceptable performance before sign-off.

## 2. Test plan and decision rules

| Item | Plan for the first deployment |
|---|---|
| Objective | Show that agreed user stories meet their acceptance criteria in the client's environment, identify gaps, and collect decisions for the next stage. |
| Scope | Agreed stories from the source Google Doc; critical account, world, access, relationship, proposal, AI and forum paths; deployment startup, migrations and integration; functional and agreed non-functional checks. |
| Levels | Backend unit and API integration (pytest), frontend logic and component (Node/Vitest), real-browser acceptance (Playwright), bounded read-only latency checks, and witnessed client-environment checks. |
| Test data | Unique generated accounts/worlds and a disposable local SQLite database for automation. Use client-approved test accounts and non-sensitive data for the deployment. |
| Entry criteria | Exact commit and deployment target identified; agreed demo stories and roles; test accounts; backup/rollback owner; browser and database versions; client-approved latency/error targets. |
| Exit criteria | Each agreed criterion has an observed actual result and evidence; failures and partial results are assigned an owner and next action; client feedback and acceptance decision are recorded. A CI green result alone is insufficient. |
| Result vocabulary | **Pass** = observed result meets the stated criterion in the stated environment; **Fail** = observed mismatch; **Blocked** = could not execute; **Not run** = no execution; **Partial** = only some conditions/roles asserted. |
| Evidence | CI run URL and artifacts, test XML/coverage, Playwright report/trace, performance JSON, deployment logs, screenshots or recording timestamps, client feedback in GitHub. Avoid publishing credentials or private client data. |

The team executes and records tests; the client and stakeholders validate expected behavior and priorities. Rerun the agreed live cases on the exact deployed commit, record the meeting, and preserve client correspondence and feedback on GitHub as required by the assessment.

## 3. Acceptance scope and traceability

The supplied document contains **52 stories and 226 criteria**. Its own status distribution is 174 “Passed”, 29 “Met partial criteria”, 3 “Code in progress”, and 20 “Not started”; 23 of 52 stories have all criteria marked Passed there. These are **not test pass rates**. The [criterion register](acceptance-criteria-register.csv) preserves each criterion's text and source status, and marks whether the current browser suite gives full, partial or no mapped evidence. The mapping is conservative: **12/226 (5.3%)** have a complete browser assertion for their stated condition, **9/226 (4.0%)** have partial browser evidence, and **205/226 (90.7%)** have no criterion-specific browser link. This is *browser criterion traceability*, not overall functional coverage: many unmapped criteria may have backend/component tests, but their exact criterion-to-test links have not been audited.

| Epic | Criteria | Source Passed / Partial / In progress / Not started | Browser evidence | Client concern |
|---|---:|---|---|---|
| E1 Account | 15 | 14 / 1 / 0 / 0 | Login/logout path | Invalid credentials, protected action after logout, account privacy |
| E2 Worlds | 20 | 15 / 4 / 0 / 1 | World creation | Access-mode choices, image and deletion behavior |
| E3 Entities | 35 | 30 / 2 / 0 / 3 | No dedicated browser case | Type/entity CRUD, resources and world isolation |
| E4 Relationships | 22 | 21 / 1 / 0 / 0 | Create edge and refresh graph data | Arrowheads, reciprocal layout and graph interaction |
| E5 Search | 13 | 6 / 4 / 0 / 3 | No dedicated browser case | Search accuracy and filters |
| E6 Access | 40 | 30 / 8 / 2 / 0 | Invitation and Editor approval | Negative roles, rejected/duplicate requests |
| E7 Versions/proposals | 32 | 25 / 2 / 1 / 4 | Proposal review and merge | Conflict resolution, rejection and restore |
| E8 AI | 21 | 15 / 2 / 0 / 4 | Provider test skipped | Real provider, draft adoption, image generation |
| E9 Forum | 17 | 7 / 5 / 0 / 5 | Owner post/reply | Viewer/Guest cases, contributor restriction |
| E10 Dashboard | 11 | 11 / 0 / 0 / 0 | No dedicated browser case | Notification delivery and navigation |
| **Total** | **226** | **174 / 29 / 3 / 20** | **12 full, 9 partial, 205 unmapped** | **Client acceptance pending** |

The open E8-02 image-generation and E9-04 restricted-forum criteria are marked Not started in the source. New tests cannot turn missing functionality into a pass; agree whether these are in the first deployment scope. Older `docs/user_story/epics/` files use a different numbering/scope and are not the source of the IDs here.

### Which test layers touch each story area

This inventory shows **test presence**, not how many criteria pass. Backend integration files are under `backend/tests/integration/`; frontend component files are under `frontend/src/`. See the source files and CI results for the individual assertions.

| Story area | Backend API/integration evidence | Frontend logic/component evidence | Real-browser evidence |
|---|---|---|---|
| E1 Account | `test_auth.py`, `test_auth_edge_cases.py` | `AuthPanel.component.test.tsx`, `App.component.test.tsx` | Sign-in/out |
| E2 Worlds | `test_worlds_permissions.py`, `test_world_access.py` | `WorldManagement.component.test.tsx`, `Sidebar.component.test.tsx` | Create world |
| E3 Entities | `test_entities.py`, `test_entities_edge_cases.py`, `test_entity_type_management.py`, `test_entity_resources.py` | `WorldWorkspace.component.test.tsx`, `EntityDetailCard.component.test.tsx` | Entities seeded for graph/proposal flows; no browser entity CRUD case |
| E4 Relationships | `test_relationships.py`, `test_knowledge_graph.py` | `KnowledgeGraphPanel.component.test.tsx`, relationship utility tests | Create relation and refresh graph data |
| E5 Search | Search assertions in auth/entity/world suites; no dedicated criterion map | `WorldManagement.component.test.tsx`, `UserSearchCombobox.component.test.tsx` | None |
| E6 Access | `test_world_access.py`, `test_editor_requests.py`, `test_worlds_permissions.py` | `AccessModal.component.test.tsx`, `Notifications.component.test.tsx` | Invite/accept/decline; Editor request/approval |
| E7 Proposals/versions | `test_entity_proposals.py`, `test_relationship_proposals.py`, `test_world_versions.py` | `WorldWorkspace.component.test.tsx` | Owner reviews and merges seeded Editor proposal |
| E8 AI | `test_ai.py`, `test_ai_assistant.py` | `AssistantPanel.component.test.tsx`, AI API logic tests | Provider case skipped |
| E9 Forum | `test_forums.py` | `ForumPanel.component.test.tsx` | Owner thread and reply |
| E10 Dashboard/notifications | `test_notifications.py` | `Dashboard.component.test.tsx`, `Notifications.component.test.tsx` | Notification UI touched during access flows; no dedicated E10 acceptance case |

## 4. Functional execution and observed results

All automated runs below used local development/test environments. The backend's 592-test full suite and 96% coverage were recorded in [the technical results](test-results.md) on **16 September**; the 17 September work reran only the 125 backend unit tests. The 265 frontend tests and five Chromium browser cases were run on 17 September. Rerun the complete matrix on the final submission/deployment commit; attach its CI URL and artifacts before presenting these counts as final.

| Test layer | Actual result | What it demonstrates | Limit |
|---|---|---|---|
| Backend unit + API integration | 592/592 passed (125 unit + 467 integration), recorded 16 Sep | Service rules, API permissions, persistence with seeded SQLite | Not the client database or deployed stack; full suite not rerun on this report's latest commit |
| Frontend pure logic | 17/17 passed, 17 Sep | Five explicitly tested TS modules | Does not measure the whole frontend |
| Frontend components | 248/248 passed, 17 Sep | 20 TSX test files under jsdom | Child mocks limit cross-component claims |
| Build | Passed, 17 Sep | TypeScript and production bundle | Does not prove deployability |
| Playwright Chromium | 6/6 passed, 17 Sep | Frontend/backend joined through an actual browser | Local SQLite only; setup uses API calls, user actions and assertions use the browser |
| Playwright AI | 0 executed, 1 skipped | No real provider configured | Draft generation/adoption remains unverified end to end |
| Playwright Firefox | Not verified locally | CI is configured to run it | Inspect actual CI result before claiming browser compatibility |

### User-story acceptance examples

The rows are limited to the observed steps. A **Pass for steps** does not imply every criterion in the story passed. Exact IDs and source wording are in the CSV.

| Story / criterion | Steps and test data | Expected result | Actual result | Status / evidence |
|---|---|---|---|---|
| E1-02, E2-01 / AC-E2-01-01/02 | Register unique owner by API; sign in using browser; create named world with description; log out and reload | Owner can see a persistent created world; logged-out UI returns to login | World API listed the name, description and owner role; login screen remained after reload | Pass for asserted conditions, Chromium `frontend/e2e/client-milestone.spec.ts` test 1; E1 session-protection criterion remains partial |
| E6-06/07 / AC-E6-06-02/03/04, AC-E6-07-02/03 | Create private world with two invitees; accept in one browser; decline in another; check API access | Pending invite gives no membership; acceptance grants invited role; decline grants no access | Before acceptance denied; accepted invitee became co-owner and saw world; declined invitee remained denied | Pass for asserted conditions, browser test 2 |
| E6-04/05 / AC-E6-04-01, AC-E6-05-01/02 | Viewer opens Public Editable world and requests Editor; Owner opens requests and approves | Viewer remains Viewer pending decision, then becomes Editor | API reported Viewer before, Editor after; Owner saw requester and approved | Pass for asserted conditions, browser test 3 |
| E4-01/04 / AC-E4-01-03; partial AC-E4-04-01 | Seed two same-world entities; create labelled directed relation in full graph UI | New edge is saved and graph refreshes | Success message shown; graph API contained new label | Pass for saved edge, partial for graph rendering details, browser test 4 |
| E9-02/03 / partial AC-E9-02-01, AC-E9-03-01 | Owner opens world forum, creates discussion and posts reply | Thread and reply visible | Both appeared in browser | Pass for Owner path/reply, partial for all-role posting, browser test 5 |
| E7-02/03 / partial AC-E7-02-04, AC-E7-03-01/02 | Seed Editor proposal; Owner opens Pull Request, inspects author/changes and approves | Canonical content remains unchanged pending review, then accepted content is saved | Original summary remained before decision; detail showed author and changes; approval updated canonical summary | Pass for observed merge, partial for full criterion details, browser test 6 |
| E8-01/03/05 | Generate draft, inspect canonical entity, edit and adopt | Canonical data unchanged until adoption; reviewed draft becomes saved version | No actual run | Not run; opt-in browser test 7 needs provider |

Backend and component tests cover many more code paths, including permissions, proposal/version logic, AI route handling and error states. They are not assigned individual Google Doc criterion pass labels until the test-to-criterion mapping is audited. This prevents a code-coverage percentage from being misreported as a story-acceptance percentage.

## 5. Coverage and pass rate: different measurements

| Measure | Result and denominator | Correct interpretation |
|---|---|---|
| Backend statement coverage | **96%**, 3,285 executable statements, 146 missed, full 592-test run on 16 Sep | Percentage of instrumented Python statements executed, **not 96% tests passed** |
| Backend pass rate | **592/592 = 100%** in that recorded run | All collected backend test items passed; does not cover every client criterion |
| Frontend component statement coverage | **71.79%**, 1,652/2,301 instrumented TSX statements on 17 Sep | Vitest scope is `src/**/*.tsx`; branches 62.85%, functions 70.60%, lines 74.68% |
| Frontend pure-logic coverage | **99.60% lines** of five separately tested modules | Separate Node measurement; cannot combine with 71.79% into a frontend-wide number |
| Frontend pass rate | **265/265 = 100%** (17 logic + 248 component) | Different denominator from statement coverage |
| Browser pass rate | **6/6 executed = 100%** Chromium; 1 AI case skipped | Only the selected local flows; skipped case excluded |
| Browser criterion mapping | **12 full + 9 partial / 226** | Evidence reach across source criteria; not an overall acceptance pass rate |

The TSX `GraphCanvas.tsx` wrapper is 0% in jsdom coverage; the real-browser graph flow covers creation/data refresh but does not yet assert the complete visual rendering criterion. CI saves coverage files and machine-readable test results for future runs. Its provisional regression floors are 90% backend statements and, for TSX only, 65% statements, 55% branches, 65% functions and 70% lines. These engineering gates are separate from client acceptance criteria.

## 6. Non-functional and deployment evidence

| Check | Method and environment | Observed result | Decision |
|---|---|---|---|
| Health responsiveness | 50 local GET `/api/health`, concurrency 5, disposable backend/SQLite, 17 Sep | [50 HTTP 200, 0 errors, p95 301.99 ms](evidence/local-performance-health-2026-09-17.json) | Pass against **provisional local** 1,000 ms p95 / 1% error gate only |
| Authenticated world-list responsiveness | 50 local GET `/api/worlds`, concurrency 5, fresh test account with an empty world list, 17 Sep | [50 HTTP 200, 0 errors, p95 117.58 ms](evidence/local-performance-worlds-2026-09-17.json) | Pass against same provisional gate; empty data is not representative client load |
| Browser compatibility | Chromium local pass; Firefox configured in CI | Firefox actual result not yet inspected | Not verified |
| Availability/recovery | Restart/recovery drill not performed | No result | Not run |
| Client deployment and migration | Target not yet chosen; no customer database/config/integration run | No result | Not run |

The two JSON outputs (`performance-health.json`, `performance-worlds.json`) are generated by the bounded script and uploaded from CI. Local latency is machine- and data-dependent. Before a client-environment performance claim, agree on dataset size, concurrent users, endpoint mix, p95 target, error budget and test window. Security permission checks are functional tests, not a substitute for non-functional performance, availability or compatibility evidence.

## 7. Release and demo checklist

1. Confirm with the client the exact stories/criteria, roles, stakeholder attendance, platform, database, browser support and integrations; define performance targets. Use calendar dates, not teaching-week numbers.
2. Freeze a commit. Attach the successful CI run URL, backend XML/coverage, frontend JSON/HTML coverage, Playwright JUnit/HTML/trace, and two performance JSON files. CI runs on pull requests and pushes to `codex/**` or `main`; a successful `main` push also produces a **downloadable deployment bundle**, not an automatic deployment.
3. Rehearse the same user actions and tests on the deployment target. Record frontend/backend versions, redacted configuration, database migration and schema version, startup/health, external integration, browser versions and rollback test. Keep test credentials out of published artifacts.
4. For each agreed criterion, fill the [deployment execution sheet](client-testing-report-template.md) with steps, expected, actual, Pass/Fail/Blocked and recording timestamp or screenshot. Record client questions, changes and sign-off decision. Upload the meeting recording and retain correspondence/feedback on GitHub.

**Current recommendation:** suitable as a locally tested prototype baseline for a witnessed demo, conditional on the selected stories and environment checks. Do not present it as customer-environment acceptance or as completion of all 226 criteria.
