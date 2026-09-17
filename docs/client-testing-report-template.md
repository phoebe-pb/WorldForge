# First client deployment: testing report

> Fill in actual results after the deployment. CI results are separate from client-environment results.

## Run information

| Field | Value |
|---|---|
| Date/time and timezone | TBD |
| Client/test environment and URL | TBD |
| Git commit SHA | TBD |
| Database engine/version and schema revision | TBD |
| Browser/device versions | TBD |
| Testers and client witnesses | TBD |
| Agreed user stories | TBD |

## Functional and acceptance tests

| Story ID (demo / epic) | Acceptance criterion | Test steps / data | Expected | Actual | Pass/Fail/Blocked | Evidence |
|---|---|---|---|---|---|---|
| US01 / US-E1-02 | Log in and log out | TBD | TBD | TBD | Not run | TBD |
| US02 / US-E2-01 | Create a world | TBD | TBD | TBD | Not run | TBD |
| US16 / US-E6-04, US-E6-09 | Invite and accept co-owner access | TBD | TBD | TBD | Not run | TBD |
| US10–US14 / US-E4-01–05 | Relationship and graph | TBD | TBD | TBD | Not run | TBD |
| US19–US21 / US-E8-01–04 | AI draft and reviewed adoption | TBD | TBD | TBD | Not run | TBD |

Add remaining agreed stories and negative/permission cases. Copy the actual acceptance criteria from `docs/user_story/epics/`; a successful click alone does not prove full acceptance.

## Non-functional tests

| Measure | Client-agreed target | Environment/data size | Method | Result | Status | Evidence |
|---|---|---|---|---|---|---|
| Read API p95 latency and error rate | TBD | TBD | `e2e/read_performance.py` | Not run | Not run | TBD |
| Browser compatibility | TBD | TBD | Repeat selected flows in agreed browsers | Not run | Not run | TBD |
| Availability/recovery | TBD | TBD | Restart and health check in agreed window | Not run | Not run | TBD |

## Deployment and integration checks

| Check | Expected | Actual | Status | Evidence |
|---|---|---|---|---|
| Frontend/backend start | Services accessible | TBD | Not run | TBD |
| Database migration | Target schema present; existing data retained | TBD | Not run | TBD |
| Client infrastructure/tool integration | Client-defined | TBD | Not run | TBD |

## Coverage and unresolved gaps

- Attach the automated unit/API/component results and code coverage from `docs/test-results.md`, with run date and commit SHA. Rerun them on the deployment commit.
- Attach the CI run link, Playwright report and failure traces.
- List untested stories, failures and planned resolutions. Code coverage percentages are not acceptance-criteria coverage.
