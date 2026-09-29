"""Editing the signed-in user's profile and reading their profile summary."""

import pytest


def test_update_display_name_and_bio(alice):
    response = alice.client.patch(
        "/api/auth/me",
        headers=alice.headers,
        json={"display_name": "  Alice Liddell  ", "bio": "  Maps rabbit holes.  "},
    )

    assert response.status_code == 200
    assert response.json()["display_name"] == "Alice Liddell"
    assert response.json()["bio"] == "Maps rabbit holes."
    me = alice.client.get("/api/auth/me", headers=alice.headers).json()
    assert me["display_name"] == "Alice Liddell"
    assert me["bio"] == "Maps rabbit holes."


def test_partial_update_keeps_other_fields(alice):
    alice.client.patch("/api/auth/me", headers=alice.headers, json={"bio": "First bio"})

    response = alice.client.patch("/api/auth/me", headers=alice.headers, json={"display_name": "Renamed"})

    assert response.json()["display_name"] == "Renamed"
    assert response.json()["bio"] == "First bio"


def test_display_name_may_match_another_user(alice, bob):
    response = bob.client.patch("/api/auth/me", headers=bob.headers, json={"display_name": alice.display_name})

    assert response.status_code == 200
    assert response.json()["display_name"] == alice.display_name
    assert response.json()["email"] == bob.email


@pytest.mark.parametrize("display_name", ["", "   ", "x" * 101])
def test_invalid_display_name_is_rejected(alice, display_name):
    response = alice.client.patch("/api/auth/me", headers=alice.headers, json={"display_name": display_name})

    assert response.status_code == 422


def test_bio_length_is_limited(alice):
    response = alice.client.patch("/api/auth/me", headers=alice.headers, json={"bio": "x" * 1001})

    assert response.status_code == 422


def test_profile_update_requires_authentication(client):
    assert client.patch("/api/auth/me", json={"display_name": "Nobody"}).status_code == 401


def test_change_password(alice):
    response = alice.client.post(
        "/api/auth/me/password",
        headers=alice.headers,
        json={"current_password": alice.password, "new_password": "NewPassword456"},
    )

    assert response.status_code == 204
    old_login = alice.client.post("/api/auth/login", json={"email": alice.email, "password": alice.password})
    assert old_login.status_code == 401
    new_login = alice.client.post("/api/auth/login", json={"email": alice.email, "password": "NewPassword456"})
    assert new_login.status_code == 200


def test_change_password_rejects_wrong_current_password(alice):
    response = alice.client.post(
        "/api/auth/me/password",
        headers=alice.headers,
        json={"current_password": "WrongPassword1", "new_password": "NewPassword456"},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Current password is incorrect"


def test_change_password_rejects_same_password(alice):
    response = alice.client.post(
        "/api/auth/me/password",
        headers=alice.headers,
        json={"current_password": alice.password, "new_password": alice.password},
    )

    assert response.status_code == 400


@pytest.mark.parametrize("new_password", ["short1A", "alllowercase1", "ALLUPPERCASE1", "NoDigitsHere"])
def test_change_password_enforces_strength(alice, new_password):
    response = alice.client.post(
        "/api/auth/me/password",
        headers=alice.headers,
        json={"current_password": alice.password, "new_password": new_password},
    )

    assert response.status_code == 422


def test_profile_summary_for_new_user_is_empty(alice):
    response = alice.client.get("/api/auth/me/profile", headers=alice.headers)

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email"] == alice.email
    assert body["stats"] == {
        "owned_worlds": 0,
        "collaborations": 0,
        "contributions": 0,
        "forum_posts": 0,
        "proposals": 0,
    }
    assert body["recent_activity"] == []


def test_profile_summary_counts_real_activity(alice, world_with_type):
    world, entity_type = world_with_type
    entity = alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={"world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Rivendell"},
    )
    assert entity.status_code == 201, entity.text
    thread = alice.client.post(
        "/api/forums/threads",
        headers=alice.headers,
        json={"world_id": world["id"], "title": "Lore questions", "category": "General", "content": "Where is it?"},
    )
    assert thread.status_code == 201, thread.text

    body = alice.client.get("/api/auth/me/profile", headers=alice.headers).json()

    assert body["stats"]["owned_worlds"] == 1
    assert body["stats"]["contributions"] == 1
    assert body["stats"]["forum_posts"] >= 1
    assert body["stats"]["proposals"] == 0
    kinds_and_titles = [(item["kind"], item["title"]) for item in body["recent_activity"]]
    assert ("entity", "Rivendell") in kinds_and_titles
    assert ("forum_thread", "Lore questions") in kinds_and_titles
    assert all(item["world_name"] == world["name"] for item in body["recent_activity"])


