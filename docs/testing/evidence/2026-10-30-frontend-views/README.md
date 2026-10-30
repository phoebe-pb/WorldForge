# Final frontend execution and source coverage

The native Vitest/V8 run records **655 passed tests in 43 files**, with no failures or skipped tests: **145 frontend unit/request-contract tests and 510 component tests**.

| Measure | Result | Executed / instrumented |
| --- | ---: | ---: |
| Lines | **90.89%** | 3433 / 3777 |
| Branches | **76.23%** | 3067 / 4023 |
| Functions | **85.89%** | 1163 / 1354 |
| Statements | **87.33%** | 4097 / 4691 |

All eight `src/api/` files have 100% lines/functions/statements; their aggregate branches are 98.48%. No file with executable lines has 0% line coverage. There are 54 reported source files, of which 52 contain executable lines. Denominators, production code, exclusions and thresholds were not changed.

## Behaviour evidence

- App: canonical/proposal/Viewer mutation rules; world creation, error recovery and numeric form values; guide permissions and destinations; notification deep links; graph navigation; cover cache reuse/revocation; avatar failure; local password reset.
- WorldWorkspace: description ownership and failed-save retention; direct versus Editor-proposal rollback and cancellation; entity/graph duplication and removal; relationship optimistic-write recovery; activity-to-object history and deletion guidance; nested conflict values kept separate from approval.
- Notifications: linked notification channels, direct row review, rejection and detail dismissal.
- UserProfile: photo type/size validation, cancellation, failure retention, profile/password dialog dismissal, member-date fallbacks and activity text.
- WorldManagement: pagination boundaries, sorting reset and co-owner access management without owner-only deletion controls.

Graph renderers and App child pages have independent component tests. Some parent-controller tests expose child callback boundaries with lightweight view harnesses, while asserting the actual parent requests and state outcomes. Component APIs/network responses are controlled; these results do not establish live-backend E2E acceptance. Branch coverage remains partial and is not described as full acceptance.

## Native evidence and report pages

[Test results](frontend.json) · [Captured output](frontend.log) · [Coverage summary](coverage-summary.json) · [Detailed V8 data](coverage-final.json) · [Source hashes](source-checkpoint.json) · [Provenance](run-summary.json) · [Google Doc text](google-doc-frontend-coverage.txt).

Native HTML is generated locally under `frontend/coverage/report-2026-10-30-views/`. Figure 3a uses `index.html`, Figure 3b `src/views/index.html`, and Figure 3c `src/api/index.html`. Take screenshots directly from these original pages. No generated summary image is labelled as a screenshot.

The earlier [API checkpoint](../2026-10-30-frontend-coverage/README.md) and historical backend/E2E reports are separate records. The dated source checkpoint identifies this execution before test changes are committed; no post-commit execution or remote CI success is invented. Exploratory test-authoring selector corrections are not product bug fixes and are not included as passing complete runs.

## Reproduce

From `frontend/`, after installing dependencies, use fresh output paths to preserve the archived reports:

```powershell
pnpm exec vitest run --coverage --pool=threads --maxWorkers=2 --coverage.reportsDirectory=coverage/final-review --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=default --reporter=json --outputFile.json=coverage/final-review-tests.json
```

Open `frontend/coverage/final-review/index.html` for the native report. The recorded execution used the same options with dated paths and the bundled Node runtime. Full backend and 35-case E2E evidence remain separately dated; no new combined full-regression result is claimed here.
