# Terminal re-executions — 30 October 2026

These are the exact native results behind the terminal images already inserted into the final Google Doc. Screenshot PNGs and report-composition scripts were removed; the actual executions remain.

| Run | Tested source | Native result | Metadata |
| --- | --- | --- | --- |
| Frontend | a122129 | [795 passed across 45 files](frontend.json) | [Command, dates and log hash](frontend-run.json) |
| Before fixes | 3f0ea82 | [39 passed, 13 failed](before.xml) | [Command, dates and log hash](before-run.json) |
| After fixes | de49337 | [52 passed](after.xml) | [Command, dates and log hash](after-run.json) |

Original logs: [frontend](frontend.log), [before](before.log), [after](after.log). The before process exits 1 because it intentionally reproduces historical product defects; after/frontend exit 0. It is not an unresolved failure in the final source.

The before/after runs use the same 52 test identifiers and byte-identical focused test files at the preserved checkpoints. These cases overlap backend totals. Reproduce them in separate checkouts of the source revisions with the three focused pytest modules listed in [historical reproduction instructions](../../2026-10-13-ai/README.md). Original command paths and log hashes are retained unchanged as provenance; they are not current repository paths.
