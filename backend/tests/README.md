# Backend test layers

The backend test suite is separated by runtime boundary rather than only by feature.

## Unit

`tests/unit/` contains deterministic tests for schemas and service/domain functions. These tests do not start FastAPI, create a database, or perform network requests.

Run them with:

```bash
pytest tests/unit
```

## API / integration

`tests/integration/` exercises observable behaviour through FastAPI's `TestClient` and, where necessary, SQLAlchemy. Its local `conftest.py` gives every test a freshly seeded SQLite database. The root test configuration sets `DATABASE_URL` before application imports, so this suite never uses the production database.

Run it with:

```bash
pytest tests/integration
```

Run all backend tests with:

```bash
pytest
```

## End-to-end

Playwright browser tests live in `frontend/e2e/` so they can use the frontend's installed Node dependencies. They run against a real frontend/backend pair with disposable SQLite; see [`e2e/README.md`](../../e2e/README.md). The repository-level `e2e/` directory holds the browser-test instructions and bounded performance checker.
