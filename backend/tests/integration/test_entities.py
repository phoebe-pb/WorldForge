"""Entity CRUD, scoping, and write permissions."""

import pytest

from app.models import WorldRole


def add_member(world_id, user_id, role):
    from app.db.session import SessionLocal
    from app.models import WorldMember

    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()
    finally:
        db.close()


def create_entity(user, world, entity_type, name="Aragorn"):
    return user.client.post(
        "/api/entities",
        headers=user.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": name,
            "summary": "a ranger",
            "body": "",
            "attributes": {},
        },
    )


def test_create_and_read_entity(alice, world_with_type):
    world, entity_type = world_with_type
    created = create_entity(alice, world, entity_type)
    assert created.status_code == 201

    entity_id = created.json()["id"]
    fetched = alice.client.get(f"/api/entities/{entity_id}", headers=alice.headers)
    assert fetched.status_code == 200
    assert fetched.json()["name"] == "Aragorn"


def test_list_is_scoped_to_one_world(alice, world_with_type):
    world, entity_type = world_with_type
    create_entity(alice, world, entity_type, name="In World A")

    other = alice.create_world(name="World B")
    listing = alice.client.get(
        "/api/entities", headers=alice.headers, params={"world_id": other["id"]}
    )
    assert listing.status_code == 200
    assert listing.json() == []


def test_missing_required_field_is_rejected(alice, world_with_type):
    world, _ = world_with_type
    response = alice.client.post(
        "/api/entities", headers=alice.headers, json={"world_id": world["id"]}
    )
    assert response.status_code == 422


def test_patch_requires_entity_type_and_name(alice, world_with_type):
    """PATCH is declared partial but validates like a full replace."""
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()

    response = alice.client.patch(
        f"/api/entities/{entity['id']}", headers=alice.headers, json={"summary": "updated summary"}
    )
    assert response.status_code == 422


def test_patch_with_full_payload_updates_entity(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()

    patched = alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={
            "entity_type_id": entity_type["id"],
            "name": entity["name"],
            "summary": "updated summary",
            "body": "",
            "attributes": {},
        },
    )
    assert patched.status_code == 200
    assert patched.json()["summary"] == "updated summary"
    assert patched.json()["name"] == entity["name"]


def test_patch_clears_optional_fields_that_are_omitted(alice, world_with_type):
    """Documents current PUT-like behaviour: omitted optionals are wiped.

    If PATCH is ever made a true partial update, this test should be flipped to
    assert the summary survives.
    """
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()
    assert entity["summary"] == "a ranger"

    patched = alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={"entity_type_id": entity_type["id"], "name": entity["name"]},
    )
    assert patched.status_code == 200
    assert patched.json()["summary"] == ""


def test_delete_removes_entity(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()

    assert alice.client.delete(
        f"/api/entities/{entity['id']}", headers=alice.headers
    ).status_code == 204
    assert alice.client.get(
        f"/api/entities/{entity['id']}", headers=alice.headers
    ).status_code == 404


def test_outsider_cannot_create_entity_in_private_world(alice, bob, world_with_type):
    world, entity_type = world_with_type
    response = create_entity(bob, world, entity_type)
    assert response.status_code == 403


def test_outsider_cannot_modify_entity(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()

    assert bob.client.patch(
        f"/api/entities/{entity['id']}",
        headers=bob.headers,
        json={"entity_type_id": entity_type["id"], "name": "hacked"},
    ).status_code == 403


def test_co_owner_can_create_update_and_delete_entities(alice, bob, world_with_type):
    world, entity_type = world_with_type
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)

    created = create_entity(bob, world, entity_type, name="Co-owner entity")
    assert created.status_code == 201, created.text
    entity = created.json()

    updated = bob.client.patch(
        f"/api/entities/{entity['id']}",
        headers=bob.headers,
        json={
            "entity_type_id": entity_type["id"],
            "name": "Updated by co-owner",
            "summary": "",
            "body": "",
            "attributes": {},
        },
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["name"] == "Updated by co-owner"
    assert bob.client.delete(f"/api/entities/{entity['id']}", headers=bob.headers).status_code == 204


@pytest.mark.parametrize("role", [WorldRole.EDITOR, WorldRole.VIEWER])
def test_editor_and_viewer_can_read_but_cannot_directly_mutate_entities(
    alice, bob, world_with_type, role
):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()
    add_member(world["id"], bob.id, role)

    assert bob.client.get(f"/api/entities/{entity['id']}", headers=bob.headers).status_code == 200
    assert bob.client.get(
        "/api/entities", headers=bob.headers, params={"world_id": world["id"]}
    ).status_code == 200
    assert create_entity(bob, world, entity_type, name="Forbidden").status_code == 403
    assert bob.client.patch(
        f"/api/entities/{entity['id']}",
        headers=bob.headers,
        json={"entity_type_id": entity_type["id"], "name": "Forbidden"},
    ).status_code == 403
    assert bob.client.delete(f"/api/entities/{entity['id']}", headers=bob.headers).status_code == 403


def test_public_non_member_can_read_but_cannot_mutate_entities(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()
    changed = alice.client.put(
        f"/api/worlds/{world['id']}/access",
        headers=alice.headers,
        json={
            "visibility": "public_view",
            "viewer_emails": [],
            "editor_emails": [],
            "co_owner_emails": [],
        },
    )
    assert changed.status_code == 200, changed.text

    assert bob.client.get(f"/api/entities/{entity['id']}", headers=bob.headers).status_code == 200
    assert create_entity(bob, world, entity_type, name="Forbidden").status_code == 403
    assert bob.client.patch(
        f"/api/entities/{entity['id']}",
        headers=bob.headers,
        json={"entity_type_id": entity_type["id"], "name": "Forbidden"},
    ).status_code == 403
    assert bob.client.delete(f"/api/entities/{entity['id']}", headers=bob.headers).status_code == 403
    assert bob.client.delete(
        f"/api/entities/{entity['id']}", headers=bob.headers
    ).status_code == 403


def test_entity_endpoints_require_authentication(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()

    assert alice.client.get("/api/entities", params={"world_id": world["id"]}).status_code == 401
    assert alice.client.get(f"/api/entities/{entity['id']}").status_code == 401
    assert alice.client.delete(f"/api/entities/{entity['id']}").status_code == 401
