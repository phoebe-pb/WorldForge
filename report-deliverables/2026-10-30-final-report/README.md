# Final Google Doc text and real terminal figures

[Report text](<Report Sections - Concise.txt>) · [Figure paths](<Figure Paths and Screenshot Instructions.txt>)

The text uses the retained **996 backend**, **795 frontend** and **35 Chromium** passing results. These are separately recorded suites. Backend source coverage is **98.77%**; frontend coverage is **96.29% lines, 94.03% statements, 92.90% functions and 87.24% branches**. The backend function/class exceptions and frontend type/re-export 0/0 entries are explained in the body, without retaining the old low-coverage paragraphs.

## Images

- [Figure 1: current frontend terminal crop](figures/figure-1-frontend-terminal.png)
- [Figure 2: complete real before/after screenshots side by side](figures/figure-2-bug-fix-comparison.png)
- [Figure 2: full supplied screenshots side by side for linked supporting evidence](figures/figure-2-full-terminal-comparison.png)
- [Original frontend](original-screenshots/frontend.png), [original before](original-screenshots/before.png), [original after](original-screenshots/after.png)
- [Image hashes, crop rectangles and matched native executions](screenshot-provenance.json)

The originals were supplied by the user. Composition only crops/scales/pastes those actual screenshot pixels; labels are outside the crops. No terminal text was reconstructed. Figures 5/6 should be browser screenshots of the native coverage overviews identified in the figure-path file; HTML paths are not PNG screenshots.

## Actual terminal re-executions — 30 October 2026

| Suite | Source | Result | Process exit |
| --- | --- | --- | ---: |
| Frontend | a122129 | 795 passed, 45 files | 0 |
| Focused before | 3f0ea82 | 39 passed, 13 failed | 1 (historical defects reproduced) |
| Focused after | de49337 | 52 passed | 0 |

Original logs and commands: [frontend metadata](native/frontend-run.json), [before metadata](native/before-run.json), [after metadata](native/after-run.json). Native results: [frontend JSON](native/frontend.json), [before JUnit](native/before.xml), [after JUnit](native/after.xml). Logs: [frontend](native/frontend.log), [before](native/before.log), [after](native/after.log).

The three focused test files are byte-identical across the two checkpoints; the composer also verifies that all 52 case identifiers match and that the result counts agree with the screenshots. The console helper runs actual test processes and never replays saved output. Local historical snapshots were validated against their saved source hashes; a fresh checkout can recreate the checkpoint runs using the [historical reproduction instructions](../../docs/testing/evidence/2026-10-13-ai/README.md). The generated local snapshot directories are not required as checked-in evidence: the source checkpoints, current commands, original outputs and supplied captures are retained.
