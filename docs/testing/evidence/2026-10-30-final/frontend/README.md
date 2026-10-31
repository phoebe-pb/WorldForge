# Final frontend coverage — 30 October 2026

**795 passed across 45 files; zero failures or skips.** Categories: 163 unit/request-contract and 632 component tests.

| Measure | Result |
| --- | ---: |
| Lines | 96.29% |
| Statements | 94.03% |
| Functions | 92.90% |
| Branches | 87.24% |

[Native Vitest results](frontend.json) · [Console log](frontend.log) · [Coverage summary](coverage-summary.json) · [Raw V8 coverage](coverage-final.json) · [Run summary](run-summary.json) · [Source hashes](source-checkpoint.json) · [Native HTML](native-report/index.html)

All 52 executable files reach at least 80% in all four measures. All eight API files reach 100% lines/statements/functions and 98.48% combined branches. The grey types.ts and knowledge-graph/index.ts entries have 0/0 instrumented statements: used type declarations and re-exports, not untested business logic. React/jsdom tests use controlled dependencies; they do not establish browser rendering fidelity or live-provider quality. The separate E2E run provides browser integration evidence.

## Reproduce from frontend/

```powershell
pnpm install --frozen-lockfile
pnpm exec vitest run --pool=threads --maxWorkers=2 --testTimeout=15000 --coverage --coverage.reportOnFailure --coverage.reportsDirectory=coverage/final-report --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=default --reporter=json --outputFile.json=coverage/final-report/frontend.json
```

Generated outputs go to ignored local coverage directories. The original source hashes and outcomes above remain a dated record, not a claim about a fresh run after cleanup.
