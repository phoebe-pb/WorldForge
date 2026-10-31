# Testing evidence

| Suite | Execution date | Recorded results | Reports and commands |
| --- | --- | --- | --- |
| Backend | 30 October 2026 | 996 passed; 98.77% statements | [Backend](backend/README.md) |
| Frontend | 30 October 2026 | 795 passed; 96.29% lines, 87.24% branches, 94.03% statements, 92.90% functions | [Frontend](frontend/README.md) |
| Chromium E2E | 27 October 2026 | 35 passed; selected workflows cover 40/40 stories | [E2E](e2e/README.md) |
| Focused defect comparison and frontend execution | 30 October 2026 | Before: 39 passed/13 failed; after: 52 passed; frontend: 795 passed | [Execution records](terminal-reruns/README.md) |

[Defect evidence](../2026-10-13-ai/README.md) · [Requirements and test mapping](../traceability.json)

These suites were executed separately. The 52 focused cases overlap the backend suite. E2E story coverage represents selected passing workflows, not complete AC or source-code coverage. Native coverage HTML can be downloaded and opened locally with its accompanying assets.
