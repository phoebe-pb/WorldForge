# Frontend App/views execution and source coverage

**795 tests pass across 45 files; zero failures and skips.** Categories: 163 unit/request-contract and 632 component tests.

Frontend Coverage

All 795 frontend tests pass across 45 files, with no failures or skips. Coverage reaches 96.29% of lines, 87.24% of branches, 94.03% of statements and 92.90% of functions (Figure 3a). Native execution and per-file measurements are retained in Appendix T (https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/frontend-component-coverage/docs/testing/evidence/2026-10-30-app-views/README.md).

All 52 frontend files containing executable lines achieve at least 80% in each of the four measures. App achieves 95.33% lines, 80.04% branches, 92.54% statements and 86.74% functions. All six views also meet the four-measure 80% criterion (Figure 3b). Tests verify registration validation, world search and roles, notification failure recovery, entity resources, relationship rollback and proposals, conflict review and failed-write retries. They assert visible state and persistence requests, including that failed operations retain reviewable data rather than appearing successful.

All eight src/api/ files achieve 100% line, statement and function coverage, with 98.48% combined branch coverage (Figure 3c). Source coverage complements the 35 passing Chromium workflows mapped across all 40 user stories (https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/52b94f541c219718bdb7dc983137cff7d328d56d/docs/testing/evidence/2026-10-27-e2e/story-coverage.md). These results support regression confidence in the demonstrated prototype scope, while leaving unexecuted combinations and production-specific behaviour for further evaluation. Mocked external AI responses do not establish live-provider quality or availability.



The source snapshot includes main `7b6cf789e98c578e6e21671eab47ad023f40453a` through merge `8833434ea0eade4b7702892a29fa59573904295e`. The merge completed without conflicts. Source hashes identify the exact tested working-tree files; no product-code or coverage-configuration changes were required.

## Per-file source results

The green criterion is the report's existing 80% threshold in each measure. Empty re-export files with 0/0 executable lines are not uncovered implementations. Coverage denominators, exclusions and thresholds retain their original configuration.

| File | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| App.tsx | 92.54% | 80.04% | 86.74% | 95.33% |
| ai-assistant/AssistantPanel.tsx | 92.18% | 82.97% | 95.89% | 99.39% |
| ai-assistant/ImageAssistantPanel.tsx | 94.07% | 86.00% | 97.56% | 99.40% |
| ai-assistant/WorldAssistantPanel.tsx | 87.50% | 80.00% | 100.00% | 85.71% |
| ai-assistant/api.ts | 98.57% | 97.61% | 100.00% | 100.00% |
| ai-assistant/imageApi.ts | 96.25% | 93.75% | 100.00% | 100.00% |
| api/client.ts | 100.00% | 97.50% | 100.00% | 100.00% |
| api/forums.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| api/objectVersions.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| api/profile.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| api/proposals.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| api/relationships.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| api/worldCovers.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| api/worldVersions.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| components/AccessModal.tsx | 92.18% | 95.89% | 87.50% | 92.30% |
| components/AppTopBar.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/AuthPanel.tsx | 90.00% | 96.66% | 87.50% | 88.88% |
| components/ComingSoon.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/ConfirmDialog.tsx | 100.00% | 100.00% | 100.00% | 100.00% |
| components/EntityDetailCard.tsx | 95.23% | 94.94% | 97.29% | 100.00% |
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
| navigation.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| utils/format.ts | 86.36% | 88.46% | 100.00% | 100.00% |
| utils/forms.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| utils/imageCrop.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| utils/imageResize.ts | 100.00% | 100.00% | 100.00% | 100.00% |
| utils/textDiff.ts | 100.00% | 92.30% | 100.00% | 100.00% |
| views/Dashboard.tsx | 95.83% | 92.59% | 100.00% | 100.00% |
| views/KnowledgeGraph.tsx | 100.00% | 85.71% | 100.00% | 100.00% |
| views/Notifications.tsx | 100.00% | 97.25% | 100.00% | 100.00% |
| views/UserProfile.tsx | 100.00% | 86.40% | 100.00% | 100.00% |
| views/WorldManagement.tsx | 100.00% | 89.87% | 100.00% | 100.00% |
| views/WorldWorkspace.tsx | 91.34% | 82.94% | 88.07% | 93.58% |

## Test readiness correction

The [first complete run](attempts/first-full/frontend.json) recorded 794 passes and one failed test. The AI panel test helper waited for the New draft button to exist, even though it is rendered while data is still loading. The corrected helper waits until that button is enabled before reading loaded results. This is a test precondition correction, not a product defect. [Original console output](attempts/first-full/frontend.log), [source hashes](attempts/first-full/source-checkpoint.json), [test changes against the merge base](attempts/first-full/test-source.patch) and [native coverage](attempts/first-full/coverage-summary.json) are retained separately. Final results above come from a complete fresh run, not an isolated retry combined with this diagnostic run.

## Native evidence

- [Full Vitest results](frontend.json), [console output](frontend.log), [summary](run-summary.json).

- [Native HTML overview](native-report/index.html), [App](native-report/src/index.html), [views](native-report/src/views/index.html), [components](native-report/src/components/index.html), [AI assistant](native-report/src/ai-assistant/index.html), [graph](native-report/src/components/knowledge-graph/index.html).
- [Raw V8 coverage](coverage-final.json), [coverage summary](coverage-summary.json), [source hashes](source-checkpoint.json).
- [Google Doc text](google-doc-frontend-coverage.txt).

The HTML pages are the native generated report; no screenshots are recreated. GitHub's file viewer shows HTML source; download the report directory to open it locally. Requests, canvas rendering, image processing and AI providers use controlled substitutes as described in the test files. These tests assert application behaviour, not browser rendering fidelity or live-model quality. The separate Playwright suite supplies browser integration evidence.

## Reproduction

From frontend, install locked dependencies with `pnpm install --frozen-lockfile`, then run:

```powershell
pnpm exec vitest run --pool=threads --maxWorkers=2 --testTimeout=15000 --coverage --coverage.reportOnFailure --coverage.reportsDirectory=coverage/report-2026-10-30-app-views --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=default --reporter=json --outputFile.json=../docs/testing/evidence/2026-10-30-app-views/frontend.json
```

Backend and E2E evidence retain their original execution dates and are not included in this frontend test count.
