"""World visibility and role-based access control.

This is the highest-risk area: a hole here leaks or corrupts other people's
worlds, so each role is checked against each protected operation.
"""

import pytest

from app.db.session import SessionLocal
from app.models import WorldMember, WorldRole


def test_creator_becomes_owner(alice):
    world = alice.create_world()
    assert world["role"] == "owner"


def test_private_world_is_hidden_from_non_members(client, alice, bob):
    world = alice.create_world(visibility="private")

    detail = client.get(f"/api/worlds/{world['id']}", headers=bob.headers)
    assert detail.status_code == 403

    listing = client.get("/api/worlds", headers=bob.headers).json()
    assert world["id"] not in [w["id"] for w in listing["worlds"]]


@pytest.mark.parametrize("visibility", ["public_view", "public_collaborate"])
def test_public_world_is_readable_by_non_members(client, alice, bob, visibility):
    world = alice.create_world(visibility=visibility)

    detail = client.get(f"/api/worlds/{world['id']}", headers=bob.headers)
    assert detail.status_code == 200
    assert detail.json()["role"] == "viewer"
    assert detail.json()["is_member"] is False

    listing = client.get("/api/worlds", headers=bob.headers).json()
    assert world["id"] in [w["id"] for w in listing["worlds"]]


def test_public_world_does_not_create_a_real_membership(client, alice, bob):
    """A non-member reading a public world must not be persisted as a member.

    require_world_role() hands back an unsaved WorldMember for this case, so
    this guards against that placeholder leaking into the database.
    """
    from app.db.session import SessionLocal
    from app.models import WorldMember

    world = alice.create_world(visibility="public_view")
    assert client.get(f"/api/worlds/{world['id']}", headers=bob.headers).status_code == 200

    db = SessionLocal()
    try:
        members = db.query(WorldMember).filter(WorldMember.world_id == world["id"]).all()
        assert [m.user_id for m in members] == [alice.id]
    finally:
        db.close()


def test_public_discovery_world_is_not_counted_as_the_viewers_own_world(alice, bob):
    world = alice.create_world(visibility="public_view")

    response = bob.client.get("/api/worlds", headers=bob.headers)

    assert response.status_code == 200
    body = response.json()
    discovered = next(item for item in body["worlds"] if item["id"] == world["id"])
    assert discovered["is_member"] is False
    assert body["total_world_count"] == 0


def test_viewer_on_public_world_cannot_create_entity_types(client, alice, bob):
    world = alice.create_world(visibility="public_view")
    response = client.post(
        f"/api/worlds/{world['id']}/entity-types",
        headers=bob.headers,
        json={"name": "Sneaky", "description": "", "layer_order": 0, "field_schema": {}},
    )
    assert response.status_code == 403


def test_non_owner_cannot_read_access_settings(client, alice, bob):
    world = alice.create_world(visibility="public_view")
    response = client.get(f"/api/worlds/{world['id']}/access", headers=bob.headers)
    assert response.status_code == 403


def test_non_owner_cannot_delete_world(client, alice, bob):
    world = alice.create_world(visibility="public_collaborate")
    assert client.delete(f"/api/worlds/{world['id']}", headers=bob.headers).status_code == 403
    assert client.get(f"/api/worlds/{world['id']}", headers=alice.headers).status_code == 200


def test_co_owner_cannot_delete_world_or_change_description(client, alice, bob):
    world = alice.create_world(visibility="private_group")
    with SessionLocal() as db:
        db.add(WorldMember(world_id=world["id"], user_id=bob.id, role=WorldRole.CO_OWNER))
        db.commit()

    assert client.delete(f"/api/worlds/{world['id']}", headers=bob.headers).status_code == 403
    assert client.patch(
        f"/api/worlds/{world['id']}",
        headers=bob.headers,
        json={"description": "Changed by co-owner"},
    ).status_code == 403


def test_owner_can_change_world_description(client, alice):
    world = alice.create_world()
    response = client.patch(
        f"/api/worlds/{world['id']}",
        headers=alice.headers,
        json={"description": "Updated owner description"},
    )

    assert response.status_code == 200
    assert response.json()["description"] == "Updated owner description"


def test_owner_can_rename_world_without_changing_description(client, alice):
    world = alice.create_world()
    response = client.patch(f"/api/worlds/{world['id']}", headers=alice.headers,
                            json={"name": "  Renamed world  "})
    assert response.status_code == 200, response.text
    assert response.json()["name"] == "Renamed world"
    assert response.json()["id"] == world["id"]
    assert response.json()["description"] == world["description"]
    assert client.get(f"/api/worlds/{world['id']}", headers=alice.headers).json()["name"] == "Renamed world"


@pytest.mark.parametrize("name", ["", " \n\t", None, "x" * 256])
def test_invalid_world_name_does_not_modify_world(client, alice, name):
    world = alice.create_world()
    response = client.patch(f"/api/worlds/{world['id']}", headers=alice.headers, json={"name": name})
    assert response.status_code == 422
    assert client.get(f"/api/worlds/{world['id']}", headers=alice.headers).json()["name"] == world["name"]


@pytest.mark.parametrize("role", [WorldRole.CO_OWNER, WorldRole.EDITOR, WorldRole.VIEWER])
def test_only_owner_can_rename_world(client, alice, bob, role):
    world = alice.create_world(visibility="private_group")
    with SessionLocal() as db:
        db.add(WorldMember(world_id=world["id"], user_id=bob.id, role=role))
        db.commit()
    assert client.patch(f"/api/worlds/{world['id']}", headers=bob.headers,
                        json={"name": "Unauthorized rename"}).status_code == 403
    assert client.get(f"/api/worlds/{world['id']}", headers=alice.headers).json()["name"] == world["name"]


def test_owner_can_delete_world(client, alice):
    world = alice.create_world()
    assert client.delete(f"/api/worlds/{world['id']}", headers=alice.headers).status_code == 204
    assert client.get(f"/api/worlds/{world['id']}", headers=alice.headers).status_code in (403, 404)


def test_unknown_world_id_is_not_a_server_error(client, alice):
    response = client.get("/api/worlds/does-not-exist", headers=alice.headers)
    assert response.status_code in (403, 404)
    assert response.status_code < 500


def test_world_endpoints_require_authentication(client, alice):
    world = alice.create_world()
    assert client.get(f"/api/worlds/{world['id']}").status_code == 401
    assert client.get(f"/api/worlds/{world['id']}/access").status_code == 401
    assert client.delete(f"/api/worlds/{world['id']}").status_code == 401
