"""Password hashing and JWT issuance. Already at 100% via the auth
integration tests; these isolate the pure logic so a failure here points
straight at security.py instead of an HTTP round trip.
"""

from datetime import datetime, timezone

from jose import jwt

from app.core import security
from app.core.config import settings


def test_hashing_a_password_lets_the_same_password_verify_and_others_fail():
    hashed = security.hash_password("Password123")

    assert hashed != "Password123"
    assert security.verify_password("Password123", hashed) is True
    assert security.verify_password("WrongPassword1", hashed) is False


def test_hashing_the_same_password_twice_produces_different_hashes():
    """bcrypt salts each hash; two hashes of the same password must differ
    but both must still verify against the original password."""
    first = security.hash_password("Password123")
    second = security.hash_password("Password123")

    assert first != second
    assert security.verify_password("Password123", first) is True
    assert security.verify_password("Password123", second) is True


def test_access_token_encodes_the_subject_and_expiry():
    token = security.create_access_token("user-123")

    payload = jwt.decode(token, settings.secret_key, algorithms=[security.ALGORITHM])

    assert payload["sub"] == "user-123"
    expires_at = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
    assert expires_at > datetime.now(timezone.utc)


def test_a_token_signed_with_a_different_key_is_rejected():
    token = security.create_access_token("user-123")

    try:
        jwt.decode(token, "a-different-secret", algorithms=[security.ALGORITHM])
        assert False, "expected a signature error"
    except jwt.JWTError:
        pass
