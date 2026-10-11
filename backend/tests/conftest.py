"""Test-process safety configuration.

The DATABASE_URL override below MUST run before anything imports ``app``,
because ``app.db.session`` builds its engine at import time. Keeping it at the
top of conftest guarantees the app never touches the real worldbuilding.db.

Database and API fixtures live under ``tests/integration`` so pure unit tests
do not create a database or start FastAPI's TestClient.
"""

import os
import pathlib

TEST_DB_PATH = pathlib.Path(__file__).resolve().parent / "test.db"

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["SECRET_KEY"] = "test-secret-key"
os.environ["ENVIRONMENT"] = "test"
os.environ["OPENAI_API_KEY"] = ""
os.environ["CLOUDFLARE_ACCOUNT_ID"] = ""
os.environ["CLOUDFLARE_API_TOKEN"] = ""
