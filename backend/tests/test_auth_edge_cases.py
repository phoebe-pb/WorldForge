"""The auth branches the happy-path tests never reach.

Covers auth.py lines 48-56 (local-reset-password) and 65-71 (users/search).
"""

import pytest

from app.core.config import settings


# --- POST /api/auth/local-reset-password (lines 48-56) ----------------------


def test_reset_changes_the_password(client, alice):
    response = client.post(
        "/api/auth/local-reset-password",
        json={"email": alice.email, "password": "BrandNew123"},
    )
    assert response.status_code == 200
    assert response.json()["access_token"]

    assert client.post(
        "/api/auth/login", json={"email": alice.email, "password": "BrandNew123"}
    ).status_code == 200
    assert client.post(
        "/api/auth/login", json={"email": alice.email, "password": alice.password}
    ).status_code == 401, "the old password must stop working"


def test_reset_returns_a_usable_token(client, alice):
    token = client.post(
        "/api/auth/local-reset-password",
        json={"email": alice.email, "password": "BrandNew123"},
    ).json()["access_token"]

    response = client.get("/api/worlds", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200


def test_reset_matches_email_case_insensitively(client, alice):
    response = client.post(
        "/api/auth/local-reset-password",
        json={"email": alice.email.upper(), "password": "BrandNew123"},
    )
    assert response.status_code == 200


def test_reset_for_unknown_email_is_404(client):
    response = client.post(
        "/api/auth/local-reset-password",
        json={"email": "ghost@test.com", "password": "BrandNew123"},
    )
    assert response.status_code == 404


@pytest.mark.parametrize("password", ["Short1", "brandnew123", "BRANDNEW123", "BrandNewOnly"])
def test_reset_enforces_password_strength(client, alice, password):
    response = client.post(
        "/api/auth/local-reset-password",
        json={"email": alice.email, "password": password},
    )
    assert response.status_code == 422


def test_reset_is_disabled_in_production(client, alice, monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    response = client.post(
        "/api/auth/local-reset-password",
        json={"email": alice.email, "password": "BrandNew123"},
    )
    assert response.status_code == 404


def test_reset_needs_no_authentication_and_no_proof_of_ownership(client, alice, bob):
    """Documents the current prototype behaviour, which is a takeover vector.

    Outside production the endpoint rewrites any account's password given only
    its email address - no token, no old password, no emailed link. Bob resets
    Alice's password here without ever authenticating as her.
    """
    response = client.post(
        "/api/auth/local-reset-password",
        json={"email": alice.email, "password": "TakenOver123"},
    )
    assert response.status_code == 200

    stolen = client.post(
        "/api/auth/login", json={"email": alice.email, "password": "TakenOver123"}
    )
    assert stolen.status_code == 200


# --- GET /api/auth/users/search (lines 65-71) -------------------------------


@pytest.fixture
def searchable_users(client, alice, make_user):
    make_user(display_name="Gandalf The Grey")
    make_user(display_name="Frodo Baggins")
    return alice


def search(user, q=None):
    params = {} if q is None else {"q": q}
    response = user.client.get("/api/auth/users/search", headers=user.headers, params=params)
    assert response.status_code == 200
    return response.json()


def test_search_requires_authentication(client):
    assert client.get("/api/auth/users/search", params={"q": "a"}).status_code == 401


@pytest.mark.parametrize("q", [None, "", "   ", "\t"])
def test_blank_query_returns_nothing(searchable_users, q):
    assert search(searchable_users, q) == []


def test_search_matches_display_name(searchable_users):
    results = search(searchable_users, "Gandalf")
    assert [u["display_name"] for u in results] == ["Gandalf The Grey"]


def test_search_matches_email(searchable_users, make_user):
    target = make_user(display_name="Samwise")
    results = search(searchable_users, target.email)
    assert [u["id"] for u in results] == [target.id]


def test_search_is_case_insensitive(searchable_users):
    assert len(search(searchable_users, "gAnDaLf")) == 1


def test_search_matches_a_substring(searchable_users):
    assert len(search(searchable_users, "andal")) == 1


def test_search_trims_surrounding_whitespace(searchable_users):
    assert len(search(searchable_users, "  Gandalf  ")) == 1


def test_search_excludes_the_caller(searchable_users):
    results = search(searchable_users, "user")  # every seeded email starts with "user"
    assert searchable_users.id not in [u["id"] for u in results]
    assert results, "other users should still be returned"


def test_search_with_no_match_returns_empty(searchable_users):
    assert search(searchable_users, "Sauron") == []


def test_search_never_exposes_password_hashes(searchable_users):
    for user in search(searchable_users, "user"):
        assert set(user) == {"id", "email", "display_name"}


def test_search_caps_results_at_twenty(alice):
    from app.db.session import SessionLocal
    from app.models import User

    db = SessionLocal()
    try:
        for index in range(25):
            db.add(
                User(
                    email=f"bulk{index:02d}@test.com",
                    username=f"Bulk {index:02d}",
                    password_hash="not-a-real-hash",
                )
            )
        db.commit()
    finally:
        db.close()

    assert len(search(alice, "bulk")) == 20


@pytest.mark.xfail(
    reason="q is interpolated straight into an ILIKE needle, so LIKE metacharacters leak through",
    strict=True,
)
def test_search_treats_like_wildcards_literally(searchable_users):
    """Same unescaped-ILIKE issue as the entity search in entities.py:61.

    A bare % turns the query into a match-everything directory listing.
    """
    assert search(searchable_users, "%") == []


# --- token payload validation (deps.py line 25) -----------------------------


def test_token_without_a_subject_is_rejected(client):
    """A correctly signed token still needs a "sub" claim to identify a user."""
    from datetime import datetime, timedelta, timezone

    from jose import jwt

    from app.core.security import ALGORITHM

    subjectless = jwt.encode(
        {"exp": datetime.now(timezone.utc) + timedelta(minutes=10)},
        settings.secret_key,
        algorithm=ALGORITHM,
    )
    response = client.get("/api/worlds", headers={"Authorization": f"Bearer {subjectless}"})
    assert response.status_code == 401


def test_token_with_an_empty_subject_is_rejected(client):
    from datetime import datetime, timedelta, timezone

    from jose import jwt

    from app.core.security import ALGORITHM

    empty_subject = jwt.encode(
        {"sub": "", "exp": datetime.now(timezone.utc) + timedelta(minutes=10)},
        settings.secret_key,
        algorithm=ALGORITHM,
    )
    response = client.get("/api/worlds", headers={"Authorization": f"Bearer {empty_subject}"})
    assert response.status_code == 401
