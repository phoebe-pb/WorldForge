# Archive — versions and dates

Historical documents and reports are indexed below. Current requirements are in [user stories](../user_story/) and current test results are in [Test Demonstrate](../testing/README.md).

**Archive date:** 2026-10-13. **Document version:** the last Git commit that changed the original file, before relocation. Document dates below are Git author dates, not inferred creation dates. Report dates identify the recorded execution/generation; their source revision may have been committed later.

## Documents

| Snapshot month | Source last updated | Document | Source version |
| --- | --- | --- | --- |
| 2026-08 | 2026-08-27 | [Initial system architecture](initial-design/architecture.md) | [`cb5d479`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/cb5d479aa117869af3bf05399ed2efc32e9ac035/docs/architecture.md) |
| 2026-08 | 2026-08-27 | [Scope to feature plan](initial-design/scope-to-feature-plan.md) | [`cb5d479`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/cb5d479aa117869af3bf05399ed2efc32e9ac035/docs/scope-to-feature-plan.md) |
| 2026-09 | 2026-09-22 | [Latency improvement plan](development-notes/latency-fix-plan.md) | [`b1187f2`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/b1187f29507c516777a7e3ed35eb16e38d12e97c/docs/latency-fix-plan.md) |
| 2026-09 | 2026-09-23 | [Read latency investigation](development-notes/latency-investigation.md) | [`673b94f`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/673b94f00020a72a364d50076821fa0138039e47/docs/latency-investigation.md) |
| 2026-09 | 2026-09-28 | [Proposal versioning](initial-design/proposal_versioning.md) | [`e87c20d`](https://github.sydney.edu.au/COMP3888-TU10-03-PNR316/COMP3888_TU10_03_PNR316_P27/blob/e87c20d4b195d07024b5757968097c5420f4c518/backend/docs/proposal_versioning.md) |

Each document also carries its original path, exact source timestamp and archive date at the top.

## Reports and figures

| Snapshot month | Execution / generation date | Archived artifact | Source version (commit date) |
| --- | --- | --- | --- |
| 2026-09 | 2026-09-17 (dated filenames) | [Health measurements](performance/2026-09-17/local-performance-health-2026-09-17.json), [world-list measurements](performance/2026-09-17/local-performance-worlds-2026-09-17.json) | `ff9bd3d` (2026-09-17) |
| 2026-09 | 2026-09-18 | [Frontend native coverage](test-coverage/2026-09-18/frontend/index.html), [figure](test-coverage/2026-09-18/frontend-report.png) | `3a30f3a` (2026-09-18) |
| 2026-09 | 2026-09-18 | [Backend native coverage](test-coverage/2026-09-18/backend/index.html), [figure](test-coverage/2026-09-18/backend-coverage.png) | `ad72d5d` (2026-09-18) |
| 2026-09 | 2026-09-18 12:33:47 +10:00 (visible in figure) | [E2E execution figure](test-coverage/2026-09-18/e2e-execution.png) | `164f410` (2026-09-18) |
| 2026-09 | 2026-09-25 12:11:34.594 +10:00 (embedded Playwright report) | [E2E native HTML](test-coverage/2026-09-25/e2e/index.html) | `03bcfb2` (2026-09-30) |

The September 18 E2E figure and September 25 E2E HTML are different executions. The HTML was previously grouped under September 18 and is now stored under its actual execution date. Native HTML, JSON, XML and image contents are preserved.
