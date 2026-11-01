# Backend execution and coverage — 1 November 2026

**1,022 passed: 254 unit and 768 integration/maintenance tests. No failures, errors or skips.** Statement coverage is **98.69% (5,045/5,112)**. Branch coverage was not collected.

[Native JUnit](backend.xml) · [Console output](backend.log) · [Raw coverage](backend-coverage.json) · [Native HTML](native-report/index.html) · [Totals and source hashes](run-summary.json) · [Function coverage](function-coverage.md)

The 34 executable modules reach at least 93.10% statement coverage. Maintenance tests execute the default module entry, preview, apply with backup, invalid arguments, backup protection and transactional rollback against disposable SQLite. PostgreSQL-only locking requires a PostgreSQL environment. The [function table](function-coverage.md) explains the two remaining action-enum guards; public-schema tests reject invalid actions before those defensive branches.

## Reproduce from backend/

```powershell
.venv/Scripts/python.exe -m pytest -p no:cacheprovider --basetemp=tests/.tmp-final-reproduction --cov=app --cov-report=term --cov-report=json:coverage.json --cov-report=html:htmlcov/final --junitxml=test-results.xml
.venv/Scripts/python.exe -m coverage html --precision=2 -d htmlcov/final
```

Run one pytest process at a time. Fixtures force disposable `tests/test.db`; actual project databases are not used. External AI calls are controlled. Warnings remain in the original output.