def test_profile_summary_counts_collaborations(alice, bob):
    from app.db.session import SessionLocal
    from app.models import WorldMember, WorldRole

    edited = alice.create_world(name="Edited")
    viewed = alice.create_world(name="Viewed")
    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=edited["id"], user_id=bob.id, role=WorldRole.EDITOR))
        db.add(WorldMember(world_id=viewed["id"], user_id=bob.id, role=WorldRole.VIEWER))
        db.commit()
    finally:
        db.close()

    stats = bob.client.get("/api/auth/me/profile", headers=bob.headers).json()["stats"]

    assert stats["owned_worlds"] == 0
    assert stats["collaborations"] == 1


def test_profile_summary_requires_authentication(client):
    assert client.get("/api/auth/me/profile").status_code == 401


PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
WEBP_BYTES = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 24


def upload_avatar(user, content=PNG_BYTES, mime_type="image/png"):
    return user.client.put(
        "/api/auth/me/avatar",
        headers=user.headers,
        files={"file": ("avatar", content, mime_type)},
    )


def test_new_user_has_no_avatar(alice):
    assert alice.client.get("/api/auth/me", headers=alice.headers).json()["avatar_updated_at"] is None
    assert alice.client.get("/api/auth/me/avatar", headers=alice.headers).status_code == 404


@pytest.mark.parametrize("content,mime_type", [(PNG_BYTES, "image/png"), (WEBP_BYTES, "image/webp")])
def test_upload_and_read_avatar(alice, content, mime_type):
    response = upload_avatar(alice, content, mime_type)

    assert response.status_code == 200, response.text
    assert response.json()["avatar_updated_at"]
    avatar = alice.client.get("/api/auth/me/avatar", headers=alice.headers)
    assert avatar.status_code == 200
    assert avatar.content == content
    assert avatar.headers["content-type"] == mime_type
    assert "max-age" in avatar.headers["cache-control"]


def test_replacing_avatar_changes_its_version(alice):
    first = upload_avatar(alice).json()["avatar_updated_at"]
    second = upload_avatar(alice, WEBP_BYTES, "image/webp").json()["avatar_updated_at"]

    assert second != first
    assert alice.client.get("/api/auth/me/avatar", headers=alice.headers).content == WEBP_BYTES


def test_delete_avatar(alice):
    upload_avatar(alice)

    response = alice.client.delete("/api/auth/me/avatar", headers=alice.headers)

    assert response.status_code == 200
    assert response.json()["avatar_updated_at"] is None
    assert alice.client.get("/api/auth/me/avatar", headers=alice.headers).status_code == 404


def test_avatars_are_per_user(alice, bob):
    upload_avatar(alice)

    assert bob.client.get("/api/auth/me/avatar", headers=bob.headers).status_code == 404


@pytest.mark.parametrize(
    "content,mime_type",
    [
        (b"not an image", "image/png"),
        (PNG_BYTES, "image/gif"),
        (PNG_BYTES, "image/jpeg"),
        (b"", "image/png"),
    ],
)
def test_invalid_avatar_is_rejected(alice, content, mime_type):
    assert upload_avatar(alice, content, mime_type).status_code == 400


def test_oversized_avatar_is_rejected(alice):
    oversized = PNG_BYTES + b"\x00" * (1024 * 1024)

    assert upload_avatar(alice, oversized).status_code == 413


def test_avatar_endpoints_require_authentication(client):
    assert client.get("/api/auth/me/avatar").status_code == 401
    assert client.delete("/api/auth/me/avatar").status_code == 401
    assert client.put("/api/auth/me/avatar", files={"file": ("a", PNG_BYTES, "image/png")}).status_code == 401
