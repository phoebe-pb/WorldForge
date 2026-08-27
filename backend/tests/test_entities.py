"""Entity CRUD, scoping, and write permissions."""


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
    assert bob.client.delete(
        f"/api/entities/{entity['id']}", headers=bob.headers
    ).status_code == 403


def test_entity_endpoints_require_authentication(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type).json()

    assert alice.client.get("/api/entities", params={"world_id": world["id"]}).status_code == 401
    assert alice.client.get(f"/api/entities/{entity['id']}").status_code == 401
    assert alice.client.delete(f"/api/entities/{entity['id']}").status_code == 401
