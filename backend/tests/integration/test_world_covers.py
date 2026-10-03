"""Uploading, reading and removing a world's cover image."""

import pytest

from app.db.session import SessionLocal
from app.models import WorldMember, WorldRole


PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
JPEG_BYTES = b"\xff\xd8\xff\xe0" + b"\x00" * 32


def upload_cover(user, world_id, content=PNG_BYTES, mime_type="image/png"):
    return user.client.put(
        f"/api/worlds/{world_id}/cover",
        headers=user.headers,
        files={"file": ("cover", content, mime_type)},
    )


def add_member(world_id, user, role):
    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world_id, user_id=user.id, role=role))
        db.commit()
    finally:
        db.close()


def test_new_world_has_no_cover(alice):
    world = alice.create_world()

    assert world["cover_image_updated_at"] is None
    assert alice.client.get(f"/api/worlds/{world['id']}/cover", headers=alice.headers).status_code == 404


def test_owner_uploads_and_reads_cover(alice):
    world = alice.create_world()

    response = upload_cover(alice, world["id"])

    assert response.status_code == 200, response.text
    assert response.json()["cover_image_updated_at"]
    assert response.json()["role"] == "owner"
    cover = alice.client.get(f"/api/worlds/{world['id']}/cover", headers=alice.headers)
    assert cover.status_code == 200
    assert cover.content == PNG_BYTES
    assert cover.headers["content-type"] == "image/png"
    assert "max-age" in cover.headers["cache-control"]


def test_cover_version_appears_in_world_list(alice):
    world = alice.create_world()
    version = upload_cover(alice, world["id"]).json()["cover_image_updated_at"]

    listing = alice.client.get("/api/worlds", headers=alice.headers).json()
    worlds = listing if isinstance(listing, list) else listing["worlds"]

    assert next(item for item in worlds if item["id"] == world["id"])["cover_image_updated_at"] == version


def test_replacing_cover_changes_its_version(alice):
    world = alice.create_world()
    first = upload_cover(alice, world["id"]).json()["cover_image_updated_at"]
    second = upload_cover(alice, world["id"], JPEG_BYTES, "image/jpeg").json()["cover_image_updated_at"]

    assert second != first
    assert alice.client.get(f"/api/worlds/{world['id']}/cover", headers=alice.headers).content == JPEG_BYTES


def test_owner_removes_cover(alice):
    world = alice.create_world()
    upload_cover(alice, world["id"])

    response = alice.client.delete(f"/api/worlds/{world['id']}/cover", headers=alice.headers)

    assert response.status_code == 200
    assert response.json()["cover_image_updated_at"] is None
    assert alice.client.get(f"/api/worlds/{world['id']}/cover", headers=alice.headers).status_code == 404


def test_co_owner_cannot_change_cover(alice, bob):
    world = alice.create_world()
    add_member(world["id"], bob, WorldRole.CO_OWNER)

    assert upload_cover(bob, world["id"]).status_code == 403


@pytest.mark.parametrize("role", [WorldRole.EDITOR, WorldRole.VIEWER])
def test_editors_and_viewers_cannot_change_cover_but_can_see_it(alice, bob, role):
    world = alice.create_world()
    upload_cover(alice, world["id"])
    add_member(world["id"], bob, role)

    assert upload_cover(bob, world["id"]).status_code == 403
    assert bob.client.delete(f"/api/worlds/{world['id']}/cover", headers=bob.headers).status_code == 403
    assert bob.client.get(f"/api/worlds/{world['id']}/cover", headers=bob.headers).status_code == 200


def test_non_member_cannot_see_private_world_cover(alice, bob):
    world = alice.create_world(visibility="private")
    upload_cover(alice, world["id"])

    assert bob.client.get(f"/api/worlds/{world['id']}/cover", headers=bob.headers).status_code == 403


def test_non_member_can_see_public_world_cover(alice, bob):
    world = alice.create_world(visibility="public_view")
    upload_cover(alice, world["id"])

    assert bob.client.get(f"/api/worlds/{world['id']}/cover", headers=bob.headers).status_code == 200


@pytest.mark.parametrize(
    "content,mime_type",
    [(b"not an image", "image/png"), (PNG_BYTES, "image/gif"), (b"", "image/png")],
)
def test_invalid_cover_is_rejected(alice, content, mime_type):
    world = alice.create_world()

    assert upload_cover(alice, world["id"], content, mime_type).status_code == 400


def test_oversized_cover_is_rejected(alice):
    world = alice.create_world()
    oversized = PNG_BYTES + b"\x00" * (2 * 1024 * 1024)

    assert upload_cover(alice, world["id"], oversized).status_code == 413


def test_cover_for_missing_world_is_404(alice):
    missing = "00000000-0000-0000-0000-000000000000"

    assert alice.client.get(f"/api/worlds/{missing}/cover", headers=alice.headers).status_code == 404
