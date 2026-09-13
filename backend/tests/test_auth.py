"""Registration, login, and token handling."""

import pytest


def test_health_is_public(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_register_returns_created_user(client):
    response = client.post(
        "/api/auth/register",
        json={"email": "new@test.com", "display_name": "New", "password": "Password123"},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "new@test.com"
    assert "password" not in body and "password_hash" not in body


def test_register_lowercases_email(client):
    client.post(
        "/api/auth/register",
        json={"email": "MiXeD@Test.com", "display_name": "Mixed", "password": "Password123"},
    )
    logged_in = client.post(
        "/api/auth/login", json={"email": "mixed@test.com", "password": "Password123"}
    )
    assert logged_in.status_code == 200


def test_duplicate_email_is_rejected(client, alice):
    response = client.post(
        "/api/auth/register",
        json={"email": alice.email, "display_name": "Impostor", "password": "Password123"},
    )
    assert response.status_code == 409


@pytest.mark.parametrize(
    "password, reason",
    [
        ("Pass1", "too short"),
        ("password123", "no uppercase"),
        ("PASSWORD123", "no lowercase"),
        ("PasswordOnly", "no digit"),
    ],
)
def test_weak_password_is_rejected(client, password, reason):
    response = client.post(
        "/api/auth/register",
        json={"email": "weak@test.com", "display_name": "Weak", "password": password},
    )
    assert response.status_code == 422, f"expected rejection because password has {reason}"


def test_strong_password_is_accepted(client):
    response = client.post(
        "/api/auth/register",
        json={"email": "strong@test.com", "display_name": "Strong", "password": "Password123"},
    )
    assert response.status_code == 201


def test_password_is_hashed_not_stored_plaintext(alice):
    from app.db.session import SessionLocal
    from app.models import User

    db = SessionLocal()
    try:
        stored = db.get(User, alice.id)
        assert stored.password_hash != alice.password
        assert stored.password_hash.startswith("$2")
    finally:
        db.close()


def test_login_with_wrong_password_is_unauthorized(client, alice):
    response = client.post(
        "/api/auth/login", json={"email": alice.email, "password": "wrong-password"}
    )
    assert response.status_code == 401


def test_login_with_unknown_email_is_unauthorized(client):
    response = client.post(
        "/api/auth/login", json={"email": "ghost@test.com", "password": "Password123"}
    )
    assert response.status_code == 401


def test_protected_route_requires_token(client):
    assert client.get("/api/worlds").status_code == 401


def test_current_user_returns_authenticated_profile(alice):
    response = alice.client.get("/api/auth/me", headers=alice.headers)

    assert response.status_code == 200
    assert response.json() == {
        "id": alice.id,
        "email": alice.email,
        "display_name": alice.display_name,
    }


@pytest.mark.parametrize("token", ["not-a-jwt", "", "Bearer.nonsense.value"])
def test_malformed_token_is_rejected(client, token):
    response = client.get("/api/worlds", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


def test_token_for_deleted_user_is_rejected(client, alice):
    from app.db.session import SessionLocal
    from app.models import User

    db = SessionLocal()
    try:
        db.delete(db.get(User, alice.id))
        db.commit()
    finally:
        db.close()

    response = client.get("/api/worlds", headers=alice.headers)
    assert response.status_code == 401


def test_expired_token_is_rejected(client, alice):
    from datetime import datetime, timedelta, timezone

    from jose import jwt

    from app.core.config import settings
    from app.core.security import ALGORITHM

    expired = jwt.encode(
        {"sub": alice.id, "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.secret_key,
        algorithm=ALGORITHM,
    )
    response = client.get("/api/worlds", headers={"Authorization": f"Bearer {expired}"})
    assert response.status_code == 401


def test_token_signed_with_wrong_secret_is_rejected(client, alice):
    from datetime import datetime, timedelta, timezone

    from jose import jwt

    from app.core.security import ALGORITHM

    forged = jwt.encode(
        {"sub": alice.id, "exp": datetime.now(timezone.utc) + timedelta(minutes=10)},
        "not-the-real-secret",
        algorithm=ALGORITHM,
    )
    response = client.get("/api/worlds", headers={"Authorization": f"Bearer {forged}"})
    assert response.status_code == 401


def test_duplicate_display_name_is_blocked_and_misreported(client, alice):
    """User.username is unique, so two people cannot share a display name.

    The handler catches every IntegrityError and blames the email, so the
    caller is told to change a field that was never the problem.
    """
    response = client.post(
        "/api/auth/register",
        json={
            "email": "different@test.com",
            "display_name": alice.display_name,
            "password": "Password123",
        },
    )
    assert response.status_code == 409
    assert response.json()["detail"] == "Email is already registered"


@pytest.mark.xfail(
    reason="register() copies display_name into the unique User.username column",
    strict=True,
)
def test_two_users_may_share_a_display_name(client, alice):
    response = client.post(
        "/api/auth/register",
        json={
            "email": "different@test.com",
            "display_name": alice.display_name,
            "password": "Password123",
        },
    )
    assert response.status_code == 201
