# Final backend evidence — 30 October 2026

**996 passed: 254 unit and 742 API/database tests; no failures, errors or skips.** Statement coverage is **98.77% (4,881/4,942)**. Branch coverage was not collected.

[JUnit](backend.xml) · [Console log](backend.log) · [Coverage JSON](backend-coverage.json) · [Native HTML](native-report/index.html) · [Source hashes and totals](run-summary.json) · [Function-level evidence](function-coverage.md)

The 31 executable modules range from 95.93% to 100% statement coverage. Two after-validators retain 66.67%, and the containing RelationshipProposalCreate class retains 75%: the four-member action enum rejects unsupported values before the repeated defensive checks. Legal and illegal actions are tested. This does not establish complete branch coverage, live AI availability or PostgreSQL compatibility. Test warnings are retained in the original log.

The recorded source had removed two unused reset/demo helpers, reducing the earlier denominator by 124 statements. This cleanup changes neither that source nor the recorded coverage denominator. Original metadata paths identify the execution locations before evidence was reorganised.

## Reproduce from repository root

Install backend requirements, then run one pytest process at a time from `backend/`:

```powershell
cd backend
.venv/Scripts/python.exe -m pytest -p no:cacheprovider --cov=app --cov-report=term-missing --cov-report=json:coverage.json --cov-report=html:htmlcov/final --junitxml=test-results.xml --basetemp=tests/.tmp-final-reproduction
.venv/Scripts/python.exe -m coverage html --precision=2 -d htmlcov/final
```

Fixtures force disposable `backend/tests/test.db`; never point them at actual project databases. External AI is mocked. Local reproduction writes generated output outside this archived evidence collection. Fresh results must not be labelled with this record's original date or source hashes.
