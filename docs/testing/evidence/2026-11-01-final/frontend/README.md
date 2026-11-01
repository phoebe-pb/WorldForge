# Frontend execution and coverage — 1 November 2026

**801 passed across 45 files; zero failures, errors or skips.** This includes 163 unit/request-contract and 638 component tests.

| Measure | Result |
| --- | ---: |
| Lines | 96.31% |
| Statements | 94.04% |
| Functions | 92.94% |
| Branches | 87.25% |

[Native execution](frontend.json) · [Console output](frontend.log) · [Coverage summary](coverage-summary.json) · [Raw coverage](coverage-final.json) · [Totals](run-summary.json) · [Source hashes](source-checkpoint.json) · [Native HTML](native-report/index.html)

All 52 executable source files reach at least 80% in all four measures. The eight API files reach 100% lines/statements/functions and 98.48% combined branches. `types.ts` and the knowledge-graph `index.ts` contain 0/0 instrumented statements: type declarations and re-exports, not untested business logic. jsdom and controlled dependencies do not establish browser rendering or live-provider quality.

## Reproduce from frontend/

```powershell
pnpm install --frozen-lockfile
pnpm exec vitest run --maxWorkers=2 --coverage --coverage.reportsDirectory=coverage/final-report --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=json --reporter=verbose --reporter=json --outputFile.json=coverage/final-report/frontend.json
```

Thread workers and a 15-second test timeout are configured in `vitest.config.ts`. Coverage floors and assertions remain enabled.
