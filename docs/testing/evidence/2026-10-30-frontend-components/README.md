# Frontend component execution and source coverage

**730 tests pass across 45 files; zero failures and skips.** Categories: 161 unit/request-contract and 569 component tests.

Frontend Coverage

All 730 frontend tests pass across 45 files. Coverage reaches 94.46% of lines, 82.57% of branches, 91.87% of statements and 91.21% of functions (Figure 3a).

All 31 executable files in the shared-component, AI-assistant and knowledge-graph directories achieve at least 80% in each of the four coverage measures. Tests verify permissions, invitation roles, version comparisons, image cropping, keyboard navigation, graph selection and zoom, AI streaming, cancellation, draft review and failure recovery. These checks support regression confidence by asserting visible outcomes and requests, including that failed or cancelled operations do not display successful results.

All eight src/api/ files achieve 100% line, statement and function coverage; their combined branch coverage is 98.48% (Figure 3c). These are source-coverage measurements. They complement the 35 passing Chromium workflows mapped across 40 user stories, and do not imply that every acceptance criterion, live AI response or production environment has been tested.



## Per-file component results

The green criterion is the report's existing 80% threshold in each measure. Empty re-export files with 0/0 executable lines are not uncovered implementations. Coverage denominators, exclusions and thresholds retain their original configuration.

| File | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| ai-assistant/AssistantPanel.tsx | 92.18% | 82.97% | 95.89% | 99.39% |
| ai-assistant/ImageAssistantPanel.tsx | 94.07% | 86.00% | 97.56% | 99.40% |
| ai-assistant/WorldAssistantPanel.tsx | 87.50% | 80.00% | 100.00% | 85.71% |
| ai-assistant/api.ts | 98.57% | 97.61% | 100.00% | 100.00% |
| ai-assistant/imageApi.ts | 96.25% | 93.75% | 100.00% | 100.00% |
| components/AccessModal.tsx | 92.18% | 95.89% | 87.50% | 92.30% |
| components/AppTopBar.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/AuthPanel.tsx | 90.00% | 96.66% | 87.50% | 88.88% |
| components/ComingSoon.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/ConfirmDialog.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/EntityDetailCard.tsx | 95.23% | 92.13% | 97.29% | 100.00% |
| components/EntityEditModal.tsx | 94.44% | 92.00% | 92.30% | 94.11% |
| components/ForumPanel.tsx | 94.15% | 85.10% | 94.87% | 95.45% |
| components/ImageCropModal.tsx | 96.06% | 95.00% | 100.00% | 100.00% |
| components/InlineTextDiff.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/RegistrationPrompt.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/RelationshipLabelField.tsx | 95.23% | 100.00% | 88.88% | 94.73% |
| components/Sidebar.tsx | 94.80% | 95.23% | 93.54% | 96.77% |
| components/UserAvatar.tsx | 96.29% | 96.77% | 100.00% | 100.00% |
| components/UserSearchCombobox.tsx | 91.78% | 84.09% | 94.73% | 91.93% |
| components/WorkspaceToast.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/WorldCover.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/WorldCoverSettings.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/WorldForgeGuide.tsx | 96.87% | 84.21% | 100.00% | 100.00% |
| components/knowledge-graph/GraphCanvas.tsx | 96.01% | 90.28% | 95.00% | 97.56% |
| components/knowledge-graph/KnowledgeGraphPanel.tsx | 90.50% | 81.87% | 90.16% | 91.19% |
| components/knowledge-graph/RelationshipThumbnail.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/knowledge-graph/adaptiveLayout.ts | 100.00% | 85.18% | 100.00% | 100.00% |
| components/knowledge-graph/entityTypeColors.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| components/knowledge-graph/graphLayoutStore.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| components/knowledge-graph/relationshipVisuals.ts | 100.00% | 100.00% | 100.00% | 100.00% |

## Native evidence

- [Full Vitest results](frontend.json), [console output](frontend.log), [summary](run-summary.json).
- [Retained diagnostic run](attempts/forks-default-timeout.json): the initial default-fork run reported test timeouts and a missing-candidate assertion. The final run uses two threads and a 15-second test deadline; assertions and coverage thresholds are unchanged. This diagnostic output is not a product-defect checkpoint or part of the final passing count.
- [Native HTML overview](native-report/index.html), [components](native-report/src/components/index.html), [AI assistant](native-report/src/ai-assistant/index.html), [graph](native-report/src/components/knowledge-graph/index.html).
- [Raw V8 coverage](coverage-final.json), [coverage summary](coverage-summary.json), [source hashes](source-checkpoint.json).
- [Google Doc text](google-doc-frontend-coverage.txt).

The HTML pages are the native generated report; no screenshots are recreated. GitHub's file viewer shows HTML source; download the report directory to open it locally. Requests, canvas rendering, image processing and AI providers use controlled substitutes as described in the test files. These tests assert application behaviour, not browser rendering fidelity or live-model quality. The separate Playwright suite supplies browser integration evidence.

## Reproduction

From frontend, install locked dependencies with `pnpm install --frozen-lockfile`, then run:

```powershell
pnpm exec vitest run --pool=threads --maxWorkers=2 --testTimeout=15000 --coverage --coverage.reportOnFailure --coverage.reportsDirectory=coverage/report-2026-10-30-components --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=default --reporter=json --outputFile.json=../docs/testing/evidence/2026-10-30-frontend-components/frontend.json
```

Backend and E2E evidence retain their original execution dates and are not included in this frontend test count.
