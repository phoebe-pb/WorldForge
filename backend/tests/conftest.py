"""Shared test fixtures.

The DATABASE_URL override below MUST run before anything imports ``app``,
because ``app.db.session`` builds its engine at import time. Keeping it at the
top of conftest guarantees the app never touches the real worldbuilding.db.
"""

import os
import pathlib

TEST_DB_PATH = pathlib.Path(__file__).resolve().parent / "test.db"

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["SECRET_KEY"] = "test-secret-key"
os.environ["ENVIRONMENT"] = "test"
os.environ["OPENAI_API_KEY"] = ""

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import event  # noqa: E402

from app.db.session import Base, engine, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app import models  # noqa: E402,F401  (registers tables on Base.metadata)


@event.listens_for(engine, "connect")
def enforce_sqlite_foreign_keys(dbapi_connection, _connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


@pytest.fixture(autouse=True)
def fresh_database():
    """Give every test an empty, freshly seeded database."""
    Base.metadata.drop_all(bind=engine)
    init_db()
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


class UserSession:
    """A registered user plus the headers needed to act as them."""

    def __init__(self, client: TestClient, email: str, display_name: str, password: str):
        self.client = client
        self.email = email
        self.display_name = display_name
        self.password = password

        registered = client.post(
            "/api/auth/register",
            json={"email": email, "display_name": display_name, "password": password},
        )
        assert registered.status_code == 201, registered.text
        self.id = registered.json()["id"]

        logged_in = client.post("/api/auth/login", json={"email": email, "password": password})
        assert logged_in.status_code == 200, logged_in.text
        self.token = logged_in.json()["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}

    def create_world(self, name="Test World", visibility="private", **extra):
        response = self.client.post(
            "/api/worlds",
            headers=self.headers,
            json={"name": name, "description": "created by tests", "visibility": visibility, **extra},
        )
        assert response.status_code == 201, response.text
        return response.json()


@pytest.fixture
def make_user(client):
    counter = {"n": 0}

    def _make_user(display_name=None, password="Password123"):
        counter["n"] += 1
        index = counter["n"]
        # display_name lands in User.username, which is unique - keep it distinct.
        return UserSession(
            client,
            f"user{index}@test.com",
            display_name or f"Tester {index}",
            password,
        )

    return _make_user


@pytest.fixture
def alice(make_user):
    return make_user(display_name="Alice")


@pytest.fixture
def bob(make_user):
    return make_user(display_name="Bob")


@pytest.fixture
def world_with_type(alice):
    """A world owned by alice, plus one of its seeded entity types."""
    world = alice.create_world()
    types = alice.client.get(
        f"/api/worlds/{world['id']}/entity-types", headers=alice.headers
    ).json()
    assert types, "creating a world should seed predefined entity types"
    return world, types[0]
