# Final testing evidence

This collection supports the final report. It groups separately recorded executions; the directory date is not a claim that every suite ran on the same day. Repository cleanup on 31 October 2026 did not rerun tests or change their outcomes.

| Evidence | Recorded outcome | Files and reproduction |
| --- | --- | --- |
| Backend, 30 October | 996 passed; 98.77% statements | [Backend](backend/README.md) |
| Frontend coverage, 30 October | 795 passed; 96.29% lines, 87.24% branches, 94.03% statements, 92.90% functions | [Frontend](frontend/README.md) |
| Chromium E2E, 27 October | 35 passed; selected workflows mapped to all 40 stories | [E2E](e2e/README.md) |
| Terminal re-executions, 30 October | Frontend 795 passed; focused before 39 passed/13 failed, after 52 passed | [Terminal runs](terminal-reruns/README.md) |

The [13 October defect evidence](../2026-10-13-ai/README.md) and [requirement/test mapping](../traceability.json) are retained separately. The focused 52 cases overlap backend totals. Browser cases and source-coverage runs are separate records, not one combined execution.

[Migration manifest](migration-manifest.json) records original locations and SHA-256 hashes. Raw logs, JSON, XML, HTML and Playwright shard archives retain their original bytes, dates and execution metadata, including paths that existed during execution. The readable E2E Markdown links were adjusted for the new directory depth; its original and updated hashes are recorded. Source hashes identify the original tested files, not a new cleanup execution.

Report drafts, copied Google Doc text, screenshots, image-composition scripts, intermediate runs and diagnostic attempts were removed. Native coverage HTML and its CSS/JS/icons are final reports and remain downloadable; GitHub's HTML viewer displays their source, so open a downloaded report locally. Fixed-commit links in the Google Doc remain valid in Git history; this cleanup changes the current tree, not history.
