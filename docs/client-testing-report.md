# First client deployment — testing evidence and gaps

**Report date:** 17 September 2026  
**Product:** WorldForge  
**Code baseline:** `codex/testing-main` after the client-story browser expansion; automated suite totals in `docs/test-results.md` were recorded on 16 September 2026. Record the final Git SHA when packaging the client submission.
**Acceptance source:** [Client Demo Report — user story complete](https://docs.google.com/document/d/15UONvqzecm5obwQStX_h_32RkHc0gOIQ/edit). The Google Doc is the source for story and acceptance-criterion IDs in this report. The older repository `docs/user_story/epics/` files use a different numbering/scope and must not be substituted without mapping.

## What the existing Google Doc is

The Google Doc is a **user-story and acceptance-status register**. It lists 52 stories and 226 acceptance criteria across E1–E10, each marked Passed, Met partial criteria, Code in progress, or Not started. It does not identify a test execution, environment, date, expected versus actual result, test runner, or evidence link for each criterion. Those statuses are therefore reported below as **document claims**, not as independently verified test results. A separate testing report is needed for the assessment's requested functional/non-functional results and coverage.

| Epic | Criteria | Marked Passed | Partial | In progress | Not started | Automated evidence present |
|---|---:|---:|---:|---:|---:|---|
| E1 Account and authentication | 15 | 14 | 1 | 0 | 0 | Backend auth/security; frontend auth; browser login |
| E2 World management | 20 | 15 | 4 | 0 | 1 | Backend worlds; frontend management; browser creation |
| E3 Entity types and entities | 35 | 30 | 2 | 0 | 3 | Backend entities/resources; frontend workspace/cards |
| E4 Relationships and graph | 22 | 21 | 1 | 0 | 0 | Backend relationships/graph; frontend graph; browser create/refresh |
| E5 Search and discovery | 13 | 6 | 4 | 0 | 3 | Search cases embedded in backend/frontend tests; no dedicated browser search flow |
| E6 Access and collaboration | 40 | 30 | 8 | 2 | 0 | Backend access; frontend access/notifications; browser invitation acceptance |
| E7 Versions and proposals | 32 | 25 | 2 | 1 | 4 | Backend proposal/version suites; frontend workspace review |
| E8 AI assistant | 21 | 15 | 2 | 0 | 4 | Backend and frontend AI tests; real-provider browser flow is opt-in and unrun |
| E9 Forum | 17 | 7 | 5 | 0 | 5 | Backend/forum component tests; browser owner thread/reply flow |
| E10 Dashboard and notifications | 11 | 11 | 0 | 0 | 0 | Backend notifications; frontend dashboard/notifications |
| **Total** | **226** | **174** | **29** | **3** | **20** | **Presence of tests does not establish criterion coverage** |

At story level, 23 of 52 stories have every criterion marked Passed in the Google Doc; 29 have at least one open or partial criterion. This is **status coverage**, not measured test coverage.

## Automated test results available now

| Layer | Run/result | Scope and limitation |
|---|---|---|
| Backend unit | 125 passed locally on 17 September | Domain/security/service functions; no running browser or deployed database |
| Backend API/integration | 467 passed in the 16 September repository report | FastAPI and seeded SQLite; this full layer was not rerun for this report |
| Frontend pure logic | 17 passed locally on 17 September | Five tested logic modules; not the whole frontend |
| Frontend components with coverage | 248 passed locally on 17 September | 20 TSX test files; child mocks limit cross-component conclusions. CI now saves HTML and JSON coverage artifacts |
| Frontend build | Passed locally on 17 September | TypeScript and production bundle generation |
| Browser end-to-end | 5 passed locally in Chromium on 17 September; 1 AI test skipped | Real frontend/backend on disposable SQLite: login/create/logout, accept/decline invitation, Editor request/approval, relationship/graph refresh, forum thread/reply. Ten of the 52 story IDs have at least one browser assertion; this does not mean ten complete stories are covered |
| AI browser end-to-end | Not run (opt-in) | Needs a configured real AI model/provider |
| Firefox browser end-to-end | Not verified locally | Firefox could not launch in the Windows sandbox; CI is configured to try Chromium and Firefox |
| Read-only performance | 50/50 HTTP 200, 0% errors; p95 465.43 ms on local `/api/health` | Five concurrent requests to a local test backend; provisional 1000 ms p95 gate. Not representative of client workload |

The 16 September coverage report records **96% backend statement coverage** (all 592 backend tests) and **99.60% line coverage of five separately tested frontend logic modules**. The frontend TSX component coverage was rerun locally on 17 September: **71.79% statements (1,652/2,301), 62.85% branches (1,293/2,057), 70.60% functions (502/711), and 74.68% lines (1,428/1,912)**. These are different measurement scopes and cannot be added or presented as one product-wide percentage. The frontend report identifies `GraphCanvas.tsx` as untested at component level, and parent/child synchronization as a remaining integration gap. The browser suite does not produce source-code coverage; its coverage is described by asserted user flows above.

## Acceptance-criterion evidence from the new browser suite

The table names only the behavior actually asserted. It does not mark an entire story Passed merely because one path succeeds.

| Google Doc criterion | Browser assertion | Result | Remaining acceptance work |
|---|---|---|---|
| AC-E1-02-01/03; partial E1-02-04 | Registered user logs in, logs out and remains on the login screen after reload | Pass for asserted steps, Chromium | Invalid credentials and an explicit protected action after logout still need browser evidence |
| AC-E2-01-01/02 | User creates a named world; API confirms Owner role and stored description | Pass, Chromium | Required-name rejection, access mode and cover-image criteria need separate evidence |
| AC-E6-06-02/03/04 and AC-E6-07-01/02/03 | Invitee is denied membership before acceptance; UI shows invitation; accept grants `co_owner`; decline grants no access | Pass for asserted steps, Chromium | The test does not exercise Editor invitations or invitations addressed to another user |
| AC-E6-04-01 and AC-E6-05-01/02 | Viewer requests Editor access in Public Editable world; remains Viewer while pending; Owner approves; backend reports Editor | Pass, Chromium | Duplicate requests, disallowed modes, rejection, and non-owner review need separate browser evidence |
| AC-E4-01-01/03 (partial evidence); E4-04 rendering flow | Owner creates a labelled directed relationship between two seeded same-world entities in full graph; success state appears; graph API contains new edge | Pass for asserted steps, Chromium | This does not prove arrowhead/label rendering, pan/zoom, reciprocal layout, or all graph interactions |
| AC-E9-02-01 (owner case) and AC-E9-03-01 | Owner creates a discussion and posts a reply in the real browser | Pass, Chromium | Viewer/Guest role cases and contributor-only visibility are not covered |
| AC-E8-01-01, E8-03-01/02 and E8-05-01 | Real-provider test checks no canonical change before adoption and the reviewed summary after adoption | Not run | Provider setup and live run required; image generation E8-02 is not covered |

## Priority gaps to close

1. **Traceability:** The existing 592 backend and 265 frontend tests are grouped by code area, not by the Google Doc's 226 AC IDs. A precise AC-level automated coverage percentage cannot honestly be calculated from the current test names/report. Add AC IDs to focused test cases or a maintained mapping table, then verify each claimed link.
2. **Browser acceptance:** The new suite covers the common login, invitation, Editor request, graph, and owner forum flows. Next priorities are explicit post-logout protected actions, negative role/mode cases, proposal review and conflict resolution, Guest/Viewer forum access, and graph interactions. These are high-value client-visible workflows currently proved mainly below browser level.
3. **AI and client environment:** Run the opt-in AI draft/adoption test with a configured model. Record database migration, infrastructure integration, browser versions and actual client-environment results separately. No client-environment pass is claimed here.
4. **Non-functional criteria:** Obtain client-approved response-time/error targets and representative data size. The existing health-endpoint check measures only local service responsiveness. Add an authenticated read workload and browser compatibility evidence before claiming broader performance or compatibility coverage.
5. **Open product criteria:** In particular, all four E8-02 image-generation ACs and all four E9-04 restricted-forum ACs are marked Not started; test additions cannot turn unimplemented behavior into a pass. The report should list these as scope gaps for client discussion.

## For the client deployment session

Use `docs/client-testing-report-template.md` to record each agreed story's criterion, steps, expected and actual result, Pass/Fail/Blocked status, and screenshot or recording timestamp. Attach the CI run URL and logs for the exact deployment commit. The figures above are a pre-deployment baseline, not a sign-off from the client.
