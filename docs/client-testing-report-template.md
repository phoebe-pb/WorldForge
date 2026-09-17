# WorldForge — client deployment execution sheet

Complete this during the witnessed deployment. Use the exact criterion wording and IDs from [the acceptance register](acceptance-criteria-register.csv); add one row per **agreed criterion**, including negative cases. Keep the completed sheet, CI URL and meeting recording together.

## Run identification

| Field | Observed value |
|---|---|
| Date/time and timezone | TBD |
| Client/test environment and URL | TBD |
| Exact Git commit SHA and CI run URL | TBD |
| Database engine/version, migration/schema revision | TBD |
| Browser/device versions | TBD |
| Testers and client witnesses | TBD |
| Agreed stories and criteria | TBD |
| Data volume and test accounts (no secrets) | TBD |
| Recording file and timestamps | TBD |

## User-story acceptance results

| Story ID | Criterion ID and exact requirement | Steps / data | Expected result | Actual result | Pass / Fail / Partial / Blocked / Not run | Evidence (CI, screenshot, recording time) |
|---|---|---|---|---|---|---|
| US-E1-02 | AC-E1-02-01 — copy wording from register | Sign in as agreed test user | TBD | TBD | Not run | TBD |
| US-E2-01 | AC-E2-01-01 — copy wording from register | Create named world | TBD | TBD | Not run | TBD |
| US-E6-06/07 | Select agreed invitation criteria | Invite, accept, decline with separate accounts | TBD | TBD | Not run | TBD |
| US-E4-01/04 | Select agreed relationship/graph criteria | Create directed edge and inspect graph | TBD | TBD | Not run | TBD |
| US-E8-01/03/05 | Select agreed AI criteria | Generate, review, adopt or reject draft | TBD | TBD | Not run | TBD |

## Non-functional results

Agree targets with the client before grading a result. The local CI limits are only provisional.

| Measure | Client-agreed target and data size | Method/environment | Observed result | Status | Evidence |
|---|---|---|---|---|---|
| Authenticated read p95/error rate | TBD | Bounded read-only workload | TBD | Not run | TBD |
| Browser compatibility | TBD | Repeat agreed critical flows in named browsers | TBD | Not run | TBD |
| Availability/recovery | TBD | Agreed restart/recovery drill | TBD | Not run | TBD |

## Deployment and integration

| Check | Expected | Actual | Status | Evidence |
|---|---|---|---|---|
| Frontend/backend startup and health | Reachable and healthy | TBD | Not run | TBD |
| Database migration and retained data | Target schema and existing data intact | TBD | Not run | TBD |
| Client infrastructure and external tools | Client-defined behavior | TBD | Not run | TBD |
| Backup and rollback rehearsal | Recoverable service and data | TBD | Not run | TBD |

## Feedback and decision

| Feedback / requested change | Who raised it | Decision / priority | Owner | GitHub issue/link | Target date |
|---|---|---|---|---|---|
| TBD | TBD | TBD | TBD | TBD | TBD |

**Client acceptance decision:** TBD (accepted / accepted with changes / not accepted).
**Outstanding failures, blockers and retest owner/date:** TBD.
**Recording upload location:** TBD.
